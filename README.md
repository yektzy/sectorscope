# SectorScope — Solana Sector Rotation Tracker

> CoinGecko Long Tail hackathon, **Analytics** track. A dashboard that shows
> which Solana sectors are gaining market share week on week — plus a weekly
> rotation note auto-written from the computed numbers, in English and
> Bahasa Indonesia. No server, no build step, no API key required.

Live demo: https://yektzy.github.io/sectorscope/

## Screenshots

![Sector ranking table, share-change chart and weekly rotation note — live data, 4 Dec 2026](screenshots/sectorscope-main.png)

![Indonesian UI — same data, ID language toggle](screenshots/sectorscope-id.png)

![Sector detail — top Solana coins in the RWA sector](screenshots/sectorscope-detail.png)

## Run it

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

Static files only: `index.html` + `styles.css` + `app.js` + `js/` modules.
Works in any modern browser. No install, no `npm`, no backend.

On first load the app renders instantly and completely from a **dated
snapshot** (`data/snapshot.json`, fetched 4 Dec 2026 17:18 WIB — see below),
then attempts a live CoinGecko refresh in the background; the live data
replaces the snapshot only when it loads cleanly. Data is cached for 10
minutes in your browser, so a refresh is instant.

## Dated snapshot fallback

Keyless CoinGecko calls rate-limit hard from shared IPs, so a judge
opening the demo must not see a half-empty table. The app therefore
ships with a snapshot of the exact same dataset, fetched once with a
CoinGecko Pro (Analyst) key:

- **File:** `data/snapshot.json` — universe (250 coins), stablecoins,
  all 10 sector slices (50 coins each), category 24h changes, and the
  resolved onchain check — all public market numbers, trimmed to the
  fields the app reads. **No API key in the file, ever.**
- **Fetched:** 4 Dec 2026 17:18 WIB (10:18 UTC). The date is labelled in
  the UI next to the universe stats, under the weekly note, and in the
  Method panel — the snapshot never pretends to be live.
- **Behaviour:** the snapshot renders first (10/10 sectors). A live
  fetch then runs in the background (staggered 2s, cached 10 min); on a
  fully clean load it replaces the snapshot and the label switches to the
  live fetch time. On a failed or partial live load the snapshot stays
  and the app says so honestly. The weekly note is generated from
  whichever dataset is displayed and says which one it used.
- **Refreshing the snapshot:** re-run `node tests/fetch-snapshot.mjs`
  (uses the stored Analyst key via the CoinGecko connector helper; the
  key is never printed or written to any file) and re-upload
  `data/snapshot.json`. 7-day-ago market caps remain estimates from 7d
  price changes, not a historical snapshot.

## What it shows

- **Sector ranking table** — 10 curated Solana sectors (AI, DePIN, RWA,
  DeFi, Gaming, Payments, Solana Meme, Meme, DEX, Launchpad): Solana-slice
  market cap, share of the Solana universe, share change over 7 days in
  percentage points, mcap-weighted 7d change, category 24h change, top coin.
  Sortable by any column; click a row for the sector's top Solana coins.
- **Share-change chart** — hand-rolled SVG horizontal bars (green = gaining
  share, red = losing share).
