// sectors.js — curated sector definitions + the rotation computation.
//
// METHOD (documented in-app, "Method" panel):
// 1. Universe = top 250 coins in CoinGecko's solana-ecosystem category
//    (/coins/markets, per_page=250, 7d change). Stablecoins — coins that are
//    in the stablecoins category — are EXCLUDED from the rotation universe,
//    because their (huge, flat) market caps would drown the rotation signal.
// 2. For each curated sector category, fetch its top 50 coins and intersect
//    with the universe coin IDs = the sector's Solana slice.
// 3. Per sector: mcap now = sum of slice market caps. Estimated mcap 7 days
//    ago = sum over coins of mcap / (1 + 7d_change/100). A coin whose 7d
//    change is missing counts as unchanged (mcap7dAgo = mcap) — this is an
//    estimate, not an exact historical snapshot.
// 4. Share = slice mcap / universe mcap (ex-stablecoins), now and 7d ago.
//    Share change is reported in percentage points (pp).
//    MCap-weighted 7d change = mcapNow / mcap7dAgo - 1.
// 5. A coin can sit in several sectors (e.g. render-token is AI and DePIN;
//    chainlink is RWA and DeFi), so sector shares do NOT sum to 100%.
import { LINKS } from './util.js';

export const SECTORS = [
  { id: 'ai',        label: 'AI',           category: 'artificial-intelligence',     note: 'AI tokens' },
  { id: 'depin',     label: 'DePIN',        category: 'depin',                       note: 'Decentralized physical infrastructure' },
  { id: 'rwa',       label: 'RWA',          category: 'real-world-assets-rwa',       note: 'Tokenized real-world assets' },
  { id: 'defi',      label: 'DeFi',         category: 'decentralized-finance-defi',  note: 'Decentralized finance' },
  { id: 'gaming',    label: 'Gaming',       category: 'gaming',                      note: 'Gaming tokens' },
  { id: 'payments',  label: 'Payments',     category: 'payment-solutions',           note: 'Payment tokens' },
  { id: 'solmeme',   label: 'Solana Meme',  short: 'Sol Meme',   category: 'solana-meme-coins',           note: 'Memecoins on Solana' },
  { id: 'meme',      label: 'Meme',         category: 'meme-token',                  note: 'Memecoins (all chains, Solana slice)' },
  { id: 'dex',       label: 'DEX',          category: 'decentralized-exchange',      note: 'Decentralized exchange tokens' },
  { id: 'launchpad', label: 'Launchpad',    category: 'launchpad',                   note: 'Launchpad tokens' },
];

/** A sector needs at least this many Solana coins in its top 50 to be shown. */
export const MIN_SOLANA_COINS = 3;

/** Rotation threshold: a sector is "rotating in/out" if its share moved
 *  by at least this many percentage points in 7 days. */
export const ROTATION_THRESHOLD_PP = 0.05;

/** Estimated market cap 7 days ago for one coin, from its current mcap and
 *  its 7d price change. Missing 7d change => treated as unchanged. */
export function mcap7dAgo(coin) {
  const mcap = coin.market_cap || 0;
  const chg = coin.price_change_percentage_7d_in_currency;
  if (chg === null || chg === undefined || Number.isNaN(chg)) return mcap;
  return mcap / (1 + chg / 100);
}

/**
 * Compute the rotation table.
 * @param {Array} universeCoins — raw /coins/markets rows for solana-ecosystem
 * @param {Set<string>} stableIds — coin ids in the stablecoins category
 * @param {Object} sectorRows — { sectorId: raw /coins/markets rows | null }
 * @param {Object} cat24h — { categoryId: market_cap_change_24h | null }
 * @returns {{ universe: {...}, sectors: [...] }}
 */
export function computeRotation(universeCoins, stableIds, sectorRows, cat24h) {
  const uniCoins = universeCoins.filter((c) => !stableIds.has(c.id));
  const uniIds = new Set(uniCoins.map((c) => c.id));
  const uniMcap = uniCoins.reduce((s, c) => s + (c.market_cap || 0), 0);
  const uniMcap7d = uniCoins.reduce((s, c) => s + mcap7dAgo(c), 0);

  const universe = {
    totalCoins: universeCoins.length,
    coinsExStable: uniCoins.length,
    stableExcluded: universeCoins.length - uniCoins.length,
    mcap: uniMcap,
    mcap7dAgo: uniMcap7d,
    change7d: uniMcap7d > 0 ? (uniMcap / uniMcap7d - 1) * 100 : null,
    topCoin: uniCoins[0] || null,
  };

  const sectors = SECTORS.map((def) => {
    const raw = sectorRows[def.id];
    if (raw === null || raw === undefined) {
      return { ...def, ok: false, error: 'fetch failed', coins: [] };
    }
    const slice = raw
      .filter((c) => uniIds.has(c.id) && !stableIds.has(c.id))
      .sort((a, b) => (b.market_cap || 0) - (a.market_cap || 0));
    if (slice.length < MIN_SOLANA_COINS) {
      return { ...def, ok: false, error: `only ${slice.length} Solana coins in top 50 (min ${MIN_SOLANA_COINS})`, coins: slice };
    }
    const mcap = slice.reduce((s, c) => s + (c.market_cap || 0), 0);
    const mcap7d = slice.reduce((s, c) => s + mcap7dAgo(c), 0);
    const share = uniMcap > 0 ? (mcap / uniMcap) * 100 : null;
    const share7d = uniMcap7d > 0 ? (mcap7d / uniMcap7d) * 100 : null;
    return {
      ...def,
      ok: true,
      error: null,
      coins: slice,
      coinCount: slice.length,
      fetchedCount: raw.length,
      mcap,
      mcap7dAgo: mcap7d,
      share,
      share7dAgo: share7d,
      shareChangePp: share !== null && share7d !== null ? share - share7d : null,
      change7d: mcap7d > 0 ? (mcap / mcap7d - 1) * 100 : null,
      change24hCategory: cat24h[def.category] ?? null,
      topCoin: slice[0] || null,
      categoryUrl: LINKS.coingeckoCategory(def.category),
    };
  });

  return { universe, sectors };
}
