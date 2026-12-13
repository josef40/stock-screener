import { ctx, el, state } from './state.js';
import { resizeDrawCanvas } from './drawings.js';
import { getActiveRows, loadScreener, loadWatchlist } from './data-fetch.js';
import { loadWatchlistSections, renderList } from './list-panel.js';
import { applyTimeframeUi, closeModuleMenu } from './chart-controller.js';
import { loadIndicesSectors } from './indices-sectors.js';
import { renderHolidaysCalendar, updateChartClock, updateMarketStatusPill } from './holidays.js';
import { applyTabUi, loadSyncLogs, pollSyncStatus, renderSyncStatusText, restoreListScroll, switchTab } from './sync-ui.js';
import { loadBackupStatus, loadBatchFetchQueue, loadChartAvailability, loadDrawingHistory, openSymbolChart, pollAllStocksFetchStatus, pollBatchFetchStatus, pollIndicesSectorsFetchStatus, renderAllStocksFetchStatus, renderBatchFetchQueue } from './fetching.js';

export function parseRouteFromLocation() {
    const segments = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
    if (!segments.length || segments[0] === 'index.html') {
        return { module: null, symbol: null };
    }
    const first = segments[0].toLowerCase();
    if (first === 'charting') {
        const segSym = segments[1] ? decodeURIComponent(segments[1]).trim().toUpperCase() : null;
        const qSym = (!segSym && (window.location.search === '?CI' || window.location.search === '?DI'))
            ? '?CI'
            : null;
        return { module: 'charting', symbol: segSym || qSym || null };
    }
    if (first === 'holiday' || first === 'holidays') {
        return { module: 'holidays', symbol: null };
    }
    if (first === 'custom-index' || first === 'sectors') {
        return { module: first, symbol: null };
    }
    if (first === 'dinson-index' || first === 'indices-sectors') {
        return { module: first === 'dinson-index' ? 'custom-index' : 'sectors', symbol: null };
    }
    if (segments.length === 1) {
        return { module: 'charting', symbol: decodeURIComponent(segments[0]).trim().toUpperCase() };
    }
    return { module: null, symbol: null };
}

function getTargetPathForState(modKey, symbol) {
    if (modKey === 'charting') {
        if (!symbol) return '/charting';
        const upper = symbol.toUpperCase();
        if (upper.startsWith('?')) return `/charting/${upper}`;
        return `/charting/${encodeURIComponent(upper)}`;
    }
    return `/${modKey}`;
}

export function syncUrlFromState() {
    const modKey = localStorage.getItem('cr_active_module') || 'charting';
    const targetPath = getTargetPathForState(modKey, state.activeSymbol);
    const current = window.location.pathname + window.location.search;
    if (current !== targetPath) {
        history.replaceState(null, '', targetPath);
    }
}

export function setActiveModule(modKey, { updateUrl = true } = {}) {
    if (!el.moduleMenu) return;
    const options = Array.from(el.moduleMenu.querySelectorAll('.module-option'));
    const chosen = options.find(opt => opt.dataset.module === modKey && !opt.disabled)
        || options.find(opt => !opt.disabled)
        || options[0];
    if (!chosen) return;

    const key = chosen.dataset.module;
    const label = chosen.textContent.trim();
    const desc = chosen.dataset.desc || '';

    localStorage.setItem('cr_active_module', key);
    if (updateUrl) {
        syncUrlFromState();
    }
    if (el.activeModuleLabel) el.activeModuleLabel.textContent = label;
    options.forEach(opt => opt.classList.toggle('active', opt === chosen));

    const isCharting = key === 'charting';
    const isCustomIndex = key === 'custom-index';
    const isSectors = key === 'sectors';
    const isMarketOverview = isCustomIndex || isSectors;
    const isHolidays = key === 'holidays';
    document.body.classList.toggle('non-charting-mode', !isCharting);
    if (el.sidePanel) el.sidePanel.classList.toggle('non-charting-mode', !isCharting);
    if (el.modulePlaceholderPane) el.modulePlaceholderPane.classList.add('hidden');
    if (el.indicesSectorsView) {
        el.indicesSectorsView.classList.toggle('hidden', !isMarketOverview);
        el.indicesSectorsView.dataset.mode = isCustomIndex ? 'custom-index' : (isSectors ? 'sectors' : '');
    }
    if (el.isViewTitle && isMarketOverview) {
        el.isViewTitle.textContent = isCustomIndex ? 'Custom Index' : 'Sectors';
    }
    if (el.holidaysView) el.holidaysView.classList.toggle('hidden', !isHolidays);
    if (isMarketOverview) {
        loadIndicesSectors();
    } else if (isHolidays) {
        renderHolidaysCalendar();
    }
    closeModuleMenu();
}


