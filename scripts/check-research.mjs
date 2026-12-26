// يفحص ملفات جدول الأبحاث. التشغيل: node scripts/check-research.mjs
import { readFileSync } from 'node:fs';
const DIR = 'src/data/research';
/** The approved table, the generations of 1985 to 2025 (5 each) the two items of the fixed air defense and the two of renewable power. */
const EXPECTED = { artillery: 12 + 15 + 2, tanks: 5 + 10, air: 13, helicopters: 6, navy: 5, industry: 8 + 10 + 2 };
/** Items of one nation only (Palestine, E14). */
const OWN = { industry: 8 };
let bad = 0;
const err = (f, m) => { bad++; console.log(`✗ ${f}: ${m}`); };
const KEYS = new Set([...readFileSync(`${DIR}/index.ts`, 'utf8').match(/RESEARCH_EFFECT_KEYS = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]));
const read = (f) => {
  try { return JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')); }
  catch (e) { err(f, `الملف فيه خطأ كتابة (فاصلة أو قوس ناقص): ${e.message}`); return null; }
};
const years = new Map();
let total = 0;
for (const [name, expected] of Object.entries(EXPECTED)) {
  const f = `${name}.json`;
  const lines = read(f);
  if (!lines) continue;
  let count = 0;
  let own = 0;
  for (const line of lines) {
    if (!line.lineAr) err(f, 'خط بلا اسم lineAr');
    let previous = 1985;
    if (line.generations && line.items.map((i) => i.year).join() !== '1985,1995,2005,2015,2025') err(f, `${line.lineAr}: الأجيال لازم تكون 1985 و1995 و2005 و2015 و2025`);
    for (const i of line.items) {
      if (line.nation) own++;
      else count++;
      if (!i.id || !i.nameAr || !i.effectAr) err(f, `عنصر ناقص (id أو nameAr أو effectAr): ${JSON.stringify(i).slice(0, 60)}`);
      if (years.has(i.id)) err(f, `الاسم "${i.id}" مكرر`);
      years.set(i.id, i.year);
      if (!(i.days > 0)) err(f, `"${i.nameAr}": المدة days لازم تكون أكبر من صفر`);
      if (!(i.year >= 1985 && i.year <= 2040)) err(f, `"${i.nameAr}": السنة ${i.year} خارج اللعبة`);
      if (i.year < previous) err(f, `"${i.nameAr}": سنته قبل سنة البحث الذي قبله`);
      previous = i.year;
      const effects = Object.entries(i.effects ?? {});
      if (effects.length === 0 && !i.unlocks && !(line.generations && i.year === 1985)) err(f, `"${i.nameAr}": بلا تأثير`);
      for (const [k, v] of effects) {
        if (!KEYS.has(k)) err(f, `"${i.nameAr}": تأثير غير معروف "${k}"`);
        if (typeof v !== 'number') err(f, `"${i.nameAr}": قيمة "${k}" ليست رقمًا`);
      }
    }
  }
  if (count !== expected) err(f, `عدد الأبحاث ${count}، والجدول المعتمد ${expected}`);
  if (own !== (OWN[name] ?? 0)) err(f, `أبحاث الدول الخاصة ${own}، والمعتمد ${OWN[name] ?? 0}`);
  total += count + own;
}
const start = read('start.json');
for (const list of [start?.upTo1995, start?.allMilitary2000]) if (!Array.isArray(list)) err('start.json', 'قائمة upTo1995 أو allMilitary2000 ناقصة');
for (const [nation, ids] of Object.entries(start?.nations ?? {})) {
  for (const id of ids) if (!years.has(id)) err('start.json', `${nation}: بحث غير موجود "${id}"`);
}
console.log(bad ? `${bad} أخطاء` : `✓ ${total} بحثًا سليمة`);
process.exit(bad ? 1 : 0);
