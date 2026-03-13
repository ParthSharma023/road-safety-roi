/* ============================================================
   CMF Data Loading, Filtering, and Aggregation
   ============================================================ */

const CMFData = (() => {

  let rawData = [];      // all 9,777 rows
  let filtered = [];     // currently filtered rows
  let aggregated = [];   // grouped by cmName with stats

  // ── Load CSV ──────────────────────────────────────────────
  async function load() {
    return new Promise((resolve, reject) => {
      Papa.parse('data/cmf_data.csv', {
        download: true,
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: (results) => {
          rawData = results.data.filter(r => r.cmName && r.accModFactor != null);
          filtered = rawData;
          aggregate(rawData);
          resolve(rawData.length);
        },
        error: (err) => reject(err)
      });
    });
  }

  // ── Aggregate rows by cmName ───────────────────────────────
  function aggregate(rows) {
    const map = new Map();
    rows.forEach(row => {
      const name = row.cmName;
      if (!map.has(name)) {
        map.set(name, {
          cmName: name,
          catname: row.catname || '',
          values: [],
          qualities: []
        });
      }
      const entry = map.get(name);
      entry.values.push(row.accModFactor);
      if (row.qualRating) entry.qualities.push(row.qualRating);
    });

    aggregated = Array.from(map.values()).map(entry => {
      const vals = entry.values;
      const avg  = vals.reduce((a, b) => a + b, 0) / vals.length;
      const min  = Math.min(...vals);
      const max  = Math.max(...vals);
      const avgQ = entry.qualities.length
        ? entry.qualities.reduce((a, b) => a + b, 0) / entry.qualities.length
        : 0;
      return {
        cmName:   entry.cmName,
        catname:  entry.catname,
        avgCMF:   avg,
        minCMF:   min,
        maxCMF:   max,
        count:    vals.length,
        avgQuality: avgQ
      };
    });
    return aggregated;
  }

  // ── Filter ─────────────────────────────────────────────────
  function filter({ search = '', category = '', areaType = '', crashType = '', severity = '', roadway = '', minQuality = '' }) {
    const searchLower = search.toLowerCase();
    filtered = rawData.filter(row => {
      if (searchLower && !row.cmName.toLowerCase().includes(searchLower)) return false;
      if (category   && row.catname !== category)              return false;
      if (areaType   && row.areaType !== areaType)             return false;
      if (crashType  && row.crashType !== crashType)           return false;
      if (severity   && row.crashSeverityKABCO !== severity)   return false;
      if (roadway    && row.roadwayType !== roadway)           return false;
      if (minQuality && row.qualRating < parseInt(minQuality)) return false;
      return true;
    });
    aggregate(filtered);
    return aggregated;
  }

  // ── Aggregate for shortlist (with condition filters) ────────
  function aggregateForShortlist(names, conditions = {}) {
    const { areaType = '', crashType = '', severity = '' } = conditions;
    return names.map(name => {
      let rows = rawData.filter(r => r.cmName === name);
      if (areaType)  rows = rows.filter(r => r.areaType === areaType);
      if (crashType) rows = rows.filter(r => r.crashType === crashType);
      if (severity)  rows = rows.filter(r => r.crashSeverityKABCO === severity);

      if (rows.length === 0) {
        // Fall back to all rows for this countermeasure if conditions filter to 0
        rows = rawData.filter(r => r.cmName === name);
      }

      const vals   = rows.map(r => r.accModFactor);
      const avg    = vals.reduce((a, b) => a + b, 0) / vals.length;
      const catrow = rawData.find(r => r.cmName === name);

      return {
        cmName:  name,
        catname: catrow ? (catrow.catname || '') : '',
        avgCMF:  avg,
        minCMF:  Math.min(...vals),
        maxCMF:  Math.max(...vals),
        count:   rows.length
      };
    });
  }

  // ── Get unique values for filter dropdowns ────────────────
  function getUniqueValues(field) {
    const vals = new Set();
    rawData.forEach(r => { if (r[field]) vals.add(r[field]); });
    return Array.from(vals).sort();
  }

  // ── Get aggregated stats for one countermeasure ────────────
  function getStats(cmName) {
    return aggregated.find(a => a.cmName === cmName);
  }

  // ── Getters ───────────────────────────────────────────────
  function getAggregated() { return aggregated; }
  function getRawCount()   { return rawData.length; }

  // ── Aggregate stats for explorer cards ───────────────────
  function getFilterStats() {
    if (aggregated.length === 0) return { count: 0, avg: 0, min: 0, max: 0 };
    const allVals = aggregated.map(a => a.avgCMF);
    return {
      count: filtered.length,
      avg:   allVals.reduce((a, b) => a + b, 0) / allVals.length,
      min:   Math.min(...allVals),
      max:   Math.max(...allVals)
    };
  }

  return { load, filter, getAggregated, getRawCount, getStats,
           getFilterStats, aggregateForShortlist, getUniqueValues, aggregate };

})();
