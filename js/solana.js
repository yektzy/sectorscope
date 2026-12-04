// solana.js — small, honest Solana JSON-RPC client.
// One job: verify that a mint account exists on Solana mainnet
// (getAccountInfo). Public RPCs 429 often, so we try the main endpoint,
// then one fallback, and report "unavailable" instead of guessing.
import { fetchJSON, sleep } from './util.js';

const RPCS = [
  'https://api.mainnet-beta.solana.com',
  'https://solana.publicnode.com',
];

/**
 * Verify a mint account exists on Solana mainnet.
 * Returns { ok: true, exists: bool, owner, lamports, rpc } or
 * { ok: false, error } when both RPCs failed.
 */
export async function verifyMintAccount(mint) {
  for (let i = 0; i < RPCS.length; i++) {
    const rpc = RPCS[i];
    const r = await fetchJSON(rpc, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 1, method: 'getAccountInfo',
        params: [mint, { encoding: 'base64' }],
      }),
    }, { retries: 0 });
    if (r.ok && r.data && r.data.result) {
      const v = r.data.result.value;
      return {
        ok: true,
        exists: v !== null && v !== undefined,
        owner: v ? v.owner : null,
        lamports: v ? v.lamports : null,
        rpc,
      };
    }
    if (i < RPCS.length - 1) await sleep(700);
  }
  return { ok: false, error: 'Solana RPC unavailable (both endpoints failed)' };
}
