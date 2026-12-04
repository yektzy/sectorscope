// app.js — SectorScope bootstrap + UI wiring.
// Load order (staggered 2s between calls to respect the keyless rate
// limit): universe → stablecoins → categories → each sector, one by one.
// Every sector that fails is shown as "unavailable", never invented.
import { cg, getMode, getApiKey, setApiKey } from './js/coingecko.js';
import { computeRotation, SECTORS, MIN_SOLANA_COINS } from './js/sectors.js';
import { verifyMintAccount } from './js/solana.js';
import { buildNote } from './js/note.js';
import { getLang, setLang, t } from './js/i18n.js';
import {
  sleep, fmtUSD, fmtPct, fmtPp, fmtPrice, fmtTime, esc, shortAddr, LINKS,
} from './js/util.js';

const STAGGER_MS = 2000;

const $ = (id) => document.getElementById(id);
let state = null; // { universe, sectors, fetchedAt, sources }
let sortKey = 'shareChangePp';
let sortDir = -1; // -1 = desc, 1 = asc
let expandedSector = null;

function setProgress(text) {
  const el = $('loadingText');
  if (el) el.textContent = text;
}

function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-key]').forEach((el) => {
    if (!el.dataset.sort) el.textContent = t(el.dataset.i18nKey);
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
  const methodEn = $('methodEn');
  const methodId = $('methodId');
  if (methodEn && methodId) {
    methodEn.hidden = getLang() !== 'en';
    methodId.hidden = getLang() !== 'id';
  }
  $('langToggle').textContent = getLang() === 'en' ? 'ID' : 'EN';
  document.documentElement.lang = getLang();
}

function updateModeBadge() {
  const badge = $('modeBadge');
  const note = $('modeNote');
  if (getMode() === 'B') {
    badge.textContent = 'Mode B · Pro key';
    badge.classList.add('mode-b');
    note.textContent = t('mode_b');
  } else {
    badge.textContent = 'Mode A · keyless';
    badge.classList.remove('mode-b');
    note.textContent = t('mode_a');
  }
}

function sortSectors(sectors) {
  const ok = sectors.filter((s) => s.ok);
  const bad = sectors.filter((s) => !s.ok);
  ok.sort((a, b) => {
    const av = a[sortKey] ?? -Infinity;
    const bv = b[sortKey] ?? -Infinity;
    if (typeof av === 'string' || typeof bv === 'string') {
      return String(av).localeCompare(String(bv)) * sortDir;
    }
    return (av - bv) * sortDir;
  });
  return [...ok, ...bad];
}

function clsFor(n) {
  if (n === null || n === undefined) return '';
  return n > 0 ? 'good' : (n < 0 ? 'bad' : '');
}

function renderUniverse() {
  const u = state.universe;
  $('uniMcap').textContent = fmtUSD(u.mcap);
  $('uniChange').textContent = fmtPct(u.change7d, 2);
  $('uniChange').className = clsFor(u.change7d);
  $('uniCoins').textContent = `${u.coinsExStable} / ${u.totalCoins}`;
  $('uniStable').textContent = String(u.stableExcluded);
  $('fetchedAt').textContent = `${t('fetched')} ${fmtTime(state.fetchedAt)}`;
  $('sourceLine').textContent = `${t('source')}: CoinGecko API (${state.sources.join(', ')})`;
}

