/**
 * ==========================================================================
 * FEEDBACKFLOW CHART CONTROLLER MODULE (CHART.JS)
 * ==========================================================================
 */

let categoryChartInstance = null;
let statusChartInstance = null;

/**
 * Render or refresh all analytics charts on the dashboard
 * @param {Object} categoryCounts - Object containing category labels and their respective counts
 * @param {Object} statusCounts - Object containing status labels and their respective counts
 */
function updateCharts(categoryCounts, statusCounts) {
  // --- Chart 1: Feedback Categories Distribution (Doughnut Chart) ---
  const catCanvas = document.getElementById('categoryChart');
  if (catCanvas) {
    if (categoryChartInstance) {
      categoryChartInstance.destroy();
    }

    const catLabels = ['Bugs', 'Features', 'Improvements', 'Other'];
    const catDataValues = [
      categoryCounts.bug || 0,
      categoryCounts.feature_request || 0,
      categoryCounts.improvement || 0,
      categoryCounts.other || 0
    ];

    const ctxCat = catCanvas.getContext('2d');
    
    // Check if there's no data at all - display visual placeholder if true
    const totalDataPoints = catDataValues.reduce((a, b) => a + b, 0);
    const chartDataValues = totalDataPoints === 0 ? [1, 1, 1, 1] : catDataValues;
    const chartColors = totalDataPoints === 0 
      ? ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']
      : ['#f43f5e', '#a855f7', '#10b981', '#64748b'];

    categoryChartInstance = new Chart(ctxCat, {
      type: 'doughnut',
      data: {
        labels: catLabels,
        datasets: [{
          data: chartDataValues,
          backgroundColor: chartColors,
          borderColor: totalDataPoints === 0 ? 'rgba(255,255,255,0.08)' : '#0f131a',
          borderWidth: 2,
          hoverOffset: totalDataPoints === 0 ? 0 : 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: '#94a3b8',
              font: {
                family: "'Inter', sans-serif",
                size: 11,
                weight: '500'
              },
              padding: 15,
              usePointStyle: true,
              pointStyle: 'circle'
            }
          },
          tooltip: {
            enabled: totalDataPoints !== 0,
            backgroundColor: '#0f131a',
            titleColor: '#f8fafc',
            bodyColor: '#94a3b8',
            borderColor: 'rgba(255, 255, 255, 0.08)',
            borderWidth: 1,
            padding: 10,
            displayColors: true,
            boxWidth: 8,
            boxHeight: 8,
            boxPadding: 4,
            usePointStyle: true
          }
        }
      }
    });
  }

  // --- Chart 2: Feedback Workflow Pipeline Progress (Horizontal Bar Chart) ---
  const statusCanvas = document.getElementById('statusChart');
  if (statusCanvas) {
    if (statusChartInstance) {
      statusChartInstance.destroy();
    }

    const statusLabels = ['Pending', 'Reviewing', 'Planned', 'Active', 'Resolved'];
    const statusDataValues = [
      statusCounts.pending || 0,
      statusCounts.under_review || 0,
      statusCounts.planned || 0,
      statusCounts.in_progress || 0,
      statusCounts.resolved || 0
    ];

    const ctxStatus = statusCanvas.getContext('2d');
    
    // Gradient definitions for visual shine
    const gradient = ctxStatus.createLinearGradient(0, 0, ctxStatus.canvas.width, 0);
    gradient.addColorStop(0, '#6366f1');
    gradient.addColorStop(1, '#a855f7');

    statusChartInstance = new Chart(ctxStatus, {
      type: 'bar',
      data: {
        labels: statusLabels,
        datasets: [{
          label: 'Total Tickets',
          data: statusDataValues,
          backgroundColor: [
            'rgba(245, 158, 11, 0.4)',  // Amber
            'rgba(6, 182, 212, 0.4)',   // Cyan
            'rgba(168, 85, 247, 0.4)',  // Purple
            'rgba(59, 130, 246, 0.4)',   // Blue
            'rgba(16, 185, 129, 0.4)'   // Emerald
          ],
          borderColor: [
            '#f59e0b',
            '#06b6d4',
            '#a855f7',
            '#3b82f6',
            '#10b981'
          ],
          borderWidth: 1.5,
          borderRadius: 4,
          barPercentage: 0.6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y', // Renders the bar chart horizontally
        plugins: {
          legend: {
            display: false // No legend required for single dataset
          },
          tooltip: {
            backgroundColor: '#0f131a',
            titleColor: '#f8fafc',
            bodyColor: '#94a3b8',
            borderColor: 'rgba(255, 255, 255, 0.08)',
            borderWidth: 1,
            padding: 10
          }
        },
        scales: {
          x: {
            grid: {
              color: 'rgba(255, 255, 255, 0.04)',
              tickBorderDash: [3, 3]
            },
            ticks: {
              color: '#64748b',
              font: {
                family: "'Inter', sans-serif",
                size: 10
              },
              stepSize: 1,
              precision: 0
            }
          },
          y: {
            grid: {
              display: false // Clean look
            },
            ticks: {
              color: '#94a3b8',
              font: {
                family: "'Inter', sans-serif",
                size: 11,
                weight: '500'
              }
            }
          }
        }
      }
    });
  }
}

// Attach function globally so app.js can call it directly
window.updateCharts = updateCharts;
