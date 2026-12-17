import { VALID_SAVED_COLORS, ctx, el, state } from './state.js';
import { MA_CONFIGS, computeSmaData } from './chart-core.js';
import { loadIndicesSectorsColors } from './list-panel.js';
import { updateMarketSignal } from './sync-ui.js';
import { openSymbolChart } from './fetching.js';
import { setActiveModule } from './main.js';

export const MARKET_SECTORS = [
    { symbol: 'QQQ', name: 'Nasdaq 100', description: 'Invesco QQQ Trust (Nasdaq-100 Index).' },
    { symbol: 'XLK', name: 'Information Technology', description: 'Software, hardware, semiconductors, and IT services.' },
    { symbol: 'XLC', name: 'Communication Services', description: 'Telecom carriers, media, entertainment, and interactive media.' },
    { symbol: 'XLV', name: 'Health Care', description: 'Pharmaceuticals, biotechnology, medical devices, and healthcare providers.' },
    { symbol: 'XLY', name: 'Consumer Discretionary', description: 'Non-essential goods and services like autos, retail, travel, and leisure.' },
    { symbol: 'XLP', name: 'Consumer Staples', description: 'Everyday essentials like food, beverages, and household items.' },
    { symbol: 'XLF', name: 'Financials', description: 'Banks, insurance, asset managers, and financial services.' },
    { symbol: 'XLRE', name: 'Real Estate', description: 'Property development, management, and REITs.' },
    { symbol: 'XLE', name: 'Energy', description: 'Oil, gas, fuels, and energy equipment/services.' },
    { symbol: 'XLB', name: 'Materials', description: 'Chemicals, metals, mining, construction materials, and packaging.' },
    { symbol: 'XLU', name: 'Utilities', description: 'Electric, gas, and water providers.' },
    { symbol: 'XLI', name: 'Industrials', description: 'Aerospace, defense, machinery, construction, and transportation.' },
];

const savedIsColors = loadIndicesSectorsColors();
state.indicesSectorsRows = MARKET_SECTORS.map(item => {
    const c = savedIsColors[item.symbol];
    return {
        symbol: item.symbol,
        name: item.name,
        exchange: 'ETF',
        type: 'ETF',
        close: 0,
        avgDollarVol20: 0,
        adrPct20: 0,
        inWatchlist: false,
        color: VALID_SAVED_COLORS.has(c) ? c : null,
    };
});
if (el.indicesSectorsCount) {
    el.indicesSectorsCount.textContent = state.indicesSectorsRows.length;
}

const indicesSectorsChartMap = new Map();
ctx.indicesSectorsRawData = null;
let syncingIsCrosshair = false;
let indicesSectorsSyncCross = localStorage.getItem('cr_is_cross_sync') === 'true';

function loadModeDays(key, fallbackKey, defaultDays = 200) {
    const raw = localStorage.getItem(key) ?? (fallbackKey ? localStorage.getItem(fallbackKey) : null);
    const num = Number(raw);
    return (num === 100 || num === 200 || num === 500) ? num : defaultDays;
}

function loadModeMaVis(key, fallbackKey, default50 = false) {
    try {
        const rawStr = localStorage.getItem(key) ?? (fallbackKey ? localStorage.getItem(fallbackKey) : null);
        const raw = JSON.parse(rawStr || 'null');
        if (raw && typeof raw === 'object') {
            return {
                10: raw[10] === true,
                20: raw[20] === true,
                50: default50 ? raw[50] !== false : raw[50] === true,
                200: raw[200] === true,
            };
        }
    } catch {
        // ignore
    }
    return { 10: false, 20: false, 50: default50, 200: false };
}

let sectorsDays = loadModeDays('cr_sec_days', 'cr_is_days', 200);
const sectorsMaVis = loadModeMaVis('cr_sec_ma_vis', 'cr_is_ma_vis', false);

function applyIndicesSectorsMaVisibility() {
    const group = document.getElementById('is-ma-toggle-group');
    if (group) {
        group.querySelectorAll('.sent-leg-item').forEach(btn => {
            const p = Number(btn.dataset.ma);
            btn.classList.toggle('active', Boolean(sectorsMaVis[p]));
        });
    }
    for (const entry of indicesSectorsChartMap.values()) {
        if (entry.maSeriesList) {
            entry.maSeriesList.forEach(({ period, series }) => {
                series.applyOptions({ visible: Boolean(sectorsMaVis[period]) });
            });
        }
    }
}