function renderTable() {
  const rows = sortSectors(state.sectors);
  const tbody = $('sectorRows');
  tbody.innerHTML = '';
  for (const s of rows) {
    const tr = document.createElement('tr');
    tr.className = 'sector-row' + (s.ok ? '' : ' row-unavail');
    if (s.ok) {
      tr.dataset.sector = s.id;
      tr.tabIndex = 0;
      tr.innerHTML = `
        <td><a href="${esc(s.categoryUrl)}" target="_blank" rel="noopener" class="sector-link">${esc(s.label)}</a>
          <span class="muted small block">${esc(s.note)}</span></td>
        <td class="num">${fmtUSD(s.mcap)}</td>
        <td class="num">${s.share.toFixed(2)}%</td>
        <td class="num ${clsFor(s.shareChangePp)}">${fmtPp(s.shareChangePp)}</td>
        <td class="num ${clsFor(s.change7d)}">${fmtPct(s.change7d)}</td>
        <td class="num ${clsFor(s.change24hCategory)}">${s.change24hCategory === null ? t('unavailable') : fmtPct(s.change24hCategory)}</td>
        <td><a href="${LINKS.coingeckoCoin(s.topCoin.id)}" target="_blank" rel="noopener">${esc(s.topCoin.name)}</a>
          <span class="muted small"> ${esc(s.topCoin.symbol.toUpperCase())}</span></td>
        <td class="num">${s.coinCount}</td>`;
    } else {
      tr.innerHTML = `
        <td><span class="sector-link">${esc(s.label)}</span>
          <span class="muted small block">${esc(s.note)}</span></td>
        <td colspan="7"><span class="unavail">${esc(t('unavailable'))} — ${esc(s.error || '')}</span></td>`;
    }
    tbody.appendChild(tr);

    if (s.ok && expandedSector === s.id) {
      const det = document.createElement('tr');
      det.className = 'detail-row';
      const top = s.coins.slice(0, 8);
      det.innerHTML = `<td colspan="8">
        <h4>${esc(t('detail_top_coins'))} — ${esc(s.label)}</h4>
        <table class="facts"><tbody>
        ${top.map((c) => `<tr>
          <td><a href="${LINKS.coingeckoCoin(c.id)}" target="_blank" rel="noopener">${esc(c.name)}</a>
            <span class="muted small"> ${esc(c.symbol.toUpperCase())}</span></td>
          <td class="num">${fmtUSD(c.market_cap)}</td>
          <td class="num ${clsFor(c.price_change_percentage_7d_in_currency)}">${fmtPct(c.price_change_percentage_7d_in_currency)}</td>
          <td class="num">${fmtPrice(c.current_price)}</td>
        </tr>`).join('')}
        </tbody></table>
        <p class="muted small">${esc(t('detail_top_coins'))} · ${esc(s.coinCount)} ${esc(t('coins_suffix'))} · <a href="${esc(s.categoryUrl)}" target="_blank" rel="noopener">CoinGecko category</a></p>
      </td></tr>`;
      tbody.appendChild(det);
    }
  }
  // sort indicators
  document.querySelectorAll('th[data-sort]').forEach((th) => {
    const arrow = th.dataset.sort === sortKey ? (sortDir === -1 ? ' ▼' : ' ▲') : '';
    th.textContent = t(th.dataset.i18nKey) + arrow;
  });
}

