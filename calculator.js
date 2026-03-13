/* ============================================================
   NMDOT BCA/LCC Calculation Engine
   Based on Life Cycle Cost Example.xlsx formulas
   ============================================================ */

const Calculator = (() => {

  function pvaf(r, n) {
    if (r === 0) return n;
    return (1 - Math.pow(1 + r, -n)) / r;
  }

  function calculate(inputs) {
    const {
      discountRate, analysisPeriod, cmfValue,
      initialCost, annualOM, rehabCost, rehabYear, salvageValue,
      crashK, crashA, crashB, crashC, crashO,
      unitCostK, unitCostA, unitCostB, unitCostC, unitCostO
    } = inputs;

    const r = discountRate / 100;
    const n = analysisPeriod;
    const PVAF = pvaf(r, n);

    // --- Cost side ---
    const PV_initial  = initialCost;
    const PV_OM       = annualOM * PVAF;
    const PV_rehab    = (rehabYear > 0 && rehabYear < n)
                          ? rehabCost / Math.pow(1 + r, rehabYear)
                          : 0;
    const PV_salvage  = salvageValue / Math.pow(1 + r, n);
    const totalCostPV = PV_initial + PV_OM + PV_rehab - PV_salvage;

    // --- Benefit side ---
    const reduction = 1 - cmfValue;
    const annualBenefit =
      (crashK * reduction * unitCostK) +
      (crashA * reduction * unitCostA) +
      (crashB * reduction * unitCostB) +
      (crashC * reduction * unitCostC) +
      (crashO * reduction * unitCostO);

    const PV_benefits = annualBenefit * PVAF;
    const NPV         = PV_benefits - totalCostPV;
    const BCR         = totalCostPV > 0 ? PV_benefits / totalCostPV : 0;

    const totalAnnualCrashes = crashK + crashA + crashB + crashC + crashO;
    const crashesPrevented   = totalAnnualCrashes * reduction * n;
    const costPerCrash       = crashesPrevented > 0 ? totalCostPV / crashesPrevented : 0;

    // --- Cash flow by year (for timeline chart) ---
    const cashFlows = [];
    for (let yr = 0; yr <= n; yr++) {
      const yearCost   = yr === 0
        ? PV_initial
        : (yr <= n ? annualOM / Math.pow(1 + r, yr) : 0);
      const yearRehab  = (yr === rehabYear && yr > 0 && yr < n)
        ? rehabCost / Math.pow(1 + r, yr)
        : 0;
      const yearSalvage = yr === n
        ? -(salvageValue / Math.pow(1 + r, n))
        : 0;
      cashFlows.push({ yr, yearCost, yearRehab, yearSalvage });
    }

    return {
      r, n, PVAF, reduction,
      PV_initial, PV_OM, PV_rehab, PV_salvage,
      totalCostPV, annualBenefit,
      PV_benefits, NPV, BCR,
      crashesPrevented, costPerCrash,
      cashFlows
    };
  }

  function getInputs() {
    return {
      discountRate:  parseFloat(document.getElementById('discountRate').value)  || 0,
      analysisPeriod: parseInt(document.getElementById('analysisPeriod').value) || 30,
      cmfValue:      parseFloat(document.getElementById('cmfValue').value)      || 0.75,
      initialCost:   parseFloat(document.getElementById('initialCost').value)   || 0,
      annualOM:      parseFloat(document.getElementById('annualOM').value)      || 0,
      rehabCost:     parseFloat(document.getElementById('rehabCost').value)     || 0,
      rehabYear:     parseInt(document.getElementById('rehabYear').value)       || 0,
      salvageValue:  parseFloat(document.getElementById('salvageValue').value)  || 0,
      crashK:        parseFloat(document.getElementById('crashK').value)        || 0,
      crashA:        parseFloat(document.getElementById('crashA').value)        || 0,
      crashB:        parseFloat(document.getElementById('crashB').value)        || 0,
      crashC:        parseFloat(document.getElementById('crashC').value)        || 0,
      crashO:        parseFloat(document.getElementById('crashO').value)        || 0,
      unitCostK:     parseFloat(document.getElementById('unitCostK').value)     || 12260577,
      unitCostA:     parseFloat(document.getElementById('unitCostA').value)     || 1307879,
      unitCostB:     parseFloat(document.getElementById('unitCostB').value)     || 294647,
      unitCostC:     parseFloat(document.getElementById('unitCostC').value)     || 157021,
      unitCostO:     parseFloat(document.getElementById('unitCostO').value)     || 13993,
    };
  }

  // Format helpers
  function fmtCurrency(val) {
    if (Math.abs(val) >= 1e9) return '$' + (val/1e9).toFixed(2) + 'B';
    if (Math.abs(val) >= 1e6) return '$' + (val/1e6).toFixed(2) + 'M';
    if (Math.abs(val) >= 1e3) return '$' + (val/1e3).toFixed(1) + 'K';
    return '$' + val.toFixed(0);
  }

  function fmtNum(val, decimals = 2) {
    return val.toLocaleString('en-US', { maximumFractionDigits: decimals });
  }

  function fmtPct(val) {
    return (val * 100).toFixed(1) + '%';
  }

  return { calculate, getInputs, pvaf, fmtCurrency, fmtNum, fmtPct };

})();
