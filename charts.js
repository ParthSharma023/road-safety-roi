/* ============================================================
   Chart.js Rendering
   ============================================================ */

const Charts = (() => {

  let cashFlowChart = null;
  let bcaChart      = null;

  const COLORS = {
    navy:    '#1B2A4A',
    teal:    '#1e6b8a',
    green:   '#2E7D32',
    red:     '#C62828',
    orange:  '#E65100',
    gray:    '#9E9E9E',
    greenBg: 'rgba(46,125,50,0.15)',
    redBg:   'rgba(198,40,40,0.15)',
  };

  const chartDefaults = {
    font: { family: "'Inter', -apple-system, sans-serif", size: 12 },
    color: '#6C757D'
  };

  Chart.defaults.font.family = chartDefaults.font.family;
  Chart.defaults.font.size   = chartDefaults.font.size;
  Chart.defaults.color       = chartDefaults.color;

  // ── Cash Flow Timeline ─────────────────────────────────────
  function renderCashFlow(cashFlows) {
    const ctx = document.getElementById('cashFlowChart');
    if (!ctx) return;

    const labels    = cashFlows.map(cf => cf.yr);
    const yearCost  = cashFlows.map(cf => cf.yearCost);
    const yearRehab = cashFlows.map(cf => cf.yearRehab);
    const yearSalvage = cashFlows.map(cf => cf.yearSalvage);

    if (cashFlowChart) cashFlowChart.destroy();

    cashFlowChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Initial + O&M',
            data: yearCost,
            backgroundColor: 'rgba(30,107,138,0.75)',
            borderColor: '#1e6b8a',
            borderWidth: 0,
            borderRadius: 2,
          },
          {
            label: 'Rehabilitation',
            data: yearRehab,
            backgroundColor: 'rgba(198,40,40,0.75)',
            borderColor: '#C62828',
            borderWidth: 0,
            borderRadius: 2,
          },
          {
            label: 'Salvage (benefit)',
            data: yearSalvage,
            backgroundColor: 'rgba(46,125,50,0.75)',
            borderColor: '#2E7D32',
            borderWidth: 0,
            borderRadius: 2,
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            labels: { usePointStyle: true, pointStyle: 'rect', padding: 16 }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${Calculator.fmtCurrency(ctx.raw)}`
            }
          }
        },
        scales: {
          x: {
            stacked: false,
            title: { display: true, text: 'Year', color: '#6C757D' },
            grid: { display: false },
            ticks: { maxTicksLimit: 15 }
          },
          y: {
            title: { display: true, text: 'Present Value ($)', color: '#6C757D' },
            ticks: {
              callback: (val) => Calculator.fmtCurrency(val)
            },
            grid: { color: 'rgba(0,0,0,0.05)' }
          }
        }
      }
    });
  }

  // ── Benefits vs Costs Bar ─────────────────────────────────
  function renderBCA(totalCostPV, PV_benefits) {
    const ctx = document.getElementById('bcaChart');
    if (!ctx) return;

    if (bcaChart) bcaChart.destroy();

    bcaChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['PV of Benefits', 'Total Cost (PV)'],
        datasets: [{
          data: [PV_benefits, totalCostPV],
          backgroundColor: [
            'rgba(46,125,50,0.8)',
            'rgba(198,40,40,0.8)'
          ],
          borderColor: ['#2E7D32', '#C62828'],
          borderWidth: 2,
          borderRadius: 4,
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${Calculator.fmtCurrency(ctx.raw)}`
            }
          },
          datalabels: { display: false }
        },
        scales: {
          x: {
            type: 'logarithmic',
            title: { display: false },
            ticks: {
              callback: (val) => Calculator.fmtCurrency(val)
            },
            grid: { color: 'rgba(0,0,0,0.05)' }
          },
          y: {
            grid: { display: false }
          }
        }
      },
      plugins: [{
        id: 'dataLabels',
        afterDatasetsDraw(chart) {
          const { ctx, data } = chart;
          chart.data.datasets.forEach((dataset, i) => {
            const meta = chart.getDatasetMeta(i);
            meta.data.forEach((bar, j) => {
              const val = dataset.data[j];
              ctx.save();
              ctx.font = 'bold 12px Inter, sans-serif';
              ctx.fillStyle = '#333';
              ctx.textAlign = 'left';
              ctx.fillText(
                Calculator.fmtCurrency(val),
                bar.x + 8,
                bar.y + 5
              );
              ctx.restore();
            });
          });
        }
      }]
    });
  }

  function updateAll(results) {
    if (!results) return;
    renderCashFlow(results.cashFlows);
    renderBCA(results.totalCostPV, results.PV_benefits);
  }

  return { renderCashFlow, renderBCA, updateAll };

})();
