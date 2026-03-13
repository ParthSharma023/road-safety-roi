/* ============================================================
   NMDOT Web App — Main Application
   State management, tab navigation, UI wiring
   ============================================================ */

// ── State ────────────────────────────────────────────────────
const state = {
  cmfDataLoaded: false,
  shortlist: [],
  selectedCMF: null,    // { cmName, avgCMF, minCMF, maxCMF, count }
  lastResults: null,
  explorerSort: { col: 'count', dir: 'desc' },
  currentPage: 1,
  pageSize: 25,
  filters: {
    search: '', category: '', areaType: '', crashType: '',
    severity: '', roadway: '', minQuality: ''
  },
  slFilters: { areaType: '', crashType: '', severity: '' }
};

// ── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  loadShortlist();
  setupTabs();
  setupCalculatorListeners();
  setupExplorerListeners();
  setupShortlistListeners();
  setupMiscListeners();
  runCalculator(); // initial calculation with defaults

  // Load CMF data
  try {
    const count = await CMFData.load();
    setDataBadge('ready', `${count.toLocaleString()} CMF studies loaded`);
    state.cmfDataLoaded = true;
    populateFilterDropdowns();
    renderExplorerTable();
  } catch (e) {
    setDataBadge('error', 'Failed to load CMF data');
    console.error(e);
  }
});

// ── Tab Navigation ────────────────────────────────────────────
function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-panel').forEach(p => {
    p.classList.toggle('active', p.id === 'tab-' + tabName);
  });
  if (tabName === 'results') {
    const inputs  = Calculator.getInputs();
    const results = Calculator.calculate(inputs);
    state.lastResults = results;
    updateResultsTab(results);
    Charts.updateAll(results);
  }
  if (tabName === 'shortlist') {
    renderShortlistTable();
  }
}

window.switchTab = switchTab;

// ── Header badge ──────────────────────────────────────────────
function setDataBadge(status, text) {
  const dot  = document.querySelector('.badge-dot');
  const span = document.getElementById('dataLoadText');
  dot.className  = 'badge-dot ' + status;
  span.textContent = text;
}

// ── Explorer: populate dropdowns ──────────────────────────────
function populateFilterDropdowns() {
  const fields = [
    ['filterCategory',  'catname'],
    ['filterAreaType',  'areaType'],
    ['filterCrashType', 'crashType'],
    ['filterSeverity',  'crashSeverityKABCO'],
    ['filterRoadway',   'roadwayType'],
  ];
  fields.forEach(([id, field]) => {
    const sel = document.getElementById(id);
    const vals = CMFData.getUniqueValues(field);
    vals.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v; opt.textContent = v;
      sel.appendChild(opt);
    });
  });

  // Shortlist condition filter dropdowns (same values)
  [
    ['slFilterAreaType',  'areaType'],
    ['slFilterCrashType', 'crashType'],
    ['slFilterSeverity',  'crashSeverityKABCO'],
  ].forEach(([id, field]) => {
    const sel = document.getElementById(id);
    const vals = CMFData.getUniqueValues(field);
    vals.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v; opt.textContent = v;
      sel.appendChild(opt);
    });
  });
}

