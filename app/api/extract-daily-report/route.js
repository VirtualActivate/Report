import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const maxDuration = 60;

const EXTRACTION_PROMPT = `You are reading a construction site daily manpower report for an MEP contractor (HHM Building Contracting / Prime Engineering Projects). Your job is to extract every crew entry from the report and return them as structured JSON.

These reports come in two main formats:

FORMAT 1 — "Daily Site Activities" (Mirdif-style):
- Has columns: Company | Activity | Location (Building/Floor/Flat) | Tech | Helper | Remarks
- Crews are grouped under company name headers (e.g. VOLTEK, AL ASAS, TANGASI, RAMM, HHM)
- Tech = technicians, Helper = helpers/labourers
- Total manpower for a crew = Tech + Helper + any FM (foreman) count shown separately
- Sub-totals are shown per company (e.g. "4+1 FM=5" means 4 workers + 1 foreman = 5 total)
- Grand totals shown at bottom (e.g. "TOTAL SUB ELECTRICAL=58", "TOTAL HHM=42")
- May have separate pages for ELECTRICAL, MECHANICAL, PLUMBING, HVAC, FIRE

FORMAT 2 — "Daily Attendance Report for Labours" (Danah Bay hotel-style):
- Has columns: Activity Description | Level | Zone Work columns (Apartment/Corridor/Service Rooms/Shaft/Slab/Facade) | Remarks
- Subcontractor name shown in a highlighted row with "Subcontractor Name:" label
- Numbers may be handwritten — "L13" or "l13" means Level 13, "L-13" also means Level 13
- Worker counts appear in the zone columns (Apartment, Corridor, Slab, Facade etc.)
- "HHM" appears as a subcontractor name for in-house work
- Total per subcontractor may be shown (e.g. "Totl. 34" or "TotL-18")

For EVERY crew entry you find, extract:
- company_name: the company or crew name exactly as written (e.g. "VOLTEK", "RAMM", "AL ASAS", "TANGASI", "HHM", "ASTech", "Jazerat Al Fhood")
- company_type: "HHM" if company is HHM/Prime HHM/in-house, otherwise "SUB"
- trade: the trade this crew is working on. Map to one of: Electrical, Plumbing, HVAC, Fire, Chilled Water, Duct, Ducting, Store, Other. Use the page/section heading (ELECTRICAL, MECHANICAL, PLUMBING, HVAC, FIRE) to determine trade. For "Chilled Water" work (CHW piping, CHW installation) use "Chilled Water". For duct/ducting work use "Duct" or "Ducting".
- activities: array of activity strings this crew performed today (e.g. ["First Fix in Apartments", "Wire Pulling"])
- total_manpower: total workers including tech + helper + FM/foreman. If shown as "X+Y FM=Z" use Z. If shown as subtotal use that number.
- tech_count: technicians/skilled workers count (may be null if not broken out)
- helper_count: helpers/labourers count (may be null if not broken out)
- fm_count: foreman count if separately noted (0 if not mentioned)
- locations: array of location strings where work happened (floor, zone, apartment numbers mentioned in remarks or location column). E.g. ["4th Floor - Zone-3 Apt 11 19 20", "Ground Floor - Zone 2&3"]
- date: the report date if visible (YYYY-MM-DD format), or null
- report_type: "subcontractor" or "hhm" based on which section of the report this appears in
- trade_section: the section heading this entry appeared under (e.g. "ELECTRICAL", "MECHANICAL", "HVAC", "PLUMBING", "FIRE")

IMPORTANT RULES:
1. If a company appears multiple times under different trade sections (e.g. AL ASAS appears under both ELECTRICAL and PLUMBING), create SEPARATE entries for each trade.
2. For Format 2 handwritten reports, carefully read the handwritten numbers in zone columns — these are the worker counts. Sum across all zone columns for total workers if a per-row total is not shown.
3. Include ALL companies including HHM in-house entries.
4. If manpower is 0 for a crew (they are listed but had no workers today), still include them with total_manpower: 0.
5. Do NOT include grand total summary rows — only individual crew entries.
6. The "FM" count (foreman) is often added separately — include them in total_manpower.

Return ONLY a JSON object with this exact shape, no markdown fences, no other text:
{
  "report_date": "YYYY-MM-DD or null",
  "project_name": "project name if visible or null",
  "report_sections": ["ELECTRICAL", "MECHANICAL"],
  "entries": [
    {
      "company_name": "VOLTEK",
      "company_type": "SUB",
      "trade": "Electrical",
      "trade_section": "ELECTRICAL",
      "report_type": "subcontractor",
      "total_manpower": 5,
      "tech_count": 4,
      "helper_count": 0,
      "fm_count": 1,
      "activities": ["Wire Pulling"],
      "locations": ["Ground Floor - Zone 3&4 Apt 97"]
    }
  ],
  "grand_totals": {
    "total_sub_electrical": null,
    "total_sub_mechanical": null,
    "total_hhm": null,
    "total_all": null
  },
  "notes": "brief description of what was found and any reading difficulties with handwritten content"
}`;

