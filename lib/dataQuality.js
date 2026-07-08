// Each check below answers a specific question about whether the data
// feeding the rest of the app (productivity rankings, material forecasts,
// dashboards) is trustworthy right now. None of these are errors in the
// strict sense — the app keeps working regardless — but each one is a
// signal that a downstream number might be misleading until it's fixed.

const STALE_TRADE_DAYS = 7; // a trade that's had no entry in this many days gets flagged
const ZERO_MANPOWER_LOOKBACK_DAYS = 14; // how far back to scan for 0-manpower entries

// Trades that were active at some point on a project but haven't had any
// entry logged in the last STALE_TRADE_DAYS days. Doesn't flag trades that
// were never used on that project at all (nothing to be stale about).
export function findStaleTrades(projects, entries, todayStr, staleDays = STALE_TRADE_DAYS) {
  const cutoff = new Date(todayStr);
  cutoff.setDate(cutoff.getDate() - staleDays);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const results = [];
  projects.forEach((p) => {
    const projEntries = entries.filter((e) => e.project_id === p.id);
    const tradesUsed = [...new Set(projEntries.map((e) => e.trade))];
    tradesUsed.forEach((trade) => {
      const tradeEntries = projEntries.filter((e) => e.trade === trade);
      const mostRecent = tradeEntries.map((e) => e.entry_date).sort().slice(-1)[0];
      if (mostRecent && mostRecent < cutoffStr) {
        const daysSince = Math.floor((new Date(todayStr) - new Date(mostRecent)) / 86400000);
        results.push({ projectId: p.id, projectName: p.name, trade, lastEntryDate: mostRecent, daysSince });
      }
    });
  });
  return results.sort((a, b) => b.daysSince - a.daysSince);
}

// Projects where some or all spaces still have unit_type = "Unspecified".
// These spaces are silently excluded from the Materials forecast (which
// matches by unit_type), so this directly explains why a forecast might
// look incomplete or too low.
export function findUnspecifiedUnitTypes(projects, spaces) {
  const results = [];
  projects.forEach((p) => {
    const pSpaces = spaces.filter((s) => s.project_id === p.id);
    if (pSpaces.length === 0) return;
    const unspecified = pSpaces.filter((s) => !s.unit_type || s.unit_type === "Unspecified");
    if (unspecified.length > 0) {
      results.push({
        projectId: p.id,
        projectName: p.name,
        unspecifiedCount: unspecified.length,
        totalCount: pSpaces.length,
        pct: Math.round((unspecified.length / pSpaces.length) * 100),
      });
    }
  });
  return results.sort((a, b) => b.pct - a.pct);
}

// Entries logged with 0 (or missing) manpower in the recent lookback
// window. A genuine 0 is possible (e.g. a placeholder row), but it's also
// the most common typo — and a 0-manpower entry silently distorts the
// productivity rate calculation for that crew (man-days denominator stays
// low while apartment counts still increase).
export function findZeroManpowerEntries(entries, todayStr, lookbackDays = ZERO_MANPOWER_LOOKBACK_DAYS) {
  const cutoff = new Date(todayStr);
  cutoff.setDate(cutoff.getDate() - lookbackDays);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  return entries
    .filter((e) => e.entry_date >= cutoffStr && (!e.manpower || e.manpower === 0))
    .sort((a, b) => (b.entry_date > a.entry_date ? 1 : -1));
}

// Projects with no foremen and/or no subcontractors configured at all.
// Without at least one of these set up, Daily Entry can still technically
// be used, but HHM rows will never have a foreman to pick and the Company
// dropdown will only ever show "HHM" — usually a sign setup wasn't
// finished, not a deliberate choice.
export function findMissingConfig(projects, foremen, subcontractors) {
  const results = [];
  projects.forEach((p) => {
    const hasForemen = foremen.some((f) => f.project_ids.includes(p.id));
    const hasSubs = subcontractors.some((s) => s.project_ids.includes(p.id));
    if (!hasForemen || !hasSubs) {
      results.push({ projectId: p.id, projectName: p.name, hasForemen, hasSubs });
    }
  });
  return results;
}

// Bundles all checks into one summary object so the Dashboard can render
// a single panel without four separate data-loading passes.
export function buildDataQualityReport(projects, entries, spaces, foremen, subcontractors, todayStr) {
  return {
    staleTrades: findStaleTrades(projects, entries, todayStr),
    unspecifiedUnitTypes: findUnspecifiedUnitTypes(projects, spaces),
    zeroManpowerEntries: findZeroManpowerEntries(entries, todayStr),
    missingConfig: findMissingConfig(projects, foremen, subcontractors),
  };
}

export function dataQualityIssueCount(report) {
  return (
    report.staleTrades.length +
    report.unspecifiedUnitTypes.length +
    report.zeroManpowerEntries.length +
    report.missingConfig.length
  );
}