// ── Explorer: filtering & rendering ──────────────────────────
function setupExplorerListeners() {
  const searchInput = document.getElementById('searchInput');
  const searchClear = document.getElementById('searchClear');

  searchInput.addEventListener('input', () => {
    state.filters.search = searchInput.value.trim();
    searchClear.style.display = state.filters.search ? 'block' : 'none';
    state.currentPage = 1;
    applyFiltersAndRender();
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    state.filters.search = '';
    searchClear.style.display = 'none';
    applyFiltersAndRender();
  });

  const filterMap = {
    filterCategory:  'category',
    filterAreaType:  'areaType',
    filterCrashType: 'crashType',
    filterSeverity:  'severity',
    filterRoadway:   'roadway',
    filterQuality:   'minQuality',
  };
  Object.entries(filterMap).forEach(([id, key]) => {
    document.getElementById(id).addEventListener('change', (e) => {
      state.filters[key] = e.target.value;
      state.currentPage = 1;
      applyFiltersAndRender();
    });
  });

  document.getElementById('clearFilters').addEventListener('click', () => {
    state.filters = { search: '', category: '', areaType: '', crashType: '', severity: '', roadway: '', minQuality: '' };
    document.getElementById('searchInput').value = '';
    document.getElementById('searchClear').style.display = 'none';
    ['filterCategory','filterAreaType','filterCrashType','filterSeverity','filterRoadway','filterQuality']
      .forEach(id => { document.getElementById(id).value = ''; });
    applyFiltersAndRender();
  });

  // Table sort
  document.getElementById('explorerTable').querySelectorAll('th.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.col;
      if (state.explorerSort.col === col) {
        state.explorerSort.dir = state.explorerSort.dir === 'asc' ? 'desc' : 'asc';
      } else {
        state.explorerSort = { col, dir: 'asc' };
      }
      state.currentPage = 1;
      renderExplorerTable();
    });
  });
}

function applyFiltersAndRender() {
  if (!state.cmfDataLoaded) return;
  CMFData.filter(state.filters);
  renderExplorerTable();
}

function renderExplorerTable() {
  const data = CMFData.getAggregated();

  // Sort
  const { col, dir } = state.explorerSort;
  data.sort((a, b) => {
    let va = a[col], vb = b[col];
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return dir === 'asc' ? -1 : 1;
    if (va > vb) return dir === 'asc' ?  1 : -1;
    return 0;
  });

  // Update sort headers
  document.querySelectorAll('#explorerTable th.sortable').forEach(th => {
    th.classList.remove('sorted-asc', 'sorted-desc');
    if (th.dataset.col === col) th.classList.add('sorted-' + dir);
  });

  // Stats cards
  const stats = CMFData.getFilterStats();
  document.getElementById('statCount').textContent = stats.count.toLocaleString();
  document.getElementById('statAvg').textContent   = isFinite(stats.avg) ? stats.avg.toFixed(3) : '—';
  document.getElementById('statMin').textContent   = isFinite(stats.min) ? stats.min.toFixed(3) : '—';
  document.getElementById('statMax').textContent   = isFinite(stats.max) ? stats.max.toFixed(3) : '—';

  // Table info
  const total = data.length;
  const pageCount = Math.ceil(total / state.pageSize);
  const start = (state.currentPage - 1) * state.pageSize;
  const end   = Math.min(start + state.pageSize, total);
  const pageData = data.slice(start, end);

  document.getElementById('tableInfo').textContent =
    `Showing ${start + 1}–${end} of ${total} countermeasures`;

  // Render rows
  const tbody = document.getElementById('explorerTableBody');
  if (total === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="loading-row">No countermeasures match your filters.</td></tr>';
    document.getElementById('pagination').innerHTML = '';
    return;
  }

  tbody.innerHTML = pageData.map(row => {
    const cmfClass  = cmfColorClass(row.avgCMF);
    const stars     = starsHtml(row.avgQuality);
    const inShortlist = state.shortlist.includes(row.cmName);
    return `
      <tr>
        <td><strong>${escHtml(row.cmName)}</strong></td>
        <td><span style="font-size:12px;color:var(--gray-600)">${escHtml(row.catname)}</span></td>
        <td class="col-num"><span class="cmf-value ${cmfClass}">${row.avgCMF.toFixed(3)}</span></td>
        <td class="col-num" style="color:var(--gray-600);font-size:12px">${row.minCMF.toFixed(3)}</td>
        <td class="col-num" style="color:var(--gray-600);font-size:12px">${row.maxCMF.toFixed(3)}</td>
        <td class="col-num">${row.count}</td>
        <td class="col-num"><span class="quality-stars">${stars}</span></td>
        <td class="col-actions">
          <button class="btn-icon ${inShortlist ? 'star-added' : ''}"
            onclick="toggleShortlist('${escAttr(row.cmName)}')"
            title="${inShortlist ? 'Remove from shortlist' : 'Add to shortlist'}"
            id="sl-btn-${escAttr(row.cmName)}">
            ${inShortlist ? '★' : '☆'}
          </button>
          <button class="btn-icon use-calc"
            onclick="useInCalculator('${escAttr(row.cmName)}')"
            title="Use in Calculator">→ Calc</button>
        </td>
      </tr>`;
  }).join('');

  renderPagination(pageCount);
}

