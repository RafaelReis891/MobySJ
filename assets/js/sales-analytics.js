import { getSalesAdminPage } from './services/store.js?v=product-colors-2';
import { brand } from './config/brand.js';

/*
 * Voltzia | Análise comercial da página de vendas
 * Módulo independente: não altera admin.js nem substitui a tabela existente.
 */
(() => {
  const ROOT_ID = 'sales-analytics';
  const PAGE_SIZE = 100;
  const money = value => new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0
  }).format(Number(value || 0));

  const number = value => Number(value || 0).toLocaleString('pt-BR');
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  const localDateKey = date => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const parseLocalDate = value => {
    if (!value) return null;
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day, 12, 0, 0);
  };

  const formatShortDate = date => new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit'
  }).format(date);

  const formatMonth = date => new Intl.DateTimeFormat('pt-BR', {
    month: 'short',
    year: '2-digit'
  }).format(date).replace('.', '');

  const chartPalette = ['#c9ed45', '#263b32', '#81917f', '#c4cec0', '#e5a84b', '#8a9fc0'];

  function waitForSalesPage() {
    const attach = () => {
      const stats = document.querySelector('#sales-stats');
      const filters = document.querySelector('.sales-filter-panel');
      const table = document.querySelector('.sales-table-panel');
      if (!stats || !filters || !table || document.getElementById(ROOT_ID)) return false;

      const section = document.createElement('section');
      section.id = ROOT_ID;
      section.className = 'sales-analytics';
      section.innerHTML = `
        <div class="sales-analytics-heading">
          <div>
            <span class="eyebrow">Inteligência comercial</span>
            <h2>Análise de desempenho</h2>
            <p>Entenda a evolução do faturamento, os canais de pagamento e o resultado da equipe.</p>
          </div>
          <div class="sales-dashboard-actions">
            <button type="button" id="btn-export-dashboard" class="btn-export-dashboard">
                <span>↓</span> Exportar Dashboard
            </button>
            </div>
          <div class="sales-analytics-period" role="group" aria-label="Período da análise">
            <span>Período</span>
            <div class="sales-analytics-period-buttons">
              <button type="button" data-sales-range="7">7 dias</button>
              <button type="button" data-sales-range="30">30 dias</button>
              <button type="button" data-sales-range="90">90 dias</button>
              <button type="button" data-sales-range="365">12 meses</button>
              <button type="button" data-sales-range="all" class="active">Todo período</button>
            </div>
          </div>
        </div>

        <div class="sales-analytics-feedback" id="sales-analytics-feedback" role="status">
          Preparando análise…
        </div>

        <div class="sales-analytics-grid">
          <article class="sales-chart-card sales-chart-main">
            <div class="sales-chart-heading">
              <div>
                <span class="sales-chart-kicker">Receita confirmada</span>
                <h3>Evolução do faturamento</h3>
                <p id="sales-chart-trend-caption">Vendas confirmadas ao longo do período</p>
              </div>
              <div class="sales-chart-total" id="sales-chart-total">—</div>
            </div>
            <div class="sales-line-chart" id="sales-line-chart">
              <div class="sales-chart-placeholder">Carregando gráfico…</div>
            </div>
          </article>

          <article class="sales-chart-card sales-chart-payment">
            <div class="sales-chart-heading">
              <div>
                <span class="sales-chart-kicker">Receita confirmada</span>
                <h3>Formas de pagamento</h3>
                <p>Participação no faturamento</p>
              </div>
            </div>
            <div id="sales-payment-chart" class="sales-donut-area">
              <div class="sales-chart-placeholder">Carregando…</div>
            </div>
          </article>

          <article class="sales-chart-card sales-chart-sellers">
            <div class="sales-chart-heading">
              <div>
                <span class="sales-chart-kicker">Resultado da equipe</span>
                <h3>Desempenho por vendedor</h3>
                <p>Ranking por faturamento confirmado</p>
              </div>
            </div>
            <div id="sales-seller-chart" class="sales-seller-list">
              <div class="sales-chart-placeholder">Carregando…</div>
            </div>
          </article>

          <article class="sales-chart-card sales-chart-status">
            <div class="sales-chart-heading">
              <div>
                <span class="sales-chart-kicker">Visão dos registros</span>
                <h3>Situação das vendas</h3>
                <p>Distribuição por status</p>
              </div>
            </div>
            <div id="sales-status-chart" class="sales-donut-area">
              <div class="sales-chart-placeholder">Carregando…</div>
            </div>
          </article>
        </div>
      `;

      stats.insertAdjacentElement('afterend', section);
      initialize(section);
      return true;
    };

    if (attach()) return;
    const observer = new MutationObserver(() => {
      if (attach()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function initialize(root) {
    const search = document.querySelector('#sales-search');
    const status = document.querySelector('#sales-status');
    const payment = document.querySelector('#sales-payment');
    const seller = document.querySelector('#sales-seller');
    const dateFrom = document.querySelector('#sales-date-from');
    const dateTo = document.querySelector('#sales-date-to');
    const minTotal = document.querySelector('#sales-min-total');
    const maxTotal = document.querySelector('#sales-max-total');
    const feedback = root.querySelector('#sales-analytics-feedback');
    let dashboardRows = [];

    if (root.dataset.initialized) return;
    root.dataset.initialized = 'true';

    let selectedRange = 'all';
    let debounceTimer = null;
    let requestNumber = 0;

    const readFilters = () => ({
      search: search?.value?.trim() || '',
      status: status?.value || '',
      paymentMethod: payment?.value || '',
      seller: seller?.value || '',
      dateFrom: dateFrom?.value || '',
      dateTo: dateTo?.value || '',
      minTotal: minTotal?.value || '',
      maxTotal: maxTotal?.value || '',
      sortBy: 'created_at',
      sortDirection: 'asc'
    });

    const setFeedback = (message, isError = false) => {
      feedback.textContent = message;
      feedback.classList.toggle('error', isError);
    };

    async function fetchAllSales(filters) {
      const first = await getSalesAdminPage({
        ...filters,
        page: 1,
        pageSize: PAGE_SIZE
      });

      const allRows = [...(first.items || [])];
      const totalPages = Math.ceil(Number(first.total || 0) / PAGE_SIZE);

      for (let page = 2; page <= totalPages; page += 1) {
        const result = await getSalesAdminPage({
          ...filters,
          page,
          pageSize: PAGE_SIZE
        });
        allRows.push(...(result.items || []));
      }

      return allRows;
    }

    function getRangeDates() {
      const now = new Date();
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      if (selectedRange === 'all') return { start: null, end };

      const days = Number(selectedRange);
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      start.setDate(start.getDate() - (days - 1));
      return { start, end };
    }

    function applyRange(range) {
      selectedRange = range;
      const today = new Date();
      const to = localDateKey(today);
      let from = '';

      if (range !== 'all') {
        const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
        start.setDate(start.getDate() - (Number(range) - 1));
        from = localDateKey(start);
      }

      if (dateFrom) dateFrom.value = from;
      if (dateTo) dateTo.value = range === 'all' ? '' : to;

      root.querySelectorAll('[data-sales-range]').forEach(button => {
        button.classList.toggle('active', button.dataset.salesRange === range);
      });

      // Dispara somente um evento: o admin já escuta os campos de data
      // e atualiza a tabela original com o mesmo período dos gráficos.
      if (dateFrom) {
        dateFrom.dispatchEvent(new Event('change', { bubbles: true }));
      }
      scheduleLoad(80);
    }
        function scheduleLoad(delay = 250) {
      window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(load, delay);
    }

    async function load() {
      const currentRequest = ++requestNumber;
      setFeedback('Atualizando gráficos…');

      try {
        const filters = readFilters();
        const rows = await fetchAllSales(filters);

        if (currentRequest !== requestNumber) return;

        renderCharts(rows);
        setFeedback(`${number(rows.length)} venda(s) considerada(s) nos gráficos.`);
      } catch (error) {
        console.error('[Sales Analytics] Erro ao carregar vendas:', error);
        setFeedback('Não foi possível carregar os gráficos. Consulte o console para verificar o erro.', true);
      }
    }

    function getSaleDate(sale) {
      if (!sale.created_at) return null;
      const date = new Date(sale.created_at);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    function getSaleTotal(sale) {
      return Number(sale.total || 0);
    }

    function isConfirmed(sale) {
      return String(sale.status || '').toUpperCase() === 'CONFIRMADA';
    }

    function groupBy(rows, getKey) {
      return rows.reduce((groups, row) => {
        const key = getKey(row) || 'Não informado';
        groups.set(key, (groups.get(key) || 0) + 1);
        return groups;
      }, new Map());
    }

function renderCharts(rows) {
  dashboardRows = rows;

  const confirmed = rows.filter(isConfirmed);
  const totalRevenue = confirmed.reduce(
    (sum, sale) => sum + getSaleTotal(sale),
    0
  );

  root.querySelector('#sales-chart-total').textContent = money(totalRevenue);

  renderRevenueChart(confirmed);
  renderPaymentChart(confirmed);
  renderSellerChart(confirmed);
  renderStatusChart(rows);
}


    //exportar graficos
    function exportDashboard() {
  const dashboard = root.querySelector('.sales-analytics-grid');
  if (!dashboard) {
    alert('Dashboard não encontrado.');
    return;
  }

  const confirmed = dashboardRows.filter(isConfirmed);
  const totalRevenue = confirmed.reduce((sum, sale) => sum + getSaleTotal(sale), 0);
  const totalSales = confirmed.length;
  const averageTicket = totalSales > 0 ? totalRevenue / totalSales : 0;
  const cancelled = dashboardRows.filter(sale =>
    String(sale.status || sale.sale_status || '').toUpperCase().includes('CANCEL')
  ).length;

  const filters = readFilters();
  const periodo = filters.dateFrom || filters.dateTo
    ? `${filters.dateFrom || 'Início'} até ${filters.dateTo || 'Hoje'}`
    : 'Todo o período';
  const dataEmissao = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());

  const clone = dashboard.cloneNode(true);
  clone.querySelectorAll('button, input').forEach(el => el.remove());
  clone.querySelectorAll('svg').forEach(svg => {
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  });

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Permita a abertura de pop-ups para exportar o Dashboard.');
    return;
  }

  const globalStyles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map(el => el.outerHTML).join('\n');

  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Relatório Comercial - ${escapeHtml(brand.name)}</title>
      ${globalStyles}
      <style>
        /* ============ PÁGINA ÚNICA A4 PORTRAIT ============ */
        @page { size: A4 portrait; margin: 8mm 10mm; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        html, body { margin:0; padding:0; height:100%; background:#fff !important; color:#263b32;
          font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; }

        .report {
          height: 100%;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        /* ============ CABEÇALHO ============ */
        .report-header {
          display:flex; justify-content:space-between; align-items:flex-end;
          border-bottom:2px solid #263b32; padding-bottom:6px; margin-bottom:8px; flex-shrink:0;
        }
        .report-brand { font-size:9px; font-weight:700; letter-spacing:1.5px; text-transform:uppercase; color:#647b6d; }
        .report-title { font-size:15px; font-weight:800; margin:0; }
        .report-period { text-align:right; font-size:8px; color:#718078; line-height:1.35; }
        .report-period strong { display:block; font-size:10px; color:#263b32; }

        /* ============ KPIs ============ */
        .report-kpis { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin-bottom:8px; flex-shrink:0; }
        .report-kpi { padding:7px 9px; border:1px solid #e1e8e3; border-left:3px solid #c9ed45; border-radius:5px; background:#fafcfb !important; }
        .report-kpi-label { display:block; font-size:7px; font-weight:600; text-transform:uppercase; letter-spacing:.4px; color:#718078; margin-bottom:3px; }
        .report-kpi-value { display:block; font-size:13px; font-weight:800; }

        .report-section-title { font-size:8px; font-weight:700; text-transform:uppercase; letter-spacing:.6px;
          color:#52675b; margin:0 0 6px; flex-shrink:0; }

        /* ============ GRADE DE GRÁFICOS — 1 PÁGINA ============ */
        .sales-analytics-grid {
          flex: 1 1 auto;
          min-height: 0;
          display: grid !important;
          grid-template-columns: 1fr 1fr !important;
          grid-template-rows: 1.15fr 1fr 0.72fr !important;
          grid-template-areas:
            "main    main"
            "payment status"
            "sellers sellers" !important;
          gap: 8px !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        .sales-chart-main    { grid-area: main !important; }
        .sales-chart-payment { grid-area: payment !important; }
        .sales-chart-status  { grid-area: status !important; }
        .sales-chart-sellers { grid-area: sellers !important; }

        .sales-chart-card {
          min-height: 0;
          display: flex !important;
          flex-direction: column !important;
          overflow: hidden !important;
          padding: 8px 10px !important;
          border: 1px solid #e1e7e3 !important;
          border-radius: 6px !important;
          background: #fff !important;
          box-shadow: none !important;
          break-inside: avoid !important;
        }
        .sales-chart-heading { flex-shrink:0; display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:4px !important; }
        .sales-chart-kicker { font-size:7px !important; text-transform:uppercase; letter-spacing:.5px; color:#718078; }
        .sales-chart-heading h3 { font-size:10px !important; font-weight:700 !important; margin:1px 0 0 !important; }
        .sales-chart-heading p { font-size:7px !important; color:#8a968f; margin:1px 0 0 !important; }
        .sales-chart-total { font-size:12px !important; font-weight:800; white-space:nowrap; }

        /* Gráfico de linha ocupa todo o espaço restante do card */
        .sales-line-chart { flex:1 1 auto; min-height:0; }
        .sales-line-chart svg { width:100% !important; height:100% !important; display:block; }
        .sales-line-chart svg text { font-size:9px !important; fill:#647b6d !important; }

        /* Roscas — CORRIGIDO: usa a var diretamente, sem conic-gradient duplo */
        .sales-donut-area { flex:1 1 auto; min-height:0; }
        .sales-donut-layout { height:100%; display:flex !important; align-items:center; gap:12px; }
        .sales-donut {
          width:78px !important; height:78px !important; flex-shrink:0;
          border-radius:50% !important;
          background: var(--donut-gradient) !important;
          position:relative;
        }
        .sales-donut-center {
          position:absolute; inset:0; margin:auto; width:48px; height:48px;
          background:#fff; border-radius:50%;
          display:flex; flex-direction:column; align-items:center; justify-content:center;
        }
        .sales-donut-center strong { font-size:9px; }
        .sales-donut-center span { font-size:6px; color:#718078; text-transform:uppercase; }

        .sales-donut-legend { flex:1; min-width:0; display:flex !important; flex-direction:column; gap:3px; }
        .sales-donut-legend-item { display:flex !important; align-items:center; gap:5px; font-size:8px; }
        .sales-legend-dot { width:8px; height:8px; border-radius:2px; flex-shrink:0; background:var(--legend-color) !important; }
        .sales-legend-name { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .sales-donut-legend-item strong { font-variant-numeric:tabular-nums; }
        .sales-donut-legend-item small { color:#8a968f; }

        /* Vendedores compacto */
        .sales-seller-list { flex:1; min-height:0; display:flex !important; flex-direction:column; justify-content:space-evenly; gap:4px; }
        .sales-seller-row { display:flex; align-items:center; gap:10px; }
        .sales-seller-info { width:150px; flex-shrink:0; display:flex; align-items:baseline; gap:6px; }
        .sales-seller-position { font-size:7px; color:#8a968f; font-weight:600; }
        .sales-seller-name { font-size:8px; font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:90px; }
        .sales-seller-info strong { margin-left:auto; font-size:8px; white-space:nowrap; }
        .sales-seller-track { flex:1; height:6px; background:#eef2ec; border-radius:3px; overflow:hidden; }
        .sales-seller-track span { display:block; height:100%; background:#263b32; border-radius:3px; }

        /* ============ RODAPÉ ============ */
        .report-footer {
          flex-shrink:0; display:flex; justify-content:space-between; align-items:center;
          border-top:1px solid #e1e7e3; padding-top:5px; margin-top:6px;
          font-size:7px; color:#89948d; background:transparent !important;
        }

        .sales-chart-placeholder { font-size:8px; color:#8a968f; }
        @media print { .report { height:281mm; } }
      </style>
    </head>
    <body>
      <main class="report">
        <header class="report-header">
          <div>
            <div class="report-brand">${escapeHtml(brand.name)}</div>
            <h1 class="report-title">Relatório Comercial</h1>
          </div>
          <div class="report-period">
            Período analisado
            <strong>${periodo}</strong>
            Emitido em ${dataEmissao}
          </div>
        </header>

        <section class="report-kpis">
          <div class="report-kpi"><span class="report-kpi-label">Faturamento confirmado</span><strong class="report-kpi-value">${money(totalRevenue)}</strong></div>
          <div class="report-kpi"><span class="report-kpi-label">Vendas confirmadas</span><strong class="report-kpi-value">${totalSales}</strong></div>
          <div class="report-kpi"><span class="report-kpi-label">Ticket médio</span><strong class="report-kpi-value">${money(averageTicket)}</strong></div>
          <div class="report-kpi"><span class="report-kpi-label">Vendas canceladas</span><strong class="report-kpi-value">${cancelled}</strong></div>
        </section>

        <h2 class="report-section-title">Análise de desempenho</h2>

        ${clone.outerHTML}

        <footer class="report-footer">
          <span>${escapeHtml(brand.name)} · Sistema Administrativo</span>
          <span>Documento gerado automaticamente</span>
        </footer>
      </main>
    </body>
    </html>
  `);

  printWindow.document.close();
  printWindow.onload = () => {
    printWindow.focus();
    setTimeout(() => printWindow.print(), 500);
  };
}

    function renderRevenueChart(rows) {
      const container = root.querySelector('#sales-line-chart');
      const caption = root.querySelector('#sales-chart-trend-caption');

      if (!rows.length) {
        container.innerHTML = '<div class="sales-chart-placeholder">Nenhuma venda confirmada neste período.</div>';
        caption.textContent = 'Sem dados para exibir';
        return;
      }

      const dates = rows.map(getSaleDate).filter(Boolean);
      if (!dates.length) {
        container.innerHTML = '<div class="sales-chart-placeholder">As vendas não possuem datas válidas.</div>';
        return;
      }

      const { start, end } = getRangeDates();
      const firstDate = start || new Date(
        Math.min(...dates.map(date => date.getTime()))
      );
      const lastDate = end || new Date();

      const daySpan = Math.max(
        1,
        Math.ceil((lastDate - firstDate) / 86400000) + 1
      );

      const useMonthly = daySpan > 100;
      const buckets = new Map();

      rows.forEach(sale => {
        const date = getSaleDate(sale);
        if (!date) return;

        const key = useMonthly
          ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
          : localDateKey(date);

        buckets.set(key, (buckets.get(key) || 0) + getSaleTotal(sale));
      });

      const points = [];
      const cursor = new Date(firstDate.getFullYear(), firstDate.getMonth(), 1, 12);

      if (useMonthly) {
        while (cursor <= lastDate) {
          const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
          points.push({
            key,
            label: formatMonth(cursor),
            value: buckets.get(key) || 0
          });
          cursor.setMonth(cursor.getMonth() + 1);
        }
      } else {
        const dailyCursor = new Date(firstDate.getFullYear(), firstDate.getMonth(), firstDate.getDate(), 12);
        const dailyEnd = new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate(), 12);

        while (dailyCursor <= dailyEnd) {
          const key = localDateKey(dailyCursor);
          points.push({
            key,
            label: formatShortDate(dailyCursor),
            value: buckets.get(key) || 0
          });
          dailyCursor.setDate(dailyCursor.getDate() + 1);
        }
      }

      caption.textContent = useMonthly
        ? 'Faturamento confirmado por mês'
        : 'Faturamento confirmado por dia';

      const width = 760;
      const height = 250;
      const padding = { top: 18, right: 24, bottom: 38, left: 100 };
      const chartWidth = width - padding.left - padding.right;
      const chartHeight = height - padding.top - padding.bottom;
      const maxValue = Math.max(...points.map(point => point.value), 1);
      const scaleMax = maxValue * 1.15;

      const coordinates = points.map((point, index) => ({
        ...point,
        x: padding.left + (points.length === 1
          ? chartWidth / 2
          : (index / (points.length - 1)) * chartWidth),
        y: padding.top + chartHeight - (point.value / scaleMax) * chartHeight
      }));

      const linePath = coordinates.map((point, index) =>
        `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
      ).join(' ');

      const areaPath = `${linePath} L ${coordinates[coordinates.length - 1].x} ${padding.top + chartHeight} L ${coordinates[0].x} ${padding.top + chartHeight} Z`;

      const gridLines = [0, 0.25, 0.5, 0.75, 1].map(fraction => {
        const y = padding.top + chartHeight - fraction * chartHeight;
        const value = scaleMax * fraction;
        return `
          <line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" class="chart-grid-line"/>
          <text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" class="chart-axis-label">${escapeHtml(
            new Intl.NumberFormat('pt-BR', {
              notation: 'compact',
              maximumFractionDigits: 1
            }).format(value)
          )}</text>
        `;
      }).join('');

      const labelStep = Math.max(1, Math.ceil(points.length / 7));
      const labels = coordinates.map((point, index) => {
        if (index % labelStep !== 0 && index !== coordinates.length - 1) return '';
        return `<text x="${point.x}" y="${height - 10}" text-anchor="middle" class="chart-axis-label">${escapeHtml(point.label)}</text>`;
      }).join('');

      const dots = coordinates.map(point => `
        <circle cx="${point.x}" cy="${point.y}" r="4" class="chart-point">
          <title>${escapeHtml(point.label)}: ${escapeHtml(money(point.value))}</title>
        </circle>
      `).join('');

      container.innerHTML = `
        <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Gráfico de evolução do faturamento">
          <defs>
            <linearGradient id="sales-chart-area-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#c9ed45" stop-opacity=".34"/>
              <stop offset="100%" stop-color="#c9ed45" stop-opacity="0"/>
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${areaPath}" fill="url(#sales-chart-area-gradient)"/>
          <path d="${linePath}" class="chart-line"/>
          ${dots}
          ${labels}
        </svg>
      `;
    }

    function renderPaymentChart(rows) {
      const container = root.querySelector('#sales-payment-chart');

      const totals = new Map();
      rows.forEach(sale => {
        const method = sale.payment_name || 'Não informado';
        totals.set(method, (totals.get(method) || 0) + getSaleTotal(sale));
      });

      const entries = [...totals.entries()]
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

      if (!entries.length) {
        container.innerHTML = '<div class="sales-chart-placeholder">Sem pagamentos confirmados neste período.</div>';
        return;
      }

      const visible = entries.slice(0, 5);
      if (entries.length > 5) {
        visible.push({
          name: 'Outras formas',
          value: entries.slice(5).reduce((sum, item) => sum + item.value, 0)
        });
      }

      const total = visible.reduce((sum, item) => sum + item.value, 0);
      let currentAngle = 0;

      const segments = visible.map((item, index) => {
        const percentage = total ? item.value / total : 0;
        const start = currentAngle;
        currentAngle += percentage * 360;
        return `${chartPalette[index % chartPalette.length]} ${start}deg ${currentAngle}deg`;
      });

      const legend = visible.map((item, index) => `
        <div class="sales-donut-legend-item">
          <span class="sales-legend-dot" style="--legend-color:${chartPalette[index % chartPalette.length]}"></span>
          <span class="sales-legend-name">${escapeHtml(item.name)}</span>
          <strong>${total ? ((item.value / total) * 100).toFixed(1).replace('.', ',') : '0'}%</strong>
        </div>
      `).join('');

      container.innerHTML = `
        <div class="sales-donut-layout">
          <div class="sales-donut" style="--donut-gradient:conic-gradient(${segments.join(',')})">
            <div class="sales-donut-center">
              <strong>${money(total)}</strong>
              <span>Total</span>
            </div>
          </div>
          <div class="sales-donut-legend">${legend}</div>
        </div>
      `;
    }
        function renderSellerChart(rows) {
      const container = root.querySelector('#sales-seller-chart');
      const totals = new Map();

      rows.forEach(sale => {
        const name = sale.seller_name || 'Não identificado';
        totals.set(name, (totals.get(name) || 0) + getSaleTotal(sale));
      });

      const entries = [...totals.entries()]
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 8);

      if (!entries.length) {
        container.innerHTML = '<div class="sales-chart-placeholder">Sem vendas confirmadas neste período.</div>';
        return;
      }

      const maxValue = Math.max(...entries.map(item => item.value), 1);

      container.innerHTML = entries.map((item, index) => `
        <div class="sales-seller-row">
          <div class="sales-seller-info">
            <span class="sales-seller-position">${String(index + 1).padStart(2, '0')}</span>
            <span class="sales-seller-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
            <strong>${money(item.value)}</strong>
          </div>
          <div class="sales-seller-track">
            <span style="width:${(item.value / maxValue) * 100}%"></span>
          </div>
        </div>
      `).join('');
    }

    function renderStatusChart(rows) {
      const container = root.querySelector('#sales-status-chart');

      const totals = groupBy(rows, sale => {
        const value = String(sale.status || 'Não informado').toUpperCase();
        return value;
      });

      const entries = [...totals.entries()]
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

      if (!entries.length) {
        container.innerHTML = '<div class="sales-chart-placeholder">Nenhuma venda encontrada.</div>';
        return;
      }

      const statusColors = {
        CONFIRMADA: '#263b32',
        CANCELADA: '#e5a84b',
        PENDENTE: '#c9ed45',
        RASCUNHO: '#c4cec0'
      };

      const total = entries.reduce((sum, item) => sum + item.value, 0);
      let currentAngle = 0;

      const segments = entries.map(item => {
        const start = currentAngle;
        currentAngle += (item.value / total) * 360;
        const color = statusColors[item.name] || '#8a9fc0';
        return `${color} ${start}deg ${currentAngle}deg`;
      });

      const legend = entries.map(item => {
        const color = statusColors[item.name] || '#8a9fc0';
        const percentage = total ? (item.value / total) * 100 : 0;

        return `
          <div class="sales-donut-legend-item">
            <span class="sales-legend-dot" style="--legend-color:${color}"></span>
            <span class="sales-legend-name">${escapeHtml(item.name)}</span>
            <strong>${percentage.toFixed(1).replace('.', ',')}%</strong>
            <small>${number(item.value)}</small>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div class="sales-donut-layout">
          <div class="sales-donut" style="--donut-gradient:conic-gradient(${segments.join(',')})">
            <div class="sales-donut-center">
              <strong>${number(total)}</strong>
              <span>Vendas</span>
            </div>
          </div>
          <div class="sales-donut-legend">${legend}</div>
        </div>
      `;
    }

    root.querySelectorAll('[data-sales-range]').forEach(button => {
      button.addEventListener('click', () => {
        applyRange(button.dataset.salesRange);
      });
    });

    [search, status, payment, seller, dateFrom, dateTo, minTotal, maxTotal]
      .filter(Boolean)
      .forEach(field => {
        field.addEventListener('input', () => scheduleLoad());
        field.addEventListener('change', () => scheduleLoad());
      });

    const clearButton = document.querySelector('#sales-clear');
    clearButton?.addEventListener('click', () => {
      selectedRange = 'all';
      root.querySelectorAll('[data-sales-range]').forEach(button => {
        button.classList.toggle('active', button.dataset.salesRange === 'all');
      });
      scheduleLoad(350);
    });

    root.querySelector('#btn-export-dashboard')
  ?.addEventListener('click', exportDashboard);

    load();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitForSalesPage, { once: true });
  } else {
    waitForSalesPage();
  }
})();