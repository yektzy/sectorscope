// note.js — the weekly rotation note.
// Templated sentences built ONLY from computed figures. No LLM, no invented
// numbers: every figure in the note comes from computeRotation() output.
// EN + ID, same structure.
import { fmtUSD, fmtPct, fmtPp } from './util.js';
import { ROTATION_THRESHOLD_PP } from './sectors.js';

function pp(n) { return fmtPp(n, 2); }
function pct(n) { return fmtPct(n, 1); }

function buildNoteEn(universe, sectors, dataset) {
  const ok = sectors.filter((s) => s.ok);
  const paras = [];
  if (ok.length === 0) {
    return ['No sector data could be fetched this week — the note cannot be written from numbers that do not exist. Retry in a few minutes.'];
  }
  // The note must say which dataset it was written from. A snapshot note
  // is honest about its date; a live note needs no extra line (the
  // "Fetched …" line under the note already shows its time).
  if (dataset && dataset.kind === 'snapshot') {
    paras.push(`This note is written from the data snapshot of ${dataset.label} — the live CoinGecko API was rate-limited when this page loaded, so the snapshot is shown instead. Refresh to try live data again.`);
  }
  // Partial data must be labelled as partial: a note written from 6 of 10
  // sectors is not "this week" truth, it is a partial picture.
  if (ok.length < sectors.length) {
    paras.push(`Note: only ${ok.length} of ${sectors.length} sectors loaded — CoinGecko rate-limited the rest. The figures below cover only the sectors shown; refresh in a minute to complete the picture.`);
  }
  const sorted = [...ok].sort((a, b) => (b.shareChangePp ?? -Infinity) - (a.shareChangePp ?? -Infinity));
  const gainer = sorted[0];
  const loser = sorted[sorted.length - 1];
  const byShare = [...ok].sort((a, b) => (b.share ?? 0) - (a.share ?? 0));
  const top = byShare[0];

  const firstPara = gainer.shareChangePp >= 0
    ? `This week, ${gainer.label} gained the most share of Solana's non-stablecoin market cap, up ${pp(gainer.shareChangePp)} to ${gainer.share.toFixed(2)}% (${fmtUSD(gainer.mcap)}). `
    : `This week, no sector gained share of Solana's non-stablecoin market cap — ${gainer.label} lost the least, down ${pp(gainer.shareChangePp)} to ${gainer.share.toFixed(2)}% (${fmtUSD(gainer.mcap)}). `;
  paras.push(
    firstPara +
    `${loser.label} lost the most, down ${pp(loser.shareChangePp)} to ${loser.share.toFixed(2)}% (${fmtUSD(loser.mcap)}). ` +
    `The Solana universe tracked here (top 250 coins, stablecoins excluded) is worth ${fmtUSD(universe.mcap)} and moved ${pct(universe.change7d)} over the last 7 days.`,
  );

  const rotatingIn = ok.filter((s) => (s.shareChangePp ?? 0) >= ROTATION_THRESHOLD_PP)
    .sort((a, b) => b.shareChangePp - a.shareChangePp);
  const rotatingOut = ok.filter((s) => (s.shareChangePp ?? 0) <= -ROTATION_THRESHOLD_PP)
    .sort((a, b) => a.shareChangePp - b.shareChangePp);
  const inText = rotatingIn.length
    ? `Rotating in: ${rotatingIn.map((s) => `${s.label} (${pp(s.shareChangePp)})`).join(', ')}.`
    : 'No sector gained 0.05 pp or more of share this week.';
  const outText = rotatingOut.length
    ? ` Rotating out: ${rotatingOut.map((s) => `${s.label} (${pp(s.shareChangePp)})`).join(', ')}.`
    : ' No sector lost 0.05 pp or more of share this week.';
  paras.push(inText + outText);

  const mcapSorted = [...ok].sort((a, b) => b.mcap - a.mcap);
  const fastest = mcapSorted.filter((s) => s.change7d !== null)
    .sort((a, b) => b.change7d - a.change7d)[0];
  const slowest = mcapSorted.filter((s) => s.change7d !== null)
    .sort((a, b) => a.change7d - b.change7d)[0];
  if (fastest && slowest) {
    const fastText = fastest.change7d >= 0
      ? `${fastest.label} led at ${pct(fastest.change7d)}`
      : `${fastest.label} fell the least at ${pct(fastest.change7d)}`;
    paras.push(
      `On market-cap-weighted 7-day performance, ${fastText} while ${slowest.label} lagged at ${pct(slowest.change7d)}. ` +
      `Share change and price change are different things: a sector can rise in price yet lose share if the rest of Solana rises faster.`,
    );
  }

  paras.push(
    `Concentration: ${top.label} is the largest Solana sector in this tracker at ${top.share.toFixed(2)}% of the non-stablecoin universe (${fmtUSD(top.mcap)}, ${top.coinCount} coins). ` +
    `Sector shares do not sum to 100% — a coin can sit in several sectors (for example, RENDER counts in both AI and DePIN).`,
  );

  paras.push(
    `Method caveat: the 7-day-ago market caps are estimated from each coin's 7-day price change (mcap / (1 + 7d change)), not taken from a historical snapshot, and only the top 50 coins of each category are counted. Stablecoins are excluded from the universe. Figures are from the CoinGecko API — see the Method panel. Not financial advice.`,
  );
  return paras;
}