function renderPagination(pageCount) {
  const pg   = state.currentPage;
  const cont = document.getElementById('pagination');
  if (pageCount <= 1) { cont.innerHTML = ''; return; }

  let html = `<button class="page-btn" onclick="goPage(${pg-1})" ${pg===1?'disabled':''}>‹ Prev</button>`;
  html += `<span class="page-info">Page ${pg} of ${pageCount}</span>`;
  html += `<button class="page-btn" onclick="goPage(${pg+1})" ${pg===pageCount?'disabled':''}>Next ›</button>`;
  cont.innerHTML = html;
}
window.goPage = (p) => { state.currentPage = p; renderExplorerTable(); };

// ── Shortlist ─────────────────────────────────────────────────
function loadShortlist() {
  try {
    const saved = localStorage.getItem('nmdot_shortlist');
    state.shortlist = saved ? JSON.parse(saved) : [];
  } catch { state.shortlist = []; }
  updateShortlistBadge();
}

function saveShortlist() {
  localStorage.setItem('nmdot_shortlist', JSON.stringify(state.shortlist));
  updateShortlistBadge();
}

function updateShortlistBadge() {
  const badge = document.getElementById('shortlistBadge');
  const count = state.shortlist.length;
  badge.textContent = count;
  badge.style.display = count > 0 ? 'inline-block' : 'none';
}

function toggleShortlist(cmName) {
  const idx = state.shortlist.indexOf(cmName);
  if (idx >= 0) {
    state.shortlist.splice(idx, 1);
  } else {
    state.shortlist.push(cmName);
  }
  saveShortlist();
  // Update button in explorer
  const btn = document.getElementById('sl-btn-' + cmName);
  if (btn) {
    const inList = state.shortlist.includes(cmName);
    btn.textContent = inList ? '★' : '☆';
    btn.classList.toggle('star-added', inList);
    btn.title = inList ? 'Remove from shortlist' : 'Add to shortlist';
  }
  renderShortlistTable();
}
window.toggleShortlist = toggleShortlist;

function setupShortlistListeners() {
  document.getElementById('clearShortlist').addEventListener('click', () => {
    if (confirm('Clear all saved countermeasures?')) {
      state.shortlist = [];
      saveShortlist();
      renderShortlistTable();
      renderExplorerTable(); // refresh stars
    }
  });

  ['slFilterAreaType','slFilterCrashType','slFilterSeverity'].forEach(id => {
    document.getElementById(id).addEventListener('change', (e) => {
      const key = id.replace('slFilter','').replace(/^./, c => c.toLowerCase());
      const fullKey = id === 'slFilterAreaType' ? 'areaType'
                    : id === 'slFilterCrashType' ? 'crashType'
                    : 'severity';
      state.slFilters[fullKey] = e.target.value;
      renderShortlistTable();
    });
  });
}

function renderShortlistTable() {
  const empty   = document.getElementById('shortlistEmpty');
  const content = document.getElementById('shortlistContent');

  if (state.shortlist.length === 0) {
    empty.style.display   = 'block';
    content.style.display = 'none';
    return;
  }
  empty.style.display   = 'none';
  content.style.display = 'block';

  if (!state.cmfDataLoaded) {
    document.getElementById('shortlistTableBody').innerHTML =
      '<tr><td colspan="7" class="loading-row">CMF data still loading…</td></tr>';
    return;
  }

  const rows = CMFData.aggregateForShortlist(state.shortlist, state.slFilters);
  const tbody = document.getElementById('shortlistTableBody');
  tbody.innerHTML = rows.map(row => {
    const cmfClass = cmfColorClass(row.avgCMF);
    return `
      <tr>
        <td><strong>${escHtml(row.cmName)}</strong></td>
        <td style="font-size:12px;color:var(--gray-600)">${escHtml(row.catname)}</td>
        <td class="col-num"><span class="cmf-value ${cmfClass}">${row.avgCMF.toFixed(3)}</span></td>
        <td class="col-num" style="color:var(--gray-600);font-size:12px">${row.minCMF.toFixed(3)}</td>
        <td class="col-num" style="color:var(--gray-600);font-size:12px">${row.maxCMF.toFixed(3)}</td>
        <td class="col-num">${row.count}</td>
        <td class="col-actions">
          <button class="btn-secondary" onclick="useInCalculator('${escAttr(row.cmName)}')">→ Use</button>
          <button class="btn-icon" onclick="toggleShortlist('${escAttr(row.cmName)}')" title="Remove" style="margin-left:6px">✕</button>
        </td>
      </tr>`;
  }).join('');
}

