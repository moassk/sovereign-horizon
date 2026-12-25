import { useEffect, useMemo, useRef, useState } from 'react';
import { NATION_TREES } from '../data/trees';
import { FileTreeModal } from './FileTreeModal';
import {
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Landmark,
  Lock,
  Maximize2,
  Play,
  Satellite,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { COUNTRIES, getCountryProfile, type FocusNode } from '../data';
import { UI_AR, moneyAr, ppAr, daysAr } from '../i18n/ar';
import {
  ALL_SATELLITE_IDS,
  getNationContentPack,
  SATELLITE_LABELS_AR,
  type DecisionNode,
  type TraitModifiers,
} from '../sim-core';
import { UnitSprite } from '../map/unitSprites';
import { useSimStore } from './store';
import { bindWheelZoom } from './wheelZoom';
import { Bidi } from '../i18n/numberFormat';

type TreeBranchId = 'historical' | 'industrial' | 'military';

interface UnifiedTreeNode {
  id: string;
  branch: TreeBranchId;
  era: number;
  nameAr: string;
  descriptionAr: string;
  durationDays: number;
  costTreasuryB: number;
  costPoliticalPower: number;
  prerequisites: string[];
  mutuallyExclusive?: string[];
  effectsAr: Array<{ label: string; positive: boolean }>;
  tradeOffAr?: string;
  unlockSatellite?: 'sigint' | 'comms' | 'early_warning';
}

interface PositionedNode {
  node: UnifiedTreeNode;
  x: number;
  y: number;
}

const BRANCH_ORDER: TreeBranchId[] = ['historical', 'industrial', 'military'];

const BRANCH_META: Record<
  TreeBranchId,
  { titleAr: string; headerBg: string; headerText: string; lineActive: string; badge: string }
> = {
  historical: {
    titleAr: 'المسار التاريخي',
    headerBg: 'border-emerald-500/40 bg-emerald-950/50',
    headerText: 'text-emerald-300',
    lineActive: '#34d399',
    badge: 'bg-emerald-500/15 text-emerald-300',
  },
  industrial: {
    titleAr: 'المسار الصناعي',
    headerBg: 'border-amber-500/40 bg-amber-950/50',
    headerText: 'text-amber-300',
    lineActive: '#fbbf24',
    badge: 'bg-amber-500/15 text-amber-300',
  },
  military: {
    titleAr: 'المسار العسكري والسياسي',
    headerBg: 'border-sky-500/40 bg-sky-950/50',
    headerText: 'text-sky-300',
    lineActive: '#38bdf8',
    badge: 'bg-sky-500/15 text-sky-300',
  },
};

const MODIFIER_LABELS_AR: Record<keyof TraitModifiers, { label: string; invertGood?: boolean }> = {
  taxRevenue: { label: 'إيرادات الضرائب' },
  investmentRate: { label: 'معدل الاستثمار' },
  stability: { label: 'الاستقرار الداخلي' },
  researchSpeed: { label: 'سرعة الأبحاث' },
  diplomaticInfluence: { label: 'النفوذ الدبلوماسي' },
  oilProduction: { label: 'إنتاج الطاقة' },
  defenseBudgetCost: { label: 'كلفة الدفاع', invertGood: true },
  militaryTraining: { label: 'التدريب العسكري' },
  groundCombat: { label: 'القتال البري' },
  airSuperiority: { label: 'التفوق الجوي' },
  navalPower: { label: 'القوة البحرية' },
  industrialCapacity: { label: 'القدرة الصناعية' },
  unrestRate: { label: 'الاضطرابات الداخلية', invertGood: true },
  techLocalization: { label: 'توطين التقنية الدفاعية' },
  defenseProcurementCost: { label: 'كلفة التسلّح', invertGood: true },
  nationalCohesion: { label: 'التماسك الوطني' },
  intelligenceEfficiency: { label: 'كفاءة الاستخبارات' },
  oilRevenueMultiplier: { label: 'عوائد الطاقة' },
  strategicDeterrence: { label: 'الردع الاستراتيجي' },
  politicalPowerChange: { label: 'النقاط السياسية' },
  bureaucraticEfficiency: { label: 'الكفاءة الإدارية' },
  internalSecurity: { label: 'الأمن الداخلي' },
  internationalStanding: { label: 'المكانة الدولية' },
  internationalOpinionChange: { label: 'السمعة الدولية' },
  airDefense: { label: 'الدفاع الجوي' },
  commandEfficiency: { label: 'كفاءة القيادة' },
};

function formatDecisionEffects(effects: TraitModifiers): Array<{ label: string; positive: boolean }> {
  const out: Array<{ label: string; positive: boolean }> = [];
  for (const [k, raw] of Object.entries(effects) as Array<[keyof TraitModifiers, number | undefined]>) {
    if (raw === undefined || raw === 0) continue;
    const meta = MODIFIER_LABELS_AR[k];
    if (!meta) continue;
    const pct = Math.round(raw * 100);
    const sign = pct > 0 ? '+' : '';
    const positive = meta.invertGood ? raw < 0 : raw > 0;
    out.push({ label: `${meta.label} ${sign}${pct}%`, positive });
  }
  return out;
}

function buildUnifiedNodes(countryId: string, gdpBillions: number): UnifiedTreeNode[] {
  const pack = getNationContentPack(countryId);
  if (pack && pack.decisionTree.length > 0) {
    return pack.decisionTree.map((dn: DecisionNode) => ({
      id: dn.id,
      branch: dn.path,
      era: dn.era,
      nameAr: dn.name,
      descriptionAr: dn.description,
      durationDays: dn.costDays,
      costTreasuryB: Math.round((dn.costMoney / 1000) * 100) / 100,
      costPoliticalPower: dn.costPoliticalPower,
      prerequisites: dn.prerequisites,
      effectsAr: dn.unlockSatellite
        ? [{ label: SATELLITE_LABELS_AR[dn.unlockSatellite], positive: true }]
        : formatDecisionEffects(dn.effects),
      tradeOffAr: dn.tradeOff,
      unlockSatellite: dn.unlockSatellite,
    }));
  }

  const profile = getCountryProfile(countryId);
  return profile.focusTree.map((fn: FocusNode) => ({
    id: fn.id,
    branch: fn.branch === 'deterrence' ? 'military' : fn.branch,
    era: fn.tier,
    nameAr: fn.nameAr,
    descriptionAr: fn.descriptionAr,
    durationDays: fn.durationDays,
    costTreasuryB: Math.round(Math.max(0.1, Math.min(15, gdpBillions * 0.003 * fn.tier)) * 100) / 100,
    costPoliticalPower: 15 + fn.tier * 10,
    prerequisites: fn.prerequisites,
    mutuallyExclusive: fn.mutuallyExclusive,
    effectsAr: fn.effectSummaryAr.map((txt) => ({
      label: txt,
      positive: !txt.trim().startsWith('-'),
    })),
    unlockSatellite: fn.effects.unlockSatellite,
  }));
}

const NODE_W = 228;
const NODE_H = 108;
const COL_GAP = 26;
const BRANCH_GAP = 64;
const ROW_H = 158;
const HEADER_TOP = 24;
const FIRST_ROW_Y = 92;
const CANVAS_PAD_X = 48;

function getFocusEmblemSrc(node: UnifiedTreeNode): string {
  const key = `${node.id} ${node.nameAr} ${node.descriptionAr}`.toLowerCase();
  if (/nuclear|nuke|atomic|warhead|نووي|ذري|يورانيوم/.test(key)) return '/assets/focus/focus_17.webp';
  if (/anti.?air|missile.?def|iron.?dome|patriot|دفاع جوي|اعتراض|مضاد.*صاروخ|درع صاروخ/.test(key)) return '/assets/focus/focus_18.webp';
  if (/cyber|hack|electronic|ew|سيبر|إلكترون|اختراق|تشفير/.test(key)) return '/assets/focus/focus_19.webp';
  if (/special.?force|commando|paratroop|marine|mountain|قوات خاص|صاعق|مظل|إنزال|مغاوير/.test(key)) return '/assets/focus/focus_20.webp';
  if (/summit|un\b|treaty|embassy|coalition|قمة|أممي|معاهد|سفار|تحالف|مجلس/.test(key)) return '/assets/focus/focus_21.webp';
  if (/conscript|mobiliz|draft|reserve|تجنيد|تعبئ|احتياط|نفر/.test(key)) return '/assets/focus/focus_22.webp';
  if (/mercenar|pmc|contractor|مرتزق|متعاقد|شركات عسكر/.test(key)) return '/assets/focus/focus_23.webp';
  if (/heavy.?tank|mbt|brigade|mechaniz|مدرع ثقيل|لواء مدرع|دبابات/.test(key)) return '/assets/focus/focus_24.webp';
  if (/submarin|stealth|torpedo|غواص|تخفي|طوربيد/.test(key)) return '/assets/focus/focus_25.webp';
  if (/airbase|hangar|runway|squadron|قاعدة جو|مدرج|سرب|حظير/.test(key)) return '/assets/focus/focus_26.webp';
  if (node.unlockSatellite || /orbit|space|sat|فضاء|قمر اصطناعي|مدار|قمر/.test(key)) return '/assets/focus/focus_27.webp';
  if (/supply.?hub|logistics|cargo|rail.?hub|لوجست|إمداد|تموين|سكة حديد/.test(key)) return '/assets/focus/focus_28.webp';
  if (/central.?bank|sovereign.?fund|monetary|reserve.?bank|بنك مركزي|صندوق سيادي|نقدي|سيولة/.test(key)) return '/assets/focus/focus_29.webp';
  if (/patriot|morale|cohesion|unity|تماسك|وحدة وطني|معنوي|تعبئة شعب/.test(key)) return '/assets/focus/focus_30.webp';
  if (/scorch|fortif|bunker|trench|تحصين|خندق|أرض محروق|حزام أمن/.test(key)) return '/assets/focus/focus_31.webp';
  if (/canal|strait|maritime.?trade|chokepoint|قناة|مضيق|ممر بحري|ملاحة/.test(key)) return '/assets/focus/focus_32.webp';

  if (/radar|comms|signal|اتصال|رادار|إشارة/.test(key)) return '/assets/focus/focus_01.webp';
  if (/oil|gas|energy|نفط|غاز|طاقة|بترول/.test(key)) return '/assets/focus/focus_02.webp';
  if (/nav|sea|port|ship|بحر|ميناء|أسطول|سفن/.test(key)) return '/assets/focus/focus_03.webp';
  if (/air|jet|plane|جو|طيران|مقاتل/.test(key)) return '/assets/focus/focus_04.webp';
  if (/missile|deter|صاروخ|ردع/.test(key)) return '/assets/focus/focus_05.webp';
  if (/intel|spy|sigint|استخبار|أمن|مخابرات/.test(key)) return '/assets/focus/focus_06.webp';
  if (/tank|armor|army|ground|مدرع|دباب|جيش|بري|عسكر/.test(key)) return '/assets/focus/focus_07.webp';
  if (/indus|factory|steel|صناع|مصنع|إنتاج|توطين/.test(key)) return '/assets/focus/focus_08.webp';
  if (/rail|infra|road|بنية|طرق|سكة|نقل/.test(key)) return '/assets/focus/focus_09.webp';
  if (/research|tech|sci|بحث|تقن|علم|تطوير/.test(key)) return '/assets/focus/focus_10.webp';
  if (/trade|export|market|تجار|سوق|تصدير|اقتصاد/.test(key)) return '/assets/focus/focus_11.webp';
  if (/bank|tax|treasury|بنك|مال|ضريب|استثمار|تمويل/.test(key)) return '/assets/focus/focus_12.webp';
  if (/diplo|ally|دبلوم|حلف|شراك|سلم/.test(key)) return '/assets/focus/focus_13.webp';
  if (/agri|water|food|زراع|مياه|غذاء|سد/.test(key)) return '/assets/focus/focus_14.webp';
  if (/reform|law|constit|إصلاح|قانون|دستور|إدار|حكم/.test(key)) return '/assets/focus/focus_15.webp';
  if (/stab|cult|استقرار|ثقاف|وطن/.test(key)) return '/assets/focus/focus_16.webp';

  // Deterministic spread across all 32 emblems by branch + id hash
  let hash = node.era;
  for (let i = 0; i < node.id.length; i++) hash = (hash * 31 + node.id.charCodeAt(i)) >>> 0;
  const idx = (hash % 32) + 1;
  return `/assets/focus/focus_${String(idx).padStart(2, '0')}.webp`;
}

export function FocusTreeModal() {
  const player = useSimStore((s) => s.playerCountry);
  // A nation with a file in src/data/trees is drawn from it; the others keep the older tree.
  return NATION_TREES[COUNTRIES[player]?.countryId] ? <FileTreeModal /> : <ClassicTreeModal />;
}

function ClassicTreeModal() {
  const open = useSimStore((s) => s.focusTreeOpen);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const fields = useSimStore((s) => s.fields);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);

  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 24, y: 12 });
  const [dragging, setDragging] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<UnifiedTreeNode | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [canvas, setCanvas] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!canvas) return undefined;
    return bindWheelZoom(canvas, (delta) =>
      setZoom((z) => Math.round(Math.max(0.45, Math.min(1.45, z + delta)) * 100) / 100),
    );
  }, [canvas]);

  void dataVersion;
  const country = COUNTRIES[playerCountry];
  const gdp = fields.gdpBillions[playerCountry] ?? 100;
  const treasury = fields.treasury[playerCountry] ?? 0;
  const politicalPower = fields.politicalPower[playerCountry] ?? 0;

  const nodes = useMemo(
    () => (country ? buildUnifiedNodes(country.countryId, gdp) : []),
    [country, gdp],
  );

  const layout = useMemo(() => {
    const byId = new Map<string, UnifiedTreeNode>();
    for (const n of nodes) byId.set(n.id, n);

    const depthCache = new Map<string, number>();
    const getDepth = (id: string, stack = new Set<string>()): number => {
      const cached = depthCache.get(id);
      if (cached !== undefined) return cached;
      const n = byId.get(id);
      if (!n || n.prerequisites.length === 0) {
        const base = Math.max(0, (n?.era ?? 1) - 1);
        depthCache.set(id, base);
        return base;
      }
      if (stack.has(id)) return Math.max(0, n.era - 1);
      stack.add(id);
      let maxParent = -1;
      for (const pre of n.prerequisites) {
        if (byId.has(pre)) maxParent = Math.max(maxParent, getDepth(pre, stack));
      }
      stack.delete(id);
      const d = Math.max(maxParent + 1, n.era - 1);
      depthCache.set(id, d);
      return d;
    };

    const positions = new Map<string, PositionedNode>();
    const branchHeaders: Array<{ branch: TreeBranchId; x: number; width: number }> = [];
    let cursorX = CANVAS_PAD_X;
    let maxRow = 0;

    for (const branch of BRANCH_ORDER) {
      const bNodes = nodes.filter((n) => n.branch === branch);
      if (bNodes.length === 0) continue;

      const rows = new Map<number, UnifiedTreeNode[]>();
      for (const n of bNodes) {
        const d = getDepth(n.id);
        maxRow = Math.max(maxRow, d);
        const list = rows.get(d) ?? [];
        list.push(n);
        rows.set(d, list);
      }

      let maxCols = 1;
      for (const list of rows.values()) maxCols = Math.max(maxCols, list.length);
      const branchWidth = maxCols * NODE_W + (maxCols - 1) * COL_GAP;
      branchHeaders.push({ branch, x: cursorX, width: branchWidth });

      for (const [rowIdx, list] of rows.entries()) {
        const rowWidth = list.length * NODE_W + (list.length - 1) * COL_GAP;
        const rowStartX = cursorX + (branchWidth - rowWidth) / 2;
        const y = FIRST_ROW_Y + rowIdx * ROW_H;
        list.forEach((n, idx) => {
          positions.set(n.id, { node: n, x: rowStartX + idx * (NODE_W + COL_GAP), y });
        });
      }

      cursorX += branchWidth + BRANCH_GAP;
    }

    const edges: Array<{ from: PositionedNode; to: PositionedNode; key: string }> = [];
    for (const pos of positions.values()) {
      for (const preId of pos.node.prerequisites) {
        const parent = positions.get(preId);
        if (parent) {
          edges.push({ from: parent, to: pos, key: `${preId}->${pos.node.id}` });
        }
      }
    }

    return {
      positions,
      branchHeaders,
      edges,
      width: Math.max(960, cursorX - BRANCH_GAP + CANVAS_PAD_X),
      height: Math.max(540, FIRST_ROW_Y + (maxRow + 1) * ROW_H + 80),
      byId,
    };
  }, [nodes]);

  if (!open || !country) return null;

  const completed = new Set(playerDetail?.completedFocuses ?? []);
  const unlockedSats = new Set(playerDetail?.satellites ?? []);
  const active = playerDetail?.activeFocus ?? null;

  const isLockedByMutual = (node: UnifiedTreeNode) =>
    Boolean(node.mutuallyExclusive?.some((ex) => completed.has(ex) || active?.focusId === ex));

  const prereqsMet = (node: UnifiedTreeNode) => node.prerequisites.every((p) => completed.has(p));

  const canAfford = (node: UnifiedTreeNode) =>
    treasury >= node.costTreasuryB && politicalPower >= node.costPoliticalPower;

  const getNodeState = (node: UnifiedTreeNode): 'completed' | 'active' | 'available' | 'locked' => {
    if (completed.has(node.id)) return 'completed';
    if (active?.focusId === node.id) return 'active';
    if (!isLockedByMutual(node) && prereqsMet(node) && active === null && canAfford(node)) {
      return 'available';
    }
    return 'locked';
  };

  const handleStart = (node: UnifiedTreeNode) => {
    if (completed.has(node.id) || active?.focusId === node.id) return;
    if (active !== null) {
      showToast('يوجد قرار استراتيجي قيد التنفيذ بالفعل');
      return;
    }
    if (!prereqsMet(node)) {
      showToast('يجب إنجاز المتطلبات السابقة في الشجرة أولاً');
      return;
    }
    if (treasury < node.costTreasuryB) {
      showToast(`الخزينة غير كافية (المطلوب ${moneyAr(node.costTreasuryB, 2)})`);
      return;
    }
    if (politicalPower < node.costPoliticalPower) {
      showToast(`النقاط السياسية غير كافية (المطلوب ${ppAr(node.costPoliticalPower)})`);
      return;
    }
    sendCommand(
      { type: 'startFocus', country: playerCountry, focusId: node.id },
      `بدأ تنفيذ القرار: «${node.nameAr}» (${daysAr(node.durationDays)})`,
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setDragging(true);
    dragOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    setPan({ x: dragOriginRef.current.panX + dx, y: dragOriginRef.current.panY + dy });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragOriginRef.current = null;
  };

  return (
    <div className="fixed inset-0 z-45 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm">
      <div className="relative flex h-[90vh] w-full max-w-[94vw] flex-col overflow-hidden rounded-2xl border border-border bg-surface/98 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel/60 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold/45 bg-gold/15 text-gold">
              <Landmark size={18} />
            </div>
            <div>
              <h2 className="font-editorial text-lg font-bold text-slate-50">
                {UI_AR.focusTree} — {country.nameAr}
              </h2>
              <p className="text-xs text-slate-400">
                شجرة القرارات المتفرعة (<span className="font-mono tabular-nums">{completed.size} / {nodes.length}</span> منجز) · اسحب للتحريك وعجلة الفأرة للتكبير
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Treasury & PP Badges inside Tree Header */}
            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-200">
              <Coins size={13} className="text-emerald-400" />
              <span>{moneyAr(treasury, 1)}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 px-2.5 py-1 text-xs font-bold text-violet-200">
              <Crown size={13} className="text-violet-300" />
              <span>{ppAr(Math.floor(politicalPower))}</span>
            </div>

            {/* Zoom & Reset Controls */}
            <div className="flex items-center overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.45, Math.round((z + 0.12) * 100) / 100))}
                title="تكبير"
                className="px-2 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <ZoomIn size={14} />
              </button>
              <span className="border-x border-slate-800 px-2 text-[11px] font-bold text-slate-300"><Bidi>
                {Math.round(zoom * 100)}%
              </Bidi></span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.12) * 100) / 100))}
                title="تصغير"
                className="px-2 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <ZoomOut size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(0.92);
                  setPan({ x: 24, y: 12 });
                }}
                title="إعادة التمركز"
                className="border-r border-slate-800 px-2 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <Maximize2 size={13} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFocusTreeOpen(false)}
              aria-label={UI_AR.close}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:border-sky-400/50 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Legend + Orbital Satellites Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950/60 px-5 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              مكتمل
            </span>
            <span className="flex items-center gap-1.5 text-sky-300">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              قيد التنفيذ
            </span>
            <span className="flex items-center gap-1.5 text-amber-300">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              متاح
            </span>
            <span className="flex items-center gap-1.5 text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-600" />
              مغلق
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Satellite size={13} className="text-cyan-300" />
            <span className="font-bold text-cyan-200">الأقمار ({unlockedSats.size}/3):</span>
            {ALL_SATELLITE_IDS.map((sat) => {
              const ready = unlockedSats.has(sat);
              return (
                <span
                  key={sat}
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                    ready
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 bg-slate-900/70 text-slate-400'
                  }`}
                >
                  {ready ? '✓ ' : '○ '}
                  {SATELLITE_LABELS_AR[sat]}
                </span>
              );
            })}
          </div>
        </div>

        {/* Interactive Pan & Zoom Tree Canvas */}
        <div
          dir="ltr"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          ref={setCanvas}
          className={`relative flex-1 overflow-hidden bg-[radial-gradient(circle_at_center,rgba(30,41,59,0.35)_1px,transparent_1px)] [background-size:24px_24px] select-none ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div
            style={{
              width: layout.width,
              height: layout.height,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="relative"
          >
            {/* Branch Column Headers */}
            {layout.branchHeaders.map(({ branch, x, width }) => {
              const meta = BRANCH_META[branch];
              return (
                <div
                  key={branch}
                  dir="rtl"
                  style={{ left: x, top: HEADER_TOP, width }}
                  className={`absolute rounded-xl border px-4 py-2 text-center text-sm font-extrabold shadow-lg ${meta.headerBg} ${meta.headerText}`}
                >
                  {meta.titleAr}
                </div>
              );
            })}

            {/* SVG Connecting Lines between Prerequisite & Child Nodes */}
            <svg
              width={layout.width}
              height={layout.height}
              className="pointer-events-none absolute inset-0"
            >
              {layout.edges.map(({ from, to, key }) => {
                const x1 = from.x + NODE_W / 2;
                const y1 = from.y + NODE_H;
                const x2 = to.x + NODE_W / 2;
                const y2 = to.y;
                const midY = (y1 + y2) / 2;

                const parentDone = completed.has(from.node.id);
                const childDone = completed.has(to.node.id);
                const childActive = active?.focusId === to.node.id;
                const childState = getNodeState(to.node);

                const stroke =
                  parentDone && childDone
                    ? '#34d399'
                    : childActive
                      ? '#38bdf8'
                      : parentDone && childState === 'available'
                        ? BRANCH_META[to.node.branch].lineActive
                        : '#334155';
                const strokeWidth = parentDone && (childDone || childActive || childState === 'available') ? 2.5 : 1.75;
                const dashed = !parentDone ? '6 5' : undefined;

                return (
                  <g key={key}>
                    <path
                      d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dashed}
                      opacity={parentDone ? 0.95 : 0.6}
                    />
                    <circle cx={x2} cy={y2} r={3.5} fill={stroke} />
                  </g>
                );
              })}
            </svg>

            {/* Positioned Decision / Focus Nodes */}
            {Array.from(layout.positions.values()).map(({ node, x, y }) => {
              const state = getNodeState(node);
              const isDone = state === 'completed';
              const isActive = state === 'active';
              const isAvailable = state === 'available';
              const pct = isActive && active ? Math.min(100, Math.round((active.daysDone / active.durationDays) * 100)) : 0;
              const treasuryOk = treasury >= node.costTreasuryB;
              const ppOk = politicalPower >= node.costPoliticalPower;

              return (
                <div
                  key={node.id}
                  dir="rtl"
                  style={{ left: x, top: y, width: NODE_W, height: NODE_H }}
                  onMouseEnter={() => setHoveredNode(node)}
                  onMouseLeave={() => setHoveredNode((cur) => (cur?.id === node.id ? null : cur))}
                  className={`absolute flex flex-col justify-between rounded-xl border p-2.5 text-right transition ${
                    isDone
                      ? 'border-emerald-400/70 bg-emerald-950/65 shadow-lg shadow-emerald-950/40'
                      : isActive
                        ? 'border-sky-400 bg-sky-950/75 shadow-lg shadow-sky-500/20 ring-1 ring-sky-400/40'
                        : isAvailable
                          ? 'border-amber-400/70 bg-slate-900/95 hover:border-amber-300 hover:bg-slate-800/95'
                          : 'border-slate-800 bg-slate-950/80 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex min-w-0 items-start gap-2">
                      <UnitSprite
                        src={getFocusEmblemSrc(node)}
                        alt={node.nameAr}
                        className="h-7 w-7 shrink-0 rounded-md border border-slate-700/80 bg-slate-900 object-cover"
                        fallback={
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-700/80 bg-slate-900 text-sky-300">
                            <Landmark size={13} />
                          </div>
                        }
                      />
                      <div className="line-clamp-2 text-[11px] leading-snug font-extrabold text-slate-100">
                        {node.unlockSatellite && (
                          <Satellite size={11} className="ml-1 inline text-cyan-300" />
                        )}
                        {node.nameAr}
                      </div>
                    </div>
                    {isDone ? (
                      <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                    ) : isActive ? (
                      <span className="shrink-0 rounded bg-sky-500/30 px-1.5 py-0.5 text-[11px] font-extrabold text-sky-200"><Bidi>
                        {pct}%
                      </Bidi></span>
                    ) : isAvailable ? (
                      <button
                        type="button"
                        onClick={() => handleStart(node)}
                        title="بدء التنفيذ"
                        className="flex shrink-0 items-center gap-0.5 rounded-md bg-amber-500/25 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-200 transition hover:bg-amber-500/40"
                      >
                        <Play size={10} />
                        بدء
                      </button>
                    ) : (
                      <Lock size={13} className="shrink-0 text-slate-500" />
                    )}
                  </div>

                  {isActive && active ? (
                    <div className="mt-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="mt-0.5 flex justify-between text-[11px] font-bold text-sky-300">
                        <span>قيد التنفيذ</span>
                        <span>
                          {Math.floor(active.daysDone)} / {active.durationDays} يوم
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-1 border-t border-slate-800/80 pt-1.5 text-[11px] font-bold">
                      <span className={treasuryOk || isDone ? 'text-emerald-300' : 'text-rose-400'}>
                        {moneyAr(node.costTreasuryB, 1)}
                      </span>
                      <span className={ppOk || isDone ? 'text-violet-300' : 'text-rose-400'}>
                        {ppAr(node.costPoliticalPower)}
                      </span>
                      <span className="flex items-center gap-0.5 text-slate-400">
                        <Clock size={10} />
                        {daysAr(node.durationDays)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Fixed Bottom-Right Hover Info Card for Tree Nodes */}
        {hoveredNode && (
          <div
            dir="rtl"
            className="pointer-events-none fixed right-6 bottom-6 z-50 w-88 rounded-xl border border-sky-400/55 bg-[#0b1120]/96 p-3.5 text-right shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <UnitSprite
                  src={getFocusEmblemSrc(hoveredNode)}
                  alt={hoveredNode.nameAr}
                  className="h-9 w-9 shrink-0 rounded-lg border border-sky-400/40 bg-slate-900 object-cover"
                  fallback={
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-400/40 bg-slate-900 text-sky-300">
                      <Landmark size={16} />
                    </div>
                  }
                />
                <div>
                  <div className="text-xs font-extrabold text-slate-100">{hoveredNode.nameAr}</div>
                  <div className={`text-[11px] font-bold ${BRANCH_META[hoveredNode.branch].headerText}`}>
                    {BRANCH_META[hoveredNode.branch].titleAr} · الحقبة {hoveredNode.era}
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-slate-200">
                {getNodeState(hoveredNode) === 'completed'
                  ? 'مكتمل'
                  : getNodeState(hoveredNode) === 'active'
                    ? 'قيد التنفيذ'
                    : getNodeState(hoveredNode) === 'available'
                      ? 'متاح'
                      : 'مغلق'}
              </span>
            </div>

            <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{hoveredNode.descriptionAr}</p>

            {/* Cost Row */}
            <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 p-2 text-center text-[11px]">
              <div>
                <div className="text-slate-400">الخزينة</div>
                <strong className={treasury >= hoveredNode.costTreasuryB ? 'text-emerald-300' : 'text-rose-400'}>
                  {moneyAr(hoveredNode.costTreasuryB, 2)}
                </strong>
              </div>
              <div>
                <div className="text-slate-400">نقاط سياسية</div>
                <strong
                  className={politicalPower >= hoveredNode.costPoliticalPower ? 'text-violet-300' : 'text-rose-400'}
                >
                  {ppAr(hoveredNode.costPoliticalPower)}
                </strong>
              </div>
              <div>
                <div className="text-slate-400">المدة</div>
                <strong className="text-sky-300">{daysAr(hoveredNode.durationDays)}</strong>
              </div>
            </div>

            {/* Exact Effects */}
            {hoveredNode.effectsAr.length > 0 && (
              <div className="mt-2.5 space-y-1">
                <div className="text-[11px] font-extrabold text-slate-300">التأثيرات المباشرة</div>
                <div className="flex flex-wrap gap-1">
                  {hoveredNode.effectsAr.map((ef, idx) => (
                    <span
                      key={idx}
                      className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                        ef.positive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                      }`}
                    ><Bidi>
                      {ef.label}
                    </Bidi></span>
                  ))}
                </div>
              </div>
            )}

            {/* Trade-off */}
            {hoveredNode.tradeOffAr && (
              <div className="mt-2 rounded-lg border border-amber-500/25 bg-amber-500/8 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-200/90">
                {hoveredNode.tradeOffAr}
              </div>
            )}

            {/* Prerequisites */}
            {hoveredNode.prerequisites.length > 0 && !prereqsMet(hoveredNode) && (
              <div className="mt-2 text-[11px] font-bold text-rose-300">
                يتطلب إنجاز:{' '}
                {hoveredNode.prerequisites
                  .map((pid) => layout.byId.get(pid)?.nameAr ?? pid)
                  .join(' + ')}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
