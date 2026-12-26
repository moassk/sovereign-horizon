// يفحص ملفات شجرة القرارات. التشغيل: node scripts/check-trees.mjs
import { readdirSync, readFileSync, existsSync } from 'node:fs';
const DIR = 'src/data/trees';
let bad = 0;
const source = readFileSync('src/sim-core/systems/treeEffects.ts', 'utf8');
const KEYS = ['MODIFIER_KEYS', 'INSTANT_KEYS', 'PENDING_KEYS'].flatMap((name) =>
  [...source.match(new RegExp(`${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'(\w+)'/g)].map((m) => m[1]),
);
const err = (f, m) => { bad++; console.log(`✗ ${f}: ${m}`); };
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.json'))) {
  let t;
  try { t = JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')); }
  catch (e) { err(f, `الملف فيه خطأ كتابة (فاصلة أو قوس ناقص): ${e.message}`); continue; }
  const ds = t.decisions ?? [], evs = t.events ?? [];
  const ids = new Map();
  for (const x of [...ds, ...evs]) {
    if (!x.id || !x.name) err(f, `عنصر بدون id أو name: ${JSON.stringify(x).slice(0, 60)}`);
    if (ids.has(x.id)) err(f, `الاسم "${x.id}" مكرر`);
    ids.set(x.id, x);
  }
  const dec = new Map(ds.map((d) => [d.id, d])), cells = new Map();
  for (const d of ds) {
    if (!(d.days > 0)) err(f, `"${d.name}": المدة days لازم تكون أكبر من صفر`);
    if (!t.branches?.[d.branch]) err(f, `"${d.name}": القسم "${d.branch}" غير موجود`);
    if (!existsSync(`public/assets/focus/${d.icon}.webp`)) err(f, `"${d.name}": صورة "${d.icon}" غير موجودة`);
    for (const r of [...(d.requires ?? []), ...(d.requiresAny ?? [])]) if (!dec.has(r)) err(f, `"${d.name}": يحتاج قرارًا غير موجود "${r}"`);
    for (const k of ['opens', 'opensOn', 'closes']) if (d[k] && !isDate(d[k])) err(f, `"${d.name}": التاريخ ${d[k]} غلط، اكتبه مثل 2005-12-21`);
    const view = d.branch === 'society' ? 'economy' : d.branch;
    const c = `${view}:${d.col}:${d.row}`;
    if (cells.has(c)) err(f, `"${d.name}" و"${cells.get(c)}" في نفس المكان (col ${d.col}, row ${d.row})`);
    cells.set(c, d.name);
  }
  for (const e of evs) {
    if (!isDate(e.date)) err(f, `"${e.name}": التاريخ غلط`);
    if (!((e.news ?? '').split(/[.؟!](?:\s|$)/).filter((x) => x.trim()).length >= 2)) err(f, `"${e.name}": الخبر news ناقص. اكتب جملتين أو ثلاثًا عما حدث`);
    for (const m of e.changedBy ?? []) if (!dec.has(m.decision)) err(f, `"${e.name}": مربوط بقرار غير موجود "${m.decision}"`);
  }
  const CONDITIONS = [/^iraq_crisis_active$/, /^iran_deal_broken$/, /^regime:IRQ=(old|new)$/, /^(not_)?decision:\w+\.\w+$/, /^relation:\w+>=-?\d+$/, /^at_war:(YEM_houthi|IRQ_coalition)$/, /^gauge:(unity|recognition|institutions|resilience|pressure|force)(>=|<)\d+$/, /^palestine:(occupied|free|divided|united|war_ready)$/, /^event_option:\w+=\d+$/];
  for (const x of [...ds, ...evs]) {
    if (x.showIf && !x.showIf.split(' & ').every((part) => CONDITIONS.some((re) => re.test(part)))) err(f, `"${x.name}": شرط غير معروف "${x.showIf}"`);
  }
  const GAUGES = ['unity', 'recognition', 'institutions', 'resilience', 'pressure', 'force'];
  const checkKeys = (name, effects = {}) => {
    for (const k of ['gauges', 'gaugeShock']) for (const g of Object.keys(effects[k] ?? {})) if (!GAUGES.includes(g)) err(f, `"${name}": مؤشر غير معروف "${g}"`);
    for (const [k, v] of Object.entries(effects)) {
      if (!KEYS.includes(k)) err(f, `"${name}": تأثير غير معروف "${k}"`);
      if (k === 'timed') for (const t of v) checkKeys(name, t.effect);
      if (k === 'followUp') checkKeys(name, v.effects);
    }
  };
  for (const x of [...ds, ...evs]) {
    checkKeys(x.name, x.effects);
    for (const o of x.options ?? []) checkKeys(x.name, o.effects);
  }
  for (const [g, id] of Object.entries(t.defaults ?? {})) if (dec.get(id)?.choiceGroup !== g) err(f, `الاختيار التلقائي "${id}" ليس من مجموعة "${g}"`);
  const st = new Map();
  const walk = (id) => {
    if (st.get(id) === 2 || !dec.has(id)) return;
    if (st.get(id) === 1) { err(f, `حلقة: "${dec.get(id).name}" يحتاج نفسه`); return; }
    st.set(id, 1); (dec.get(id).requires ?? []).forEach(walk); st.set(id, 2);
  };
  ds.forEach((d) => walk(d.id));
  // أول يوم ممكن لكل قرار، بعد ما يلزمه: لازم يكون قبل إغلاقه وقبل نهاية 2039.
  const firstDay = (id, seen = new Set()) => {
    const d = dec.get(id);
    if (!d || seen.has(id)) return 0;
    const next = new Set([...seen, id]);
    const end = (r) => firstDay(r, next) + (dec.get(r)?.days ?? 0) * 86400000;
    const any = (d.requiresAny ?? []).map(end);
    return Math.max(Date.parse('2000-01-01'), Date.parse(d.opens ?? '2000-01-01'), Date.parse(d.opensOn ?? '2000-01-01'), ...(d.requires ?? []).map(end), any.length ? Math.min(...any) : 0);
  };
  for (const d of ds) if (firstDay(d.id) > Date.parse(d.closes ?? '2039-12-31')) err(f, `"${d.name}": ما يمكن الوصول له قبل ${d.closes ?? 'نهاية اللعبة'}`);
  const groups = new Set(ds.map((d) => d.choiceGroup).filter(Boolean));
  const max = ds.filter((d) => !d.choiceGroup).length + groups.size;
  console.log(`• ${f}: ${ds.length} قرارًا (${max} في اللعبة الواحدة)، ${evs.length} حدثًا`);
}
console.log(bad ? `\nفيه ${bad} أخطاء، صلحها قبل ما تشغل اللعبة.` : '\n✓ كل الملفات سليمة.');
process.exit(bad ? 1 : 0);