function buildNoteId(universe, sectors, dataset) {
  const ok = sectors.filter((s) => s.ok);
  const paras = [];
  if (ok.length === 0) {
    return ['Tidak ada data sektor yang berhasil diambil minggu ini — catatan tidak bisa ditulis dari angka yang tidak ada. Coba lagi beberapa menit lagi.'];
  }
  if (dataset && dataset.kind === 'snapshot') {
    paras.push(`Catatan ini ditulis dari snapshot data ${dataset.label} — API CoinGecko langsung sedang dibatasi saat halaman ini dimuat, jadi snapshot yang ditampilkan. Muat ulang untuk mencoba data langsung lagi.`);
  }
  if (ok.length < sectors.length) {
    paras.push(`Catatan: hanya ${ok.length} dari ${sectors.length} sektor yang berhasil dimuat — CoinGecko membatasi sisanya. Angka di bawah hanya mencakup sektor yang tampil; muat ulang sebentar lagi untuk melengkapinya.`);
  }
  const sorted = [...ok].sort((a, b) => (b.shareChangePp ?? -Infinity) - (a.shareChangePp ?? -Infinity));
  const gainer = sorted[0];
  const loser = sorted[sorted.length - 1];
  const byShare = [...ok].sort((a, b) => (b.share ?? 0) - (a.share ?? 0));
  const top = byShare[0];

  const firstPara = gainer.shareChangePp >= 0
    ? `Minggu ini, ${gainer.label} paling banyak merebut pangsa kapitalisasi pasar Solana non-stablecoin, naik ${pp(gainer.shareChangePp)} menjadi ${gainer.share.toFixed(2)}% (${fmtUSD(gainer.mcap)}). `
    : `Minggu ini, tidak ada sektor yang merebut pangsa kapitalisasi pasar Solana non-stablecoin — ${gainer.label} paling sedikit kehilangan, turun ${pp(gainer.shareChangePp)} menjadi ${gainer.share.toFixed(2)}% (${fmtUSD(gainer.mcap)}). `;
  paras.push(
    firstPara +
    `${loser.label} paling banyak kehilangan, turun ${pp(loser.shareChangePp)} menjadi ${loser.share.toFixed(2)}% (${fmtUSD(loser.mcap)}). ` +
    `Universe Solana yang dilacak di sini (250 koin teratas, tanpa stablecoin) bernilai ${fmtUSD(universe.mcap)} dan bergerak ${pct(universe.change7d)} dalam 7 hari terakhir.`,
  );

  const rotatingIn = ok.filter((s) => (s.shareChangePp ?? 0) >= ROTATION_THRESHOLD_PP)
    .sort((a, b) => b.shareChangePp - a.shareChangePp);
  const rotatingOut = ok.filter((s) => (s.shareChangePp ?? 0) <= -ROTATION_THRESHOLD_PP)
    .sort((a, b) => a.shareChangePp - b.shareChangePp);
  const inText = rotatingIn.length
    ? `Rotasi masuk: ${rotatingIn.map((s) => `${s.label} (${pp(s.shareChangePp)})`).join(', ')}.`
    : 'Tidak ada sektor yang naik 0,05 pp atau lebih minggu ini.';
  const outText = rotatingOut.length
    ? ` Rotasi keluar: ${rotatingOut.map((s) => `${s.label} (${pp(s.shareChangePp)})`).join(', ')}.`
    : ' Tidak ada sektor yang turun 0,05 pp atau lebih minggu ini.';
  paras.push(inText + outText);

  const mcapSorted = [...ok].sort((a, b) => b.mcap - a.mcap);
  const fastest = mcapSorted.filter((s) => s.change7d !== null)
    .sort((a, b) => b.change7d - a.change7d)[0];
  const slowest = mcapSorted.filter((s) => s.change7d !== null)
    .sort((a, b) => a.change7d - b.change7d)[0];
  if (fastest && slowest) {
    const fastText = fastest.change7d >= 0
      ? `${fastest.label} memimpin di ${pct(fastest.change7d)}`
      : `${fastest.label} paling sedikit turun di ${pct(fastest.change7d)}`;
    paras.push(
      `Dari sisi kinerja 7 hari tertimbang kapitalisasi pasar, ${fastText} sementara ${slowest.label} tertinggal di ${pct(slowest.change7d)}. ` +
      `Perubahan pangsa dan perubahan harga adalah dua hal berbeda: sebuah sektor bisa naik harganya tapi kehilangan pangsa jika Solana lainnya naik lebih cepat.`,
    );
  }

  paras.push(
    `Konsentrasi: ${top.label} adalah sektor Solana terbesar dalam tracker ini dengan ${top.share.toFixed(2)}% dari universe non-stablecoin (${fmtUSD(top.mcap)}, ${top.coinCount} koin). ` +
    `Pangsa sektor tidak berjumlah 100% — satu koin bisa berada di beberapa sektor (misalnya, RENDER masuk AI dan DePIN).`,
  );

  paras.push(
    `Catatan metode: kapitalisasi pasar 7 hari lalu diestimasi dari perubahan harga 7 hari tiap koin (mcap / (1 + perubahan 7h)), bukan dari snapshot historis, dan hanya 50 koin teratas tiap kategori yang dihitung. Stablecoin dikeluarkan dari universe. Angka berasal dari CoinGecko API — lihat panel Metode. Bukan saran finansial.`,
  );
  return paras;
}

/**
 * @param {Object} [dataset] — { kind: 'snapshot', label: '4 Dec 2026, 17:18 WIB' }
 *   or { kind: 'live' }. A snapshot note says so in its first paragraph.
 */
export function buildNote(universe, sectors, lang, dataset) {
  return lang === 'id' ? buildNoteId(universe, sectors, dataset) : buildNoteEn(universe, sectors, dataset);
}
