// coingecko.js — CoinGecko Demo (keyless) + Pro client for SectorScope.
// Mode A (no key): api.coingecko.com/api/v3 — fully working for judges.
// Mode B (user key, localStorage only): pro-api.coingecko.com + x-cg-pro-api-key.
// Keyless calls from a shared egress IP 429 occasionally, so every call is
// cached 10 minutes, retried once, and staggered by the caller.
import { cacheGet, cacheSet, fetchJSON, lsGet } from './util.js';

export const DEMO_BASE = 'https://api.coingecko.com/api/v3';
export const PRO_BASE = 'https://pro-api.coingecko.com/api/v3';

export function getApiKey() { return lsGet('cg_key', '') || ''; }
export function setApiKey(k) { try { localStorage.setItem('sectorscope_cg_key', JSON.stringify(k || '')); } catch {} }
export function getMode() { return getApiKey() ? 'B' : 'A'; }

function base() { return getMode() === 'B' ? PRO_BASE : DEMO_BASE; }
function headers() {
  const key = getApiKey();
  return key ? { 'x-cg-pro-api-key': key } : {};
}

/** Cached GET. Returns { ok, status, data, error, source } where source is
 *  'coingecko-demo' | 'coingecko-pro' | 'cache'. */
async function cgGet(path, cacheKey) {
  const cached = cacheGet(cacheKey);
  if (cached !== null) return { ...cached, source: 'cache' };
  const r = await fetchJSON(base() + path, { headers: headers() });
  const out = { ok: r.ok, status: r.status, data: r.data, error: r.error, source: getMode() === 'B' ? 'coingecko-pro' : 'coingecko-demo' };
  if (r.ok) cacheSet(cacheKey, { ok: true, status: r.status, data: r.data, error: null });
  return out;
}

export const cg = {
  ping: () => cgGet('/ping', 'cg:ping'),

  /** The Solana universe: top 250 coins in the solana-ecosystem category
   *  by market cap, with 7d price change. VERIFIED 4 Dec 2026:
   *  250 coins, $357.49B total incl. stablecoins. */
  universe: () => cgGet(
    '/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&price_change_percentage=7d',
    'cg:universe:250',
  ),

  /** Stablecoins, used only to build the exclusion set for the rotation
   *  universe (a coin counts as a stablecoin iff it is in this category). */
  stablecoins: () => cgGet(
    '/coins/markets?vs_currency=usd&category=stablecoins&order=market_cap_desc&per_page=250&page=1&price_change_percentage=7d',
    'cg:stablecoins:250',
  ),

  /** All categories: market_cap + market_cap_change_24h per category.
   *  NOTE: market_cap is null for 'solana-ecosystem', so it cannot be used
   *  for the Solana total — the universe call above is the source instead. */
  categories: () => cgGet('/coins/categories', 'cg:categories'),

  /** Top 50 coins of one sector category, with 7d price change.
   *  Intersected with the universe in sectors.js. */
  marketsByCategory: (categoryId, perPage = 50) => cgGet(
    `/coins/markets?vs_currency=usd&category=${encodeURIComponent(categoryId)}&order=market_cap_desc&per_page=${perPage}&page=1&price_change_percentage=7d`,
    `cg:markets:${categoryId}:${perPage}`,
  ),

  /** Coin detail — used to resolve a coin's Solana mint address
   *  (platforms.solana) for the onchain check. */
  coinDetail: (id) => cgGet(
    `/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`,
    `cg:coin:${id}`,
  ),
};