// ── Use in Calculator ─────────────────────────────────────────
function useInCalculator(cmName) {
  if (!state.cmfDataLoaded) return;
  const stats = CMFData.getStats(cmName);
  if (!stats) return;

  state.selectedCMF = stats;

  // Pre-fill CMF input
  document.getElementById('cmfValue').value = stats.avgCMF.toFixed(3);

  // Update banner
  document.getElementById('cmfBannerName').textContent = cmName;
  document.getElementById('cmfBannerAvg').textContent  = stats.avgCMF.toFixed(3);
  document.getElementById('cmfBannerRange').textContent = `${stats.minCMF.toFixed(3)} – ${stats.maxCMF.toFixed(3)}`;
  document.getElementById('cmfBannerCount').textContent = stats.count;
  document.getElementById('cmfBannerStats').style.display = 'flex';
  document.getElementById('cmfHint').textContent = `(avg from ${stats.count} studies)`;

  runCalculator();
  switchTab('calculator');
}
window.useInCalculator = useInCalculator;

// ── Calculator ────────────────────────────────────────────────
function setupCalculatorListeners() {
  const ids = [
    'discountRate','analysisPeriod','cmfValue',
    'initialCost','annualOM','rehabCost','rehabYear','salvageValue',
    'crashK','crashA','crashB','crashC','crashO',
    'unitCostK','unitCostA','unitCostB','unitCostC','unitCostO'
  ];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', runCalculator);
  });
}

function runCalculator() {
  const inputs  = Calculator.getInputs();
  const results = Calculator.calculate(inputs);
  state.lastResults = results;
  renderOutputCards(results);
  renderIntermediateValues(results);
  updateResultsSummaryCards(results);
}

function renderOutputCards(r) {
  setOutputValue('outTotalCost',   Calculator.fmtCurrency(r.totalCostPV), 'neutral');
  setOutputValue('outNPV',         Calculator.fmtCurrency(r.NPV),         r.NPV >= 0 ? 'positive' : 'negative');
  setOutputValue('outBenefits',    Calculator.fmtCurrency(r.PV_benefits), 'neutral');
  setOutputValue('outCostPerCrash',Calculator.fmtCurrency(r.costPerCrash),'neutral');
  setOutputValue('outBCR',         r.BCR.toFixed(2),                       r.BCR >= 1 ? 'positive' : 'negative');
  setOutputValue('outCrashes',     Calculator.fmtNum(r.crashesPrevented, 1), 'neutral');

  // Verdict
  const verdict = document.getElementById('verdictBox');
  const icon    = document.getElementById('verdictIcon');
  const text    = document.getElementById('verdictText');
  verdict.className = 'verdict-box';
  if (r.BCR >= 2) {
    verdict.classList.add('pass');
    icon.textContent = '✅';
    text.textContent = `Strong investment — B/C Ratio of ${r.BCR.toFixed(2)} means every $1 spent returns $${r.BCR.toFixed(2)} in safety benefits`;
  } else if (r.BCR >= 1) {
    verdict.classList.add('pass');
    icon.textContent = '✅';
    text.textContent = `Justified investment — B/C Ratio of ${r.BCR.toFixed(2)} exceeds 1.0 (benefits exceed costs)`;
  } else if (r.BCR >= 0.5) {
    verdict.classList.add('warn');
    icon.textContent = '⚠️';
    text.textContent = `Marginal — B/C Ratio of ${r.BCR.toFixed(2)} is below 1.0 (costs exceed benefits)`;
  } else {
    verdict.classList.add('fail');
    icon.textContent = '❌';
    text.textContent = `Not justified — B/C Ratio of ${r.BCR.toFixed(2)} indicates costs significantly exceed benefits`;
  }
}

