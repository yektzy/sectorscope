# PLAN — CoinGecko Long Tail, Analytics track

## Concept
**SectorScope — a narrative rotation tracker.** A dashboard showing which
Solana sectors are gaining market share week on week, plus an auto-written
weekly rotation note generated from the computed numbers (templated
sentences from real figures, EN + ID). The bar is insight: show what the
numbers mean, not just the numbers.

Deliberately different from SolScope (AI Agents track): SolScope is a
single-token due-diligence memo agent. SectorScope is sector/category level
ONLY — no per-token memo, no verdict/scoring agent, no watchlist, no token
due-diligence. Different UI (amber accent, 1080px wide, two-column
chart+note grid) and fresh code written for this project; only the proven
patterns are reused (Mode A/B client, 10-min cache, fetch+timeout+retry,
EN/ID toggle).

## Data method
1. **Universe** — top 250 coins in CoinGecko's `solana-ecosystem` category
   (`/coins/markets`, `per_page=250`, `price_change_percentage=7d`).
   Stablecoins (coins in the `stablecoins` category) are EXCLUDED, because
   their huge, flat market caps would drown the rotation signal.
2. **Sector slice** — for each curated sector, fetch its top 50 coins and
   intersect with the universe coin IDs.
3. **Per sector** — Solana-slice mcap now; estimated mcap 7d ago =
   sum of `mcap / (1 + 7d_change/100)`; share of the universe now and 7d
   ago; share change in percentage points; mcap-weighted 7d change.
4. **Overlap is expected** — a coin can sit in several sectors (RENDER in
   AI + DePIN, LINK in RWA + DeFi), so shares do not sum to 100%.

## Endpoint verification log (live, from this VM)
- **4 Dec 2026 ~15:20 WIB** — universe: 250 coins, $357.49B total incl.
  stablecoins, $107.57B excl. stablecoins. Sectors (Solana coins in top 50):
  AI 6 ($1.25B), DePIN 11 ($1.45B), RWA 19 ($17.81B), Gaming 12 ($0.52B),
  Payments 5 ($0.32B), Solana Meme 21 ($1.41B), Meme 22 ($1.84B),
  DEX 9 ($2.69B), Launchpad 9 ($2.86B). **DeFi hit HTTP 429 in this run**
  (task spot-check said 18/50, $15.95B) — rate limits are real; the app
  retries once, staggers calls ~800ms apart, and shows "unavailable" per
  failed sector instead of inventing a figure.
- **4 Dec 2026 ~15:22 WIB** — `/coins/render-token` returns
  `platforms.solana = rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof`;
  `/coins/chainlink` returns a Solana mint too. Solana RPC
  `getAccountInfo` (object params `{"encoding":"base64"}`) verifies the
  RENDER mint exists, owner `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA`
  (SPL Token program). Note: the string form of the encoding param is
  rejected (-32602) — the app uses the object form.
- `/coins/categories` returns `market_cap_change_24h` per category, but
  `market_cap` is **null** for `solana-ecosystem` — never use it for the
  Solana total.

## Rules (from the track page; same as SolScope's track)
- Built during the hackathon (1–15 Dec 2026). Submit: live app/demo link +
  public GitHub repo + demo video ≤ 3 min + README (setup, `.env.example`,
  "How CoinGecko API is used", "How Solana is used", 2–4 screenshots).
- CoinGecko API data must be core. Never commit API keys.
  Attribution "Data by CoinGecko API" wherever data is shown.
- Solana integration must be meaningful: here, the Solana-ecosystem
  universe itself plus the onchain mint verification via Solana RPC.
- Deadline: 15 Dec 2026 23:59 UTC = **16 Dec 06:59 WIB**. Results 22 Dec.
- Prizes (Analytics track): 1st $3,000 / 2nd $2,000 / 3rd $1,250 USDC.

## File structure
```
index.html          app shell
styles.css          dark, amber accent, mobile-first, 1080px
app.js              bootstrap + UI wiring + render (table, SVG chart, note, onchain)
data/
  snapshot.json     dated snapshot of the full dataset (4 Dec 2026 17:18 WIB)
js/
  util.js           10-min cache, fetch w/ timeout+retry, formatting, links
  coingecko.js      Demo + Pro client, mode switch, cache, retry
  sectors.js        curated sectors + rotation computation
  snapshot.js       snapshot loader + validator
  note.js           templated weekly rotation note (EN + ID)
  solana.js         RPC client (getAccountInfo mint verification)
  i18n.js           EN/ID strings (EN default)
.env.example        empty key template — never commit a real key
README.md           setup, how to run, How CoinGecko API is used,
                    How Solana is used, screenshots
PLAN.md             (this file)
screenshots/        real screenshots from the browser verification run
tests/
  fetch-snapshot.mjs  re-fetch data/snapshot.json with the Analyst key
  browser-live.mjs    live-data end-to-end check (Playwright)
```

## Honest limits
- Keyless CoinGecko rate-limits on shared IPs: a burst of 8 calls got one
  429 during verification. **Fixed 4 Dec 2026 ~17:20 WIB with a dated
  snapshot fallback**: `data/snapshot.json` (fetched with the Analyst key,
  10/10 sectors, universe $92.71B, top gainer RWA +0.92 pp, onchain LINK
  mint verified) renders first, labelled with its date; the live fetch
  runs in the background and replaces it only on a fully clean load. A
  partial live load never replaces the snapshot. Refresh the snapshot
  with `node tests/fetch-snapshot.mjs` before it goes stale.
- 7-day-ago market caps are estimates from 7d price changes, not a
  historical snapshot; only the top 50 coins per category are counted.
- Solana public RPC 429s sometimes; the onchain check then says
  "unavailable" with the reason.
- The rotation note is templated from computed numbers, not an LLM — every
  figure is traceable to the table above it.
- No fabricated results, ever: every number shows its source + fetch time.
