import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const maxDuration = 60;

const EXTRACTION_PROMPT = `You are reading a construction or architectural drawing / schedule (could be a building layout, unit schedule, parking calculation sheet, lift calculation sheet, or similar). Your job is to find the breakdown of physical spaces in the building (apartments, rooms, units, or other named spaces) and return them as a flat list.

For each space you find, determine:
- site_area: the building, tower, or block name (e.g. "Main Tower", "Block A"). If the document only covers one building and doesn't name it, use "Main Building".
- level: the floor or level (e.g. "Ground Floor", "Level 03", "Roof Floor", "1st Floor").
- zone: a zone or section within that level if mentioned (e.g. "Zone-A"). If no zone is mentioned, use "N/A".
- space_id: a short, unique, human-readable label for that space (e.g. "G-1BHK-01", "Room 301", "Apt 204"). If the source gives a count of units per type per floor rather than individually-numbered units (e.g. "23 x 2BHK on Ground Floor"), generate sequential space_id labels yourself following the pattern: {level abbreviation}-{unit type}-{2-digit sequence number}, e.g. "G-2BHK-01", "G-2BHK-02" ... up to the count given. Use a sensible level abbreviation (G for Ground, 1/2/3 etc for numbered floors, R for Roof).
- unit_type: the apartment/unit type if the document states or implies one (e.g. "Studio", "1 BHK", "2 BHK", "3 BHK", "4 BHK", "Penthouse"). For non-residential spaces (plant rooms, lobbies, parking, HVAC decks, etc.) use "Common Area". If you genuinely cannot tell, use "Unspecified" — do not guess.

Return ONLY a JSON object with this exact shape, no other text, no markdown code fences:
{
  "spaces": [
    {"site_area": "...", "level": "...", "zone": "...", "space_id": "...", "unit_type": "..."}
  ],
  "notes": "one short sentence describing what you found and any assumptions you made, or empty string if none"
}

If the document does not contain a building space breakdown at all, return {"spaces": [], "notes": "explain what you found instead"}.`;

export async function POST(request) {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return Response.json(
        { error: 'ANTHROPIC_API_KEY is not set on the server. Add it in Vercel Project Settings > Environment Variables and redeploy.' },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!file) {
      return Response.json({ error: 'No file was uploaded.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const sizeMb = arrayBuffer.byteLength / (1024 * 1024);
    // Vercel serverless functions cap the total request body at 4.5MB,
    // regardless of any maxDuration setting. The browser sends this file as
    // multipart/form-data, which adds some overhead on top of the raw bytes,
    // so the safe ceiling for the PDF itself is meaningfully under 4.5MB.
    if (sizeMb > 4) {
      return Response.json(
        { error: 'PDF is too large for upload (max ~4MB due to a hosting limit on Vercel). Try exporting fewer pages, or use Excel import instead.' },
        { status: 400 }
      );
    }
    const base64Data = Buffer.from(arrayBuffer).toString('base64');

    const client = new Anthropic({ apiKey });

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 8192,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'document',
              source: { type: 'base64', media_type: 'application/pdf', data: base64Data },
            },
            { type: 'text', text: EXTRACTION_PROMPT },
          ],
        },
      ],
    });

    const textBlock = message.content.find((b) => b.type === 'text');
    if (!textBlock) {
      return Response.json({ error: 'Claude did not return a text response.' }, { status: 500 });
    }

    let parsed;
    try {
      const cleaned = textBlock.text.trim().replace(/^```json\s*/i, '').replace(/```\s*$/, '');
      parsed = JSON.parse(cleaned);
    } catch (e) {
      return Response.json(
        { error: 'Could not parse the extraction result. Try again, or enter the rows manually.', raw: textBlock.text.slice(0, 500) },
        { status: 500 }
      );
    }

    const spaces = Array.isArray(parsed.spaces) ? parsed.spaces : [];
    const VALID_UNIT_TYPES = new Set(["Studio", "1 BHK", "2 BHK", "3 BHK", "4 BHK", "Penthouse", "Common Area", "Unspecified"]);
    const cleanedSpaces = spaces
      .filter((s) => s && typeof s === 'object' && s.space_id)
      .map((s) => ({
        site_area: String(s.site_area || '-').slice(0, 200),
        level: String(s.level || '-').slice(0, 200),
        zone: String(s.zone || 'N/A').slice(0, 200),
        space_id: String(s.space_id).slice(0, 200),
        unit_type: VALID_UNIT_TYPES.has(s.unit_type) ? s.unit_type : 'Unspecified',
      }));

    return Response.json({ spaces: cleanedSpaces, notes: parsed.notes || '' });
  } catch (err) {
    console.error('extract-spaces error', err);
    return Response.json({ error: err.message || 'Extraction failed unexpectedly.' }, { status: 500 });
  }
}