function setOutputValue(id, value, colorClass) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = value;
  el.className   = 'output-value ' + colorClass;
}

function renderIntermediateValues(r) {
  document.getElementById('intR').textContent          = Calculator.fmtPct(r.r);
  document.getElementById('intN').textContent          = r.n + ' years';
  document.getElementById('intPVAF').textContent       = r.PVAF.toFixed(4);
  document.getElementById('intReduction').textContent  = Calculator.fmtPct(r.reduction);
  document.getElementById('intPVInit').textContent     = Calculator.fmtCurrency(r.PV_initial);
  document.getElementById('intPVOM').textContent       = Calculator.fmtCurrency(r.PV_OM);
  document.getElementById('intPVRehab').textContent    = Calculator.fmtCurrency(r.PV_rehab);
  document.getElementById('intPVSalvage').textContent  = Calculator.fmtCurrency(r.PV_salvage);
  document.getElementById('intAnnualBenefit').textContent = Calculator.fmtCurrency(r.annualBenefit);
}

function updateResultsSummaryCards(r) {
  document.getElementById('resNPV').textContent         = Calculator.fmtCurrency(r.NPV);
  document.getElementById('resBCR').textContent         = r.BCR.toFixed(2);
  document.getElementById('resCrashes').textContent     = Calculator.fmtNum(r.crashesPrevented, 1);
  document.getElementById('resCostPerCrash').textContent= Calculator.fmtCurrency(r.costPerCrash);

  // Color results cards
  document.getElementById('resNPV').className = 'stat-value ' + (r.NPV >= 0 ? 'accent-green' : 'accent-red');
  document.getElementById('resBCR').className = 'stat-value ' + (r.BCR >= 1 ? 'accent-green' : 'accent-red');
}

function updateResultsTab(r) {
  updateResultsSummaryCards(r);
}

// ── Misc UI ───────────────────────────────────────────────────
function setupMiscListeners() {
  // Toggle intermediate values
  document.getElementById('showIntermediateBtn').addEventListener('click', function() {
    const grid = document.getElementById('intermediateGrid');
    const show = grid.style.display === 'none';
    grid.style.display = show ? 'block' : 'none';
    this.textContent = show ? 'Hide intermediate values ↑' : 'Show intermediate values ↓';
  });

  // Toggle KABCO cost editor
  document.getElementById('editCostsBtn').addEventListener('click', function() {
    const edit = document.getElementById('kabcoEdit');
    const show = edit.style.display === 'none';
    edit.style.display = show ? 'block' : 'none';
    this.textContent = show ? 'Hide costs ↑' : 'Edit costs ↓';
  });

  // Update KABCO cost display labels when user edits
  ['K','A','B','C','O'].forEach(s => {
    const input = document.getElementById('unitCost' + s);
    const label = document.getElementById('cost' + s);
    if (input && label) {
      input.addEventListener('input', () => {
        const val = parseFloat(input.value) || 0;
        label.textContent = Calculator.fmtCurrency(val);
        runCalculator();
      });
    }
  });
}

// ── Helpers ───────────────────────────────────────────────────
function cmfColorClass(val) {
  if (val < 0.7)  return 'cmf-good';
  if (val < 1.0)  return 'cmf-warn';
  return 'cmf-bad';
}

function starsHtml(avgQuality) {
  const rounded = Math.min(5, Math.max(0, Math.round(avgQuality || 0)));
  return '★'.repeat(rounded) + '☆'.repeat(5 - rounded);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escAttr(str) {
  return String(str).replace(/'/g, "\\'");
}
