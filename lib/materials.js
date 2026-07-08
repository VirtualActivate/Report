// All dates in this file are plain "YYYY-MM-DD" strings, matching the
// entry_date / created date format already used throughout the app.

const PACE_WINDOW_DAYS = 28; // trailing ~4 weeks used to compute consumption pace
const SURGE_WINDOW_DAYS = 30; // rolling average window for manpower surge detection
const SURGE_THRESHOLD = 1.25; // today's manpower must be >= 25% above the rolling average to count as a surge

export function isStageCompleted(entries, spaceId, trade, stage) {
  return entries.some((e) => e.space_id === spaceId && e.trade === trade && e.stage === stage && e.completed === "Yes");
}

// How many apartments per week are completing a given trade+stage, based on
// actual completion dates logged in Daily Entry. Uses the real span between
// the earliest and latest completion within the trailing window, rather
// than assuming a fixed number of calendar days, so a burst of completions
// over a short span correctly shows as a fast pace.
export function computeStageCompletionPace(entries, trade, stage, windowDays = PACE_WINDOW_DAYS) {
  const firstCompletionDate = {};
  entries.forEach((e) => {
    if (e.trade === trade && e.stage === stage && e.completed === "Yes") {
      if (!firstCompletionDate[e.space_id] || e.entry_date < firstCompletionDate[e.space_id]) {
        firstCompletionDate[e.space_id] = e.entry_date;
      }
    }
  });
  const dates = Object.values(firstCompletionDate).sort();
  if (dates.length === 0) return { apartmentsPerWeek: 0, sampleCount: 0 };

  const mostRecent = new Date(dates[dates.length - 1]);
  const windowStart = new Date(mostRecent);
  windowStart.setDate(windowStart.getDate() - windowDays);
  const windowStartStr = windowStart.toISOString().slice(0, 10);

  const inWindow = dates.filter((d) => d >= windowStartStr);
  if (inWindow.length === 0) return { apartmentsPerWeek: 0, sampleCount: 0 };

  const spanDays = Math.max(1, (new Date(inWindow[inWindow.length - 1]) - new Date(inWindow[0])) / 86400000 + 1);
  const apartmentsPerWeek = (inWindow.length / spanDays) * 7;
  return { apartmentsPerWeek: Math.round(apartmentsPerWeek * 10) / 10, sampleCount: inWindow.length };
}

// Remaining material demand for one rate row, now preferring real per-space
// takeoff entries where the estimation team has provided them, and falling
// back to the generalized apartment-type rate where they haven't yet. This
// lets the forecast work from day one (via rates) while becoming more
// accurate space-by-space as the real BOQ takeoff gets entered.
export function computeRemainingDemand(spaces, entries, rate, takeoffRows = []) {
  const matchingSpaces = spaces.filter((sp) => sp.unit_type === rate.apartment_type);
  const pendingSpaces = matchingSpaces.filter((sp) => !isStageCompleted(entries, sp.id, rate.trade, rate.stage));

  let remainingQuantity = 0;
  let takeoffCoveredCount = 0;
  pendingSpaces.forEach((sp) => {
    const takeoffRow = takeoffRows.find(
      (t) => t.space_id === sp.id && t.trade === rate.trade && t.stage === rate.stage && t.material_name === rate.material_name
    );
    if (takeoffRow) {
      remainingQuantity += takeoffRow.quantity;
      takeoffCoveredCount += 1;
    } else {
      remainingQuantity += rate.quantity_per_unit;
    }
  });

  return {
    pendingApartments: pendingSpaces.length,
    totalApartmentsOfType: matchingSpaces.length,
    remainingQuantity: Math.round(remainingQuantity * 100) / 100,
    takeoffCoveredCount,
    rateFallbackCount: pendingSpaces.length - takeoffCoveredCount,
  };
}

// Current stock on hand for a material = sum of all logged quantity
// changes (positive = received, negative = issued/consumed/damaged).
export function computeCurrentStock(stockLog, materialName) {
  return stockLog
    .filter((s) => s.material_name === materialName)
    .reduce((sum, s) => sum + s.quantity_change, 0);
}

// Real shortfall after netting off what's already in the site store.
// Floors at 0 — if stock already covers demand, there's nothing to order.
export function computeShortfall(remainingQuantity, currentStock) {
  const shortfall = remainingQuantity - currentStock;
  return Math.max(0, Math.round(shortfall * 100) / 100);
}