const isMaGroupEl = document.getElementById('is-ma-toggle-group');
if (isMaGroupEl) {
    applyIndicesSectorsMaVisibility();
    isMaGroupEl.querySelectorAll('.sent-leg-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const p = Number(btn.dataset.ma);
            if (![10, 20, 50, 200].includes(p)) return;
            sectorsMaVis[p] = !sectorsMaVis[p];
            localStorage.setItem('cr_sec_ma_vis', JSON.stringify(sectorsMaVis));
            applyIndicesSectorsMaVisibility();
        });
    });
}

const btnIsCrossToggle = document.getElementById('btn-is-cross-toggle');
function applyIndicesSectorsCrosshair() {
    if (btnIsCrossToggle) {
        btnIsCrossToggle.classList.toggle('active', indicesSectorsSyncCross);
    }
    if (!indicesSectorsSyncCross) {
        for (const entry of indicesSectorsChartMap.values()) {
            entry.chart.clearCrosshairPosition();
        }
    }
}

if (btnIsCrossToggle) {
    applyIndicesSectorsCrosshair();
    btnIsCrossToggle.addEventListener('click', () => {
        indicesSectorsSyncCross = !indicesSectorsSyncCross;
        localStorage.setItem('cr_is_cross_sync', String(indicesSectorsSyncCross));
        applyIndicesSectorsCrosshair();
    });
}

function syncIsDaysBtns() {
    if (!el.isDaysToggle) return;
    el.isDaysToggle.querySelectorAll('.btn-days-opt').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.days === String(sectorsDays));
    });
}

if (el.isDaysToggle) {
    syncIsDaysBtns();
    el.isDaysToggle.querySelectorAll('.btn-days-opt').forEach(btn => {
        btn.addEventListener('click', () => {
            const raw = btn.dataset.days;
            const num = Number(raw);
            sectorsDays = (num === 100 || num === 500) ? num : 200;
            localStorage.setItem('cr_sec_days', String(sectorsDays));
            syncIsDaysBtns();
            renderIndicesSectorsData();
        });
    });
}

function ensureIndicesSectorsGridBuilt() {
    if (!el.sectorsGrid || indicesSectorsChartMap.size > 0) return;

    const buildGroup = (items, container) => {
        container.innerHTML = '';
        for (const item of items) {
            const card = document.createElement('div');
            card.className = 'is-card' + (item.symbol === 'QQQ' ? ' is-qqq-card' : '');

            const head = document.createElement('div');
            head.className = 'is-card-head';
            head.title = `Open ${item.symbol} in Charting`;
            head.innerHTML =
                `<span class="is-card-sym">${item.symbol}</span>` +
                `<span class="is-card-name">${item.name}</span>`;
            head.addEventListener('click', () => {
                setActiveModule('charting');
                openSymbolChart(item.symbol);
            });

            const chartEl = document.createElement('div');
            chartEl.className = 'is-card-chart';

            const hoverDateEl = document.createElement('span');
            hoverDateEl.className = 'is-hover-date hidden';
            chartEl.appendChild(hoverDateEl);

            const daysEl = document.createElement('span');
            daysEl.className = 'is-chart-days hidden';
            chartEl.appendChild(daysEl);

            card.append(head, chartEl);
            container.appendChild(card);

            const miniChart = LightweightCharts.createChart(chartEl, {
                layout: {
                    background: { type: 'solid', color: '#0d1117' },
                    textColor: '#8b949e',
                    fontFamily: 'Inter, sans-serif',
                    fontSize: 10,
                    attributionLogo: false,
                },
                grid: {
                    vertLines: { visible: false },
                    horzLines: { visible: false },
                },
                rightPriceScale: {
                    visible: false,
                    borderVisible: false,
                    scaleMargins: { top: 0.08, bottom: 0.08 },
                },
                leftPriceScale: { visible: false },
                timeScale: {
                    visible: false,
                    borderVisible: false,
                },
                handleScroll: false,
                handleScale: false,
                crosshair: {
                    mode: LightweightCharts.CrosshairMode.Normal,
                    horzLine: { visible: true, labelVisible: false, style: LightweightCharts.LineStyle.Solid },
                    vertLine: { visible: true, labelVisible: false, style: LightweightCharts.LineStyle.Solid },
                },
            });

            const series = miniChart.addCandlestickSeries({
                upColor: '#26a69a',
                downColor: '#ef5350',
                borderVisible: false,
                wickUpColor: '#ffffff',
                wickDownColor: '#ffffff',
                priceLineVisible: false,
                lastValueVisible: false,
            });

            const maSeriesList = MA_CONFIGS.map(cfg => ({
                period: cfg.period,
                series: miniChart.addLineSeries({
                    color: cfg.color,
                    lineWidth: 1,
                    priceLineVisible: false,
                    lastValueVisible: false,
                    crosshairMarkerVisible: false,
                    visible: Boolean(sectorsMaVis[cfg.period]),
                }),
            }));

            const ro = new ResizeObserver(() => {
                miniChart.applyOptions({
                    width: chartEl.clientWidth,
                    height: chartEl.clientHeight,
                });
            });
            ro.observe(chartEl);

            miniChart.subscribeCrosshairMove((param) => {
                if (syncingIsCrosshair) return;
                syncingIsCrosshair = true;
                try {
                    const hasPoint = param && param.point && param.time != null && param.point.x >= 0 && param.point.y >= 0;
                    if (hasPoint) {
                        hoverDateEl.textContent = new Date(Number(param.time) * 1000).toISOString().slice(0, 10);
                        hoverDateEl.classList.remove('hidden');
                        const maxLeft = Math.max(0, chartEl.clientWidth - hoverDateEl.offsetWidth);
                        const left = Math.max(0, Math.min(maxLeft, param.point.x - hoverDateEl.offsetWidth / 2));
                        hoverDateEl.style.left = `${left}px`;
                    } else {
                        hoverDateEl.classList.add('hidden');
                    }

                    for (const [otherSym, other] of indicesSectorsChartMap.entries()) {
                        if (otherSym === item.symbol || other.chartEl.clientWidth <= 0) continue;
                        if (!hasPoint || !indicesSectorsSyncCross) {
                            other.chart.clearCrosshairPosition();
                            continue;
                        }
                        const bar = other.barByTime?.get(param.time);
                        if (bar) {
                            other.chart.setCrosshairPosition(bar.close, param.time, other.series);
                        } else {
                            other.chart.clearCrosshairPosition();
                        }
                    }
                } finally {
                    syncingIsCrosshair = false;
                }
            });

            indicesSectorsChartMap.set(item.symbol, {
                chart: miniChart,
                series,
                maSeriesList,
                chartEl,
                daysEl,
                barByTime: new Map(),
            });
        }
    };

    buildGroup(MARKET_SECTORS, el.sectorsGrid);
}

function renderIndicesSectorsData() {
    if (!ctx.indicesSectorsRawData) return;
    for (const [sym, entry] of indicesSectorsChartMap.entries()) {
        const allBars = ctx.indicesSectorsRawData[sym] || [];
        if (entry.daysEl) {
            if (allBars.length > 0) {
                entry.daysEl.textContent = `${allBars.length}d`;
                entry.daysEl.classList.remove('hidden');
            } else {
                entry.daysEl.textContent = '';
                entry.daysEl.classList.add('hidden');
            }
        }
        const bars = allBars.slice(-sectorsDays);
        const minVisibleTime = bars.length > 0 ? bars[0].time : Infinity;
        entry.barByTime = new Map(bars.map(b => [b.time, b]));
        entry.series.setData(bars.map(b => ({
            time: b.time,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
        })));
        if (entry.maSeriesList) {
            entry.maSeriesList.forEach(({ period, series }) => {
                series.setData(computeSmaData(allBars, period).filter(p => p.time >= minVisibleTime));
            });
        }
        entry.chart.applyOptions({
            width: entry.chartEl.clientWidth,
            height: entry.chartEl.clientHeight,
        });
        if (bars.length > 0) {
            const visibleSpan = sectorsDays;
            const gapBars = Math.max(5, Math.round(visibleSpan * 0.05));
            entry.chart.timeScale().setVisibleLogicalRange({
                from: bars.length - visibleSpan,
                to: bars.length + gapBars,
            });
        }
    }
    updateMarketSignal();
}

let indicesSectorsFetchPromise = null;

export async function ensureIndicesSectorsDataLoaded({ force = false } = {}) {
    if (ctx.indicesSectorsRawData && !force) return ctx.indicesSectorsRawData;
    if (indicesSectorsFetchPromise && !force) return indicesSectorsFetchPromise;
    indicesSectorsFetchPromise = (async () => {
        try {
            const res = await fetch('/api/indices-sectors/daily');
            if (!res.ok) return null;
            ctx.indicesSectorsRawData = await res.json();
            updateMarketSignal();
            return ctx.indicesSectorsRawData;
        } catch {
            return null;
        } finally {
            indicesSectorsFetchPromise = null;
        }
    })();
    return indicesSectorsFetchPromise;
}

export async function loadIndicesSectors() {
    const isVisible = el.indicesSectorsView && !el.indicesSectorsView.classList.contains('hidden');
    if (isVisible) {
        applyIndicesSectorsMaVisibility();
        syncIsDaysBtns();
        ensureIndicesSectorsGridBuilt();
    }
    const data = await ensureIndicesSectorsDataLoaded({ force: isVisible });
    if (!data) return;
    if (isVisible) {
        renderIndicesSectorsData();
    }
}