- **Weekly rotation note** — templated paragraphs written from the computed
  numbers: biggest share gainer and loser (with pp figures), which sectors
  are rotating in/out, concentration (top sector's share), and the method
  caveat. Every figure comes from the table above it. EN + ID toggle.
- **Onchain check** — the week's top-gaining sector's top coin, resolved to
  its Solana mint via CoinGecko and verified to exist on Solana mainnet
  with JSON-RPC `getAccountInfo`.

## How CoinGecko API is used

CoinGecko data is the core of everything shown. The method, in short:

1. **Universe** — `GET /coins/markets?category=solana-ecosystem&per_page=250&price_change_percentage=7d`
   gives the top 250 Solana-ecosystem coins with market cap + 7d change.
   Stablecoins (coins in the `stablecoins` category) are excluded, because
   their huge, flat market caps would drown the rotation signal.
2. **Sector slice** — `GET /coins/markets?category=<sector>&per_page=50&price_change_percentage=7d`
   for each curated sector, intersected with the universe coin IDs.
3. **Rotation math** — per sector: slice mcap now; estimated mcap 7 days
   ago = Σ `mcap / (1 + 7d_change/100)`; share of the universe now and 7d
   ago; share change in percentage points; mcap-weighted 7d change.
4. **Context** — `GET /coins/categories` supplies each category's 24h
   market-cap change (whole category, all chains — labelled as such).
5. **Onchain resolution** — `GET /coins/{id}` supplies `platforms.solana`
   (the mint address) for the top coin of the top-gaining sector.

| Call | What it powers |
|---|---|
| `GET /coins/markets?category=solana-ecosystem&per_page=250&price_change_percentage=7d` | Solana universe (mcap + 7d change per coin) |
| `GET /coins/markets?category=stablecoins&per_page=250` | Stablecoin exclusion set |
| `GET /coins/markets?category=<sector>&per_page=50&price_change_percentage=7d` | Each sector's Solana slice (×10 sectors) |
| `GET /coins/categories` | Category 24h change |
| `GET /coins/{id}` | Solana mint address for the onchain check |

Verified live 4 Dec 2026 (from the build machine): universe 250 coins,
$357.49B total incl. stablecoins (curl run); excl. stablecoins $92.80B in
the live browser run (live stablecoins-category exclusion set, 32 coins).
Sectors with Solana coins in their top 50 — AI 6, DeFi 18, DePIN 11, RWA 19,
Gaming 12, Payments 5, Solana Meme 21, Meme 22, DEX 9, Launchpad 9. Two data quirks the code handles: `/coins/categories`
reports a **null** market cap for `solana-ecosystem`, so the universe call
is the Solana total instead; and a coin can sit in several sectors (RENDER
is AI and DePIN, LINK is RWA and DeFi), so sector shares do **not** sum to
100% — the app says so in the Method panel.

**Two modes, auto-detected:**

- **Mode A — keyless (default).** CoinGecko Demo API (`api.coingecko.com`)
  with no key. The app is fully usable out of the box.
- **Mode B — Pro key.** Paste a CoinGecko Pro API key in the settings panel
  (stored in `localStorage` only, sent only to `pro-api.coingecko.com`).
  Higher rate limits. No key is ever committed — see `.env.example`
  (empty by design).

Every data panel carries the attribution **"Data by CoinGecko API"**.
All requests are cached for 10 minutes in `localStorage`, staggered 2
seconds apart, and retried at most once, so the app never hammers the API.

## How Solana is used

- **The Solana universe itself:** every figure is a slice of the
  `solana-ecosystem` category — the whole tracker is Solana-scoped.
- **Onchain verification (the meaningful integration):** Solana public
  JSON-RPC (`api.mainnet-beta.solana.com`, fallback `solana.publicnode.com`)
  runs `getAccountInfo` on the mint of the week's top-gaining sector's top
  coin and reports "verified on Solana mainnet" (with owner + Solscan link)
  or "unavailable" with the reason. No holder data is promised — a mint
  account check is what a static app can honestly verify.
- **No wallet, no transactions** — this is a read-only analytics dashboard.

## Project structure

```
index.html          app shell
styles.css          dark, amber accent, mobile-first, 1080px
app.js              bootstrap + UI wiring + render (table, SVG chart, note, onchain)
data/
  snapshot.json     dated snapshot of the full dataset (fetched 4 Dec 2026 17:18 WIB)
js/
  util.js           10-min cache, fetch w/ timeout+retry, formatting, links
  coingecko.js      Demo + Pro client, mode switch, cache, retry
  sectors.js        curated sectors + rotation computation
  snapshot.js       snapshot loader + validator
  note.js           templated weekly rotation note (EN + ID)
  solana.js         RPC client (getAccountInfo mint verification)
  i18n.js           EN/ID strings (EN default)
.env.example        empty key template — never commit a real key
PLAN.md             concept, data method, endpoint verification log
tests/
  fetch-snapshot.mjs  re-fetch data/snapshot.json with the Analyst key
  browser-live.mjs    live-data end-to-end check (Playwright)
```

## Known limits (honest)

- Keyless CoinGecko rate-limits aggressively on shared IPs. In a live
  browser run on the build VM (shared egress IP), the first load fetched
  only 1 of 10 sectors; all 10 loaded after two retries ~70 s apart.
  This is why the app now ships the dated snapshot (`data/snapshot.json`,
  4 Dec 2026 17:18 WIB): the first load is always complete 10/10, and
  the live refresh replaces it only when the API answers cleanly. On a
  normal connection the live data should take over within ~30 seconds.
- 7-day-ago market caps are estimates from 7d price changes, not a
  historical snapshot; only the top 50 coins per category are counted.
- Solana public RPC 429s sometimes; the onchain check then says
  "unavailable" with the reason.
- The rotation note is templated from computed numbers, not an LLM — every
  figure is traceable to the table above it.
- Not financial advice.