// --- Init ---
async function init() {
    const initModuleRoute = parseRouteFromLocation();
    if (el.btnModuleSwitcher && el.moduleMenu) {
        setActiveModule(initModuleRoute.module || localStorage.getItem('cr_active_module') || 'charting', { updateUrl: false });
    }
    resizeDrawCanvas();
    applyTimeframeUi(state.timeframe);
    pollSyncStatus();
    pollBatchFetchStatus();
    fetch('/api/version')
        .then(r => r.ok ? r.json() : null)
        .then(v => {
            if (v && v.version && el.appVersion) {
                const verLine = v.version
                    .split(/\r?\n/)
                    .map(s => s.trim())
                    .find(Boolean);
                if (verLine) el.appVersion.textContent = verLine;
            }
        })
        .catch(() => { });
    const savedListTab = localStorage.getItem('cr_active_list_tab');
    state.activeListTab = (savedListTab === 'watchlist' || savedListTab === 'screener' || savedListTab === 'indices-sectors')
        ? savedListTab
        : 'screener';
    const savedTab = localStorage.getItem('cr_active_tab');
    const initialTab = (savedTab === 'watchlist' || savedTab === 'screener' || savedTab === 'indices-sectors' || savedTab === 'drawings' || savedTab === 'fetching')
        ? savedTab
        : 'screener';
    applyTabUi(initialTab);
    renderBatchFetchQueue();
    renderAllStocksFetchStatus();
    if (initialTab === 'logs') {
        loadSyncLogs();
    } else if (initialTab === 'drawings') {
        loadDrawingHistory();
    }

    state.screenerSymbol = localStorage.getItem('cr_screener_symbol');
    state.watchlistSymbol = localStorage.getItem('cr_watchlist_symbol');
    state.indicesSectorsSymbol = localStorage.getItem('cr_indices_sectors_symbol');
    const initRoute = parseRouteFromLocation();
    const savedSymbol = initRoute.symbol || localStorage.getItem('cr_active_symbol');
    if (savedSymbol) {
        state.activeSymbol = savedSymbol;
    }
    syncUrlFromState();

    if (state.activeSymbol) {
        openSymbolChart(state.activeSymbol);
    }

    const watchlistPromise = Promise.all([loadWatchlist(), loadWatchlistSections()]);
    const screenerPromise = loadScreener();
    loadBatchFetchQueue();
    loadDrawingHistory();
    loadSyncLogs();
    loadChartAvailability();
    loadBackupStatus();
    loadIndicesSectors();

    if (initialTab === 'watchlist') {
        await watchlistPromise;
    } else if (initialTab === 'screener') {
        await screenerPromise;
    }

    pollSyncStatus();
    pollBatchFetchStatus();
    pollAllStocksFetchStatus();
    pollIndicesSectorsFetchStatus();
    if (initialTab !== 'logs' && initialTab !== 'drawings' && initialTab !== 'fetching') {
        switchTab(initialTab);
        restoreListScroll(initialTab);
        if (state.activeSymbol) {
            const idx = getActiveRows().findIndex(r => r.symbol === state.activeSymbol);
            if (idx >= 0) {
                state.selectedIndex = idx;
                renderList();
            }
        }
    }
    ctx.isListScrollInitialized = true;
    pollSyncStatus();
    pollBatchFetchStatus();
    setInterval(pollSyncStatus, 2000);
    setInterval(renderSyncStatusText, 1000);
    updateChartClock();
    updateMarketStatusPill();
    setInterval(() => {
        updateChartClock();
        updateMarketStatusPill();
    }, 1000);
}
queueMicrotask(init);

