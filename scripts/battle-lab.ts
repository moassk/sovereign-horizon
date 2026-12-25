/**
 * Battles between equal armies, on every terrain: who wins, attacker or defender?
 * Both sides get the same divisions, the same (empty) arsenal, no general, no research, no forts and
 * no plan. Only the readiness of each division differs a little (80 to 100%).
 * Usage: npx tsx scripts/battle-lab.ts [--n=300]
 */
import { measureEqualBattles, SCENARIOS } from '../src/sim-core/battleLab';

const n = Number(process.argv.find((a) => a.startsWith('--n='))?.split('=')[1] ?? 300);
for (const s of SCENARIOS) {
  const r = measureEqualBattles(s, n);
  console.log(`${s.id.padEnd(22)} attacker wins ${r.attackerWinPct.toFixed(1).padStart(5)}%  (${r.battles} battles, ${r.averageDays.toFixed(1)} days)`);
}