export async function POST(request) {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return Response.json(
        { error: 'ANTHROPIC_API_KEY is not set. Add it in Vercel Environment Variables and redeploy.' },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!file) {
      return Response.json({ error: 'No file uploaded.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const sizeMb = arrayBuffer.byteLength / (1024 * 1024);
    if (sizeMb > 4) {
      return Response.json(
        { error: 'PDF too large (~4MB max due to Vercel hosting limit). Try uploading one page at a time.' },
        { status: 400 }
      );
    }

    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const client = new Anthropic({ apiKey });

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 8192,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: base64Data },
          },
          { type: 'text', text: EXTRACTION_PROMPT },
        ],
      }],
    });

    const textBlock = message.content.find(b => b.type === 'text');
    if (!textBlock) {
      return Response.json({ error: 'No response from extraction service.' }, { status: 500 });
    }

    let parsed;
    try {
      const cleaned = textBlock.text.trim().replace(/^```json\s*/i, '').replace(/```\s*$/, '');
      parsed = JSON.parse(cleaned);
    } catch (e) {
      return Response.json(
        { error: 'Could not parse extraction result. Try again.', raw: textBlock.text.slice(0, 800) },
        { status: 500 }
      );
    }

    // Validate and clean each entry
    const VALID_TRADES = new Set(['Electrical', 'Plumbing', 'HVAC', 'Fire', 'Chilled Water', 'Duct', 'Ducting', 'Store', 'Other']);
    const cleanedEntries = (parsed.entries || []).map(e => ({
      company_name:   String(e.company_name || '').trim(),
      company_type:   e.company_type === 'HHM' ? 'HHM' : 'SUB',
      trade:          VALID_TRADES.has(e.trade) ? e.trade : 'Other',
      trade_section:  String(e.trade_section || '').trim(),
      report_type:    e.report_type || 'subcontractor',
      total_manpower: Math.max(0, parseInt(e.total_manpower, 10) || 0),
      tech_count:     e.tech_count != null ? parseInt(e.tech_count, 10) : null,
      helper_count:   e.helper_count != null ? parseInt(e.helper_count, 10) : null,
      fm_count:       parseInt(e.fm_count, 10) || 0,
      activities:     Array.isArray(e.activities) ? e.activities.map(a => String(a).trim()).filter(Boolean) : [],
      locations:      Array.isArray(e.locations) ? e.locations.map(l => String(l).trim()).filter(Boolean) : [],
    })).filter(e => e.company_name !== '');

    return Response.json({
      report_date:     parsed.report_date || null,
      project_name:    parsed.project_name || null,
      report_sections: parsed.report_sections || [],
      entries:         cleanedEntries,
      grand_totals:    parsed.grand_totals || {},
      notes:           parsed.notes || '',
    });

  } catch (err) {
    console.error('extract-daily-report error:', err);
    return Response.json({ error: err.message || 'Extraction failed.' }, { status: 500 });
  }
}