// Projects a calendar date by which the remaining quantity (after netting
// off stock) will be consumed, given a pace in apartments/week. Returns
// null if pace, rate, or shortfall is zero (nothing left to project, or no
// data to project from).
export function projectNeedByDate(shortfallQuantity, quantityPerUnit, apartmentsPerWeek, fromDateStr) {
  if (!apartmentsPerWeek || apartmentsPerWeek <= 0 || !quantityPerUnit || quantityPerUnit <= 0) return null;
  if (shortfallQuantity <= 0) return null; // stock already covers it, nothing to project
  const pendingApartments = shortfallQuantity / quantityPerUnit;
  const weeksRemaining = pendingApartments / apartmentsPerWeek;
  const d = new Date(fromDateStr);
  d.setDate(d.getDate() + Math.round(weeksRemaining * 7));
  return d.toISOString().slice(0, 10);
}

// Compares today's manpower for a trade against the rolling average over
// the prior window (not including today), per project. A surge means
// crews are working faster than the historical pace suggests, so material
// is being consumed faster than the baseline projection accounts for.
export function computeManpowerSurge(entries, trade, todayStr, windowDays = SURGE_WINDOW_DAYS) {
  const cutoff = new Date(todayStr);
  cutoff.setDate(cutoff.getDate() - windowDays);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const todayManpower = entries
    .filter((e) => e.trade === trade && e.entry_date === todayStr)
    .reduce((s, e) => s + e.manpower, 0);

  const windowEntries = entries.filter((e) => e.trade === trade && e.entry_date >= cutoffStr && e.entry_date < todayStr);
  const byDate = {};
  windowEntries.forEach((e) => { byDate[e.entry_date] = (byDate[e.entry_date] || 0) + e.manpower; });
  const dailyTotals = Object.values(byDate);
  const avgManpower = dailyTotals.length > 0 ? dailyTotals.reduce((a, b) => a + b, 0) / dailyTotals.length : 0;

  const isSurge = avgManpower > 0 && todayManpower >= avgManpower * SURGE_THRESHOLD;
  const pctChange = avgManpower > 0 ? Math.round(((todayManpower - avgManpower) / avgManpower) * 100) : null;

  return {
    todayManpower,
    avgManpower: Math.round(avgManpower * 10) / 10,
    isSurge,
    pctChange,
    sampleDays: dailyTotals.length,
  };
}

// If manpower for a trade has surged, the effective completion pace is
// assumed to scale up roughly proportionally (more hands working that
// trade complete more apartments per week), so the projected need-by date
// pulls forward by the same percentage. This is a deliberately simple,
// transparent assumption rather than a black-box model — it's stated
// explicitly in the UI so the director can judge it, not just trust it.
export function surgeAdjustedPace(basePace, pctChange) {
  if (pctChange === null || pctChange <= 0) return basePace;
  return basePace * (1 + pctChange / 100);
}

// Full forecast for a single project: for every material rate row, compute
// remaining demand (using real per-space takeoff where available, rate as
// fallback), net off current site stock to get the real shortfall,
// baseline pace, baseline need-by date, and — if that trade is currently
// surging on manpower — a surge-adjusted (earlier) need-by date.
export function buildMaterialsForecast(spaces, entries, rates, takeoffRows, stockLog, todayStr) {
  return rates.map((rate) => {
    const demand = computeRemainingDemand(spaces, entries, rate, takeoffRows);
    const currentStock = computeCurrentStock(stockLog, rate.material_name);
    const shortfall = computeShortfall(demand.remainingQuantity, currentStock);

    const pace = computeStageCompletionPace(entries, rate.trade, rate.stage);
    const baseNeedByDate = projectNeedByDate(shortfall, rate.quantity_per_unit, pace.apartmentsPerWeek, todayStr);
    const surge = computeManpowerSurge(entries, rate.trade, todayStr);

    let surgeNeedByDate = null;
    if (surge.isSurge && shortfall > 0) {
      const adjustedPace = surgeAdjustedPace(pace.apartmentsPerWeek, surge.pctChange);
      surgeNeedByDate = projectNeedByDate(shortfall, rate.quantity_per_unit, adjustedPace, todayStr);
    }

    return {
      rateId: rate.id,
      materialName: rate.material_name,
      unit: rate.unit,
      apartmentType: rate.apartment_type,
      trade: rate.trade,
      stage: rate.stage,
      quantityPerUnit: rate.quantity_per_unit,
      pendingApartments: demand.pendingApartments,
      totalApartmentsOfType: demand.totalApartmentsOfType,
      remainingQuantity: demand.remainingQuantity,
      takeoffCoveredCount: demand.takeoffCoveredCount,
      rateFallbackCount: demand.rateFallbackCount,
      currentStock,
      shortfall,
      coveredByStock: shortfall === 0 && demand.remainingQuantity > 0,
      apartmentsPerWeek: pace.apartmentsPerWeek,
      paceSampleCount: pace.sampleCount,
      baseNeedByDate,
      isSurging: surge.isSurge,
      surgePctChange: surge.pctChange,
      surgeNeedByDate,
    };
  });
}