function renderChart() {
  const ok = state.sectors.filter((s) => s.ok)
    .sort((a, b) => (b.shareChangePp ?? 0) - (a.shareChangePp ?? 0));
  const box = $('chartBox');
  if (ok.length === 0) {
    box.innerHTML = `<p class="unavail">${esc(t('unavailable'))}</p>`;
    return;
  }
  const maxAbs = Math.max(...ok.map((s) => Math.abs(s.shareChangePp ?? 0)), 0.01);
  const rowH = 36;
  const labelW = 92;
  const valW = 72;
  const plotW = 380;
  const W = labelW + plotW + valW;
  const H = ok.length * rowH + 8;
  const zeroX = labelW + plotW / 2;
  const scale = (plotW / 2) / maxAbs;
  let rows = '';
  ok.forEach((s, i) => {
    const y = 8 + i * rowH;
    const v = s.shareChangePp ?? 0;
    const w = Math.max(Math.abs(v) * scale, v === 0 ? 0 : 2);
    const x = v >= 0 ? zeroX : zeroX - w;
    const color = v >= 0 ? 'var(--good)' : 'var(--danger)';
    // Value label: inside the bar (white) when the bar is wide enough,
    // otherwise outside the bar end. A long bar's outer end sits right
    // next to the label column, so an outside label would collide with it.
    const inside = w >= 70;
    const tx = inside ? (v >= 0 ? x + w - 6 : x + 6) : (v >= 0 ? x + w + 6 : x - 6);
    const anchor = inside ? (v >= 0 ? 'end' : 'start') : (v >= 0 ? 'start' : 'end');
    const cls = inside ? 'chart-val-in' : (v >= 0 ? 'good' : 'bad');
    rows += `<text x="${labelW - 8}" y="${y + 14}" text-anchor="end" class="chart-label">${esc(s.short || s.label)}</text>
      <rect x="${x}" y="${y + 4}" width="${w}" height="18" rx="3" fill="${color}" />
      <text x="${tx}" y="${y + 17}" text-anchor="${anchor}" class="chart-val ${cls}">${fmtPp(v)}</text>`;
  });
  box.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('chart_title'))}">
    <line x1="${zeroX}" y1="4" x2="${zeroX}" y2="${H - 4}" stroke="var(--border)" stroke-width="1" />
    ${rows}
  </svg>
  <p class="muted small">${esc(t('chart_sub'))}</p>`;
}

function renderNote() {
  const paras = buildNote(state.universe, state.sectors, getLang());
  $('noteBody').innerHTML = paras.map((p) => `<p>${esc(p)}</p>`).join('');
  $('noteTime').textContent = `${t('fetched')} ${fmtTime(state.fetchedAt)}`;
}

/** Render the onchain panel from state.onchain (structured, so the
 *  language toggle can re-translate it without re-fetching). */
function onchainHtml() {
  const oc = state.onchain;
  if (!oc) return `<p>${esc(t('loading'))}</p>`;
  if (oc.status === 'empty') return `<p class="unavail">${esc(t('unavailable'))}</p>`;
  if (oc.status === 'verified') {
    return `<p class="muted small">${esc(t('onchain_sub'))} (${esc(oc.gainerLabel)}: ${fmtPp(oc.gainerPp)})</p>
      <p><strong><a href="${LINKS.coingeckoCoin(oc.coin.id)}" target="_blank" rel="noopener">${esc(oc.coin.name)}</a>
      <span class="muted small"> ${esc(oc.coin.symbol.toUpperCase())}</span></strong>
      — <span class="good">${esc(t('onchain_verified'))}</span></p>
      <p class="mono">mint ${esc(oc.mint)} · owner ${esc(oc.owner)} · <a href="${LINKS.solscanToken(oc.mint)}" target="_blank" rel="noopener">Solscan</a></p>
      <p class="muted small">${esc(t('source'))}: CoinGecko API (platforms.solana) + Solana RPC (${esc(oc.rpc)}) · ${esc(t('fetched'))} ${fmtTime(oc.fetchedAt)}</p>`;
  }
  if (oc.status === 'notfound') {
    return `<p class="muted small">${esc(t('onchain_sub'))} (${esc(oc.gainerLabel)}: ${fmtPp(oc.gainerPp)})</p>
      <p><strong>${esc(oc.coin.name)}</strong> — <span class="bad">${esc(t('onchain_not_found'))}</span></p>
      <p class="mono">mint ${esc(oc.mint)}</p>`;
  }
  return `<p class="muted small">${esc(t('onchain_sub'))} (${esc(oc.gainerLabel)}: ${fmtPp(oc.gainerPp)})</p>
    <p><span class="unavail">${esc(t('onchain_unavailable'))}</span></p>
    <p class="muted small">${esc(t('onchain_no_mint'))} / RPC 429. ${esc(t('retry'))} with the Refresh button.</p>`;
}

async function renderOnchain() {
  const box = $('onchainBody');
  const ok = state.sectors.filter((s) => s.ok)
    .sort((a, b) => (b.shareChangePp ?? -Infinity) - (a.shareChangePp ?? -Infinity));
  if (ok.length === 0) {
    state.onchain = { status: 'empty' };
    box.innerHTML = onchainHtml();
    return;
  }
  const gainer = ok[0];
  if (state.onchain) { // already checked this load — just re-render (lang toggle)
    box.innerHTML = onchainHtml();
    return;
  }
  box.innerHTML = `<p class="muted small">${esc(t('onchain_sub'))} (${esc(gainer.label)}: ${fmtPp(gainer.shareChangePp)})</p>
    <p>${esc(t('loading'))}</p>`;
  // Try the gainer's top coins in order until one has a Solana mint.
  // Max 3 attempts, staggered — a failed /coins/{id} is NOT cached by the
  // API client, so without this memo the check would re-fire on every
  // re-render (language toggle) and burn the keyless rate limit.
  let result = { status: 'unavailable', gainerLabel: gainer.label, gainerPp: gainer.shareChangePp };
  for (const coin of gainer.coins.slice(0, 3)) {
    const detail = await cg.coinDetail(coin.id);
    if (!detail.ok || !detail.data || !detail.data.platforms) { await sleep(700); continue; }
    const mint = detail.data.platforms.solana;
    if (!mint) { await sleep(700); continue; }
    const v = await verifyMintAccount(mint);
    if (v.ok && v.exists) {
      result = { status: 'verified', gainerLabel: gainer.label, gainerPp: gainer.shareChangePp, coin, mint, owner: v.owner, rpc: v.rpc, fetchedAt: new Date() };
      break;
    }
    if (v.ok && !v.exists) {
      result = { status: 'notfound', gainerLabel: gainer.label, gainerPp: gainer.shareChangePp, coin, mint };
      break;
    }
    await sleep(700); // RPC failed for this coin: try the next one.
  }
  state.onchain = result;
  box.innerHTML = onchainHtml();
}

function renderAll() {
  renderUniverse();
  renderTable();
  renderChart();
  renderNote();
  renderOnchain();
}

async function loadData() {
  const loading = $('loadingPanel');
  const results = $('results');
  const errBox = $('errorBox');
  loading.hidden = false;
  results.hidden = true;
  errBox.hidden = true;
  $('refreshBtn').disabled = true;

  const sources = new Set();
  let hadError = false;

  setProgress(`${t('loading_step')} Solana universe…`);
  const uni = await cg.universe();
  if (!uni.ok || !Array.isArray(uni.data)) {
    errBox.hidden = false;
    const detail = uni.status === 429 ? t('rate_limited') : `${t('load_unreachable')} (${esc(uni.error || 'unknown')})`;
    errBox.innerHTML = `<strong>${esc(t('load_failed'))}</strong><br><span class="muted small">${detail}</span>`;
    loading.hidden = true;
    $('refreshBtn').disabled = false;
    return;
  }
  sources.add(uni.source);

  await sleep(STAGGER_MS);
  setProgress(`${t('loading_step')} stablecoins…`);
  const st = await cg.stablecoins();
  const stableIds = new Set();
  if (st.ok && Array.isArray(st.data)) {
    st.data.forEach((c) => stableIds.add(c.id));
    sources.add(st.source);
  } else {
    hadError = true; // fall back to a small hardcoded set; note it in Method
    ['tether', 'usd-coin', 'usds', 'dai', 'ethena-usd', 'first-digital-usd', 'paypal-usd', 'true-usd']
      .forEach((id) => stableIds.add(id));
  }

  await sleep(STAGGER_MS);
  setProgress(`${t('loading_step')} categories…`);
  const cat = await cg.categories();
  const cat24h = {};
  if (cat.ok && Array.isArray(cat.data)) {
    cat.data.forEach((c) => { cat24h[c.id] = c.market_cap_change_24h ?? null; });
    sources.add(cat.source);
  } else {
    hadError = true;
  }

  const sectorRows = {};
  for (let i = 0; i < SECTORS.length; i++) {
    const def = SECTORS[i];
    setProgress(`${t('loading_step')} ${def.label} (${i + 1}/${SECTORS.length})…`);
    const r = await cg.marketsByCategory(def.category, 50);
    if (r.ok && Array.isArray(r.data)) {
      sectorRows[def.id] = r.data;
      sources.add(r.source);
    } else {
      sectorRows[def.id] = null;
      hadError = true;
    }
    if (i < SECTORS.length - 1) await sleep(STAGGER_MS);
  }

  const { universe, sectors } = computeRotation(uni.data, stableIds, sectorRows, cat24h);
  state = { universe, sectors, fetchedAt: new Date(), sources: [...sources] };
  if (hadError) {
    errBox.hidden = false;
    errBox.textContent = t('load_failed');
  }
  loading.hidden = true;
  results.hidden = false;
  $('refreshBtn').disabled = false;
  renderAll();
}

function bindEvents() {
  $('refreshBtn').addEventListener('click', () => loadData());
  $('retryBtn').addEventListener('click', () => loadData());
  $('langToggle').addEventListener('click', () => {
    setLang(getLang() === 'en' ? 'id' : 'en');
    applyI18n();
    if (state) renderAll();
  });
  $('sectorRows').addEventListener('click', (e) => {
    const tr = e.target.closest('tr.sector-row');
    if (!tr || !tr.dataset.sector) return;
    if (e.target.closest('a')) return; // link click, not expand
    expandedSector = expandedSector === tr.dataset.sector ? null : tr.dataset.sector;
    renderTable();
  });
  $('sectorRows').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const tr = e.target.closest('tr.sector-row');
    if (!tr || !tr.dataset.sector) return;
    expandedSector = expandedSector === tr.dataset.sector ? null : tr.dataset.sector;
    renderTable();
  });
  document.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (sortKey === key) sortDir = -sortDir;
      else { sortKey = key; sortDir = -1; }
      renderTable();
    });
  });
  $('saveKeyBtn').addEventListener('click', () => {
    const v = $('apiKeyInput').value.trim();
    setApiKey(v);
    $('keyMsg').textContent = v ? t('key_saved') : t('key_removed');
    $('apiKeyInput').value = '';
    updateModeBadge();
  });
  $('clearKeyBtn').addEventListener('click', () => {
    setApiKey('');
    $('keyMsg').textContent = t('key_removed');
    $('apiKeyInput').value = '';
    updateModeBadge();
  });
}

function init() {
  applyI18n();
  updateModeBadge();
  bindEvents();
  if (getApiKey()) $('apiKeyInput').placeholder = '•••••••• (key saved)';
  loadData();
}

init();
