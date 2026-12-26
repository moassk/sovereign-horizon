/** Unified draggable, zoomable decision tree canvas: all branches + satellites side by side. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, Lock, Search, X, ZoomIn, ZoomOut } from 'lucide-react';
import { choiceFrames } from './choiceFrames';
import { NATION_TREES, type NationTree, type TreeDecision } from '../data/trees';
import { COUNTRIES, getCountryProfile } from '../data';
import { getNationContentPack } from '../sim-core';

/** Unified decision count for a nation: file tree + satellite programmes (matches FileTreeModal). */
export function getNationDecisionCount(countryId: string): number {
  const profile = getCountryProfile(countryId);
  const tree = NATION_TREES[countryId];
  if (tree) {
    return tree.decisions.length + profile.focusTree.filter((f) => f.id.startsWith('sat_')).length;
  }
  const contentPack = getNationContentPack(countryId);
  if (contentPack && contentPack.decisionTree.length > 0) {
    return contentPack.decisionTree.length;
  }
  return profile.focusTree.length;
}
import { TREE_AR, U7_AR } from '../i18n/ar';
import { Bidi, isolateNumbers } from '../i18n/numberFormat';
import { UnitSprite } from '../map/unitSprites';
import { PENDING_KEYS } from '../sim-core/systems/treeEffects';
import type { TreeBlock } from '../sim-core/systems/treeRules';
import { ESCAPE_PRIORITY, registerKey } from './keyboard';
import { PalestineWhatIf } from './panels/PalestinePanel';
import { useSimStore } from './store';

const NODE_W = 208;
const NODE_H = 88;
const STEP_X = NODE_W + 26;
const STEP_Y = NODE_H + 22;
const SECTION_GAP = 72;
const PAD = 32;

interface BranchArea {
  id: string;
  label: string;
  nodes: TreeDecision[];
  offsetX: number;
  width: number;
  maxCol: number;
}

/** Places all branches (including satellites) side by side on one continuous canvas. */
function buildUnifiedAreas(tree: NationTree, satellites: TreeDecision[]): { areas: BranchArea[]; totalWidth: number; totalHeight: number } {
  const raw: Array<{ id: string; label: string; nodes: TreeDecision[] }> = [];
  for (const [branch, label] of Object.entries(tree.branches)) {
    if (branch === 'society') continue;
    const shared = branch === 'economy' && tree.branches.society;
    const nodes = tree.decisions.filter((d) => d.branch === branch || (shared && d.branch === 'society'));
    if (nodes.length > 0) {
      raw.push({ id: branch, label: shared ? `${label} و${tree.branches.society}` : label, nodes });
    }
  }
  if (satellites.length > 0) {
    raw.push({ id: 'satellites', label: TREE_AR.satellites, nodes: satellites });
  }

  let cursorX = PAD;
  let maxRow = 1;
  const areas: BranchArea[] = [];
  // RTL reading order: place first branch on the right, subsequent branches to the left (reverse layout order in LTR coords).
  const ordered = raw.slice().reverse();
  for (const sec of ordered) {
    const maxCol = Math.max(1, ...sec.nodes.map((n) => n.col));
    const secRows = Math.max(1, ...sec.nodes.map((n) => n.row));
    if (secRows > maxRow) maxRow = secRows;
    const width = maxCol * STEP_X;
    areas.push({ id: sec.id, label: sec.label, nodes: sec.nodes, offsetX: cursorX, width, maxCol });
    cursorX += width + SECTION_GAP;
  }

  return {
    areas,
    totalWidth: Math.max(600, cursorX - SECTION_GAP + PAD),
    totalHeight: PAD * 2 + 44 + maxRow * STEP_Y,
  };
}

function LinkLegend({ text, dashed }: { text: string; dashed?: boolean }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`w-5 border-t-2 border-slate-400 ${dashed ? 'border-dashed' : ''}`} /> {text}
    </span>
  );
}

export function FileTreeModal() {
  const open = useSimStore((s) => s.focusTreeOpen);
  const setOpen = useSimStore((s) => s.setFocusTreeOpen);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const detail = useSimStore((s) => s.playerDetail);
  const fields = useSimStore((s) => s.fields);
  const sendCommand = useSimStore((s) => s.sendCommand);
  useSimStore((s) => s.dataVersion);

  const [picked, setPicked] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [zoom, setZoom] = useState(0.92);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    if (!picked || !open) return undefined;
    return registerKey(
      'Escape',
      () => {
        setPicked(null);
        return true;
      },
      ESCAPE_PRIORITY.CONFIRM_DIALOG,
    );
  }, [picked, open]);

  const country = COUNTRIES[playerCountry];
  const tree = country && NATION_TREES[country.countryId];

  const satellites = useMemo<TreeDecision[]>(() => {
    if (!country) return [];
    const gdp = fields.gdpBillions[playerCountry] ?? 100;
    const programmes = getCountryProfile(country.countryId).focusTree.filter((f) => f.id.startsWith('sat_'));
    return programmes.map((f, i) => ({
      id: f.id,
      name: f.nameAr,
      branch: 'satellites',
      col: i === 0 ? 2 : i === 1 ? 1 : 3,
      row: i === 0 ? 1 : 2,
      days: f.durationDays,
      icon: 'focus_27',
      requires: f.prerequisites,
      gives: f.effectSummaryAr.join('، '),
      cost: TREE_AR.funds(Math.round(Math.max(0.1, Math.min(15, gdp * 0.003 * f.tier)) * 100) / 100, 15 + f.tier * 10),
      effects: {},
    }));
  }, [country, fields, playerCountry]);

  const layout = useMemo(
    () => (tree ? buildUnifiedAreas(tree, satellites) : null),
    [tree, satellites],
  );

  // Start scrolled to the rightmost branch (RTL start) when opened
  useEffect(() => {
    if (!open || !viewportRef.current || !layout) return;
    viewportRef.current.scrollLeft = Math.max(0, layout.totalWidth * zoom - viewportRef.current.clientWidth);
  }, [open, layout]);

  if (!open || !country || !tree || !layout) return null;

  const { areas, totalWidth, totalHeight } = layout;
  const all = [...tree.decisions, ...satellites];
  const nameOf = (id: string) => all.find((d) => d.id === id)?.name ?? id;
  const opensOnMap = detail?.treeOpensOn ?? {};

  const completed = new Set(detail?.completedFocuses ?? []);
  const active = detail?.activeFocus ?? null;
  const blockOf = (node: TreeDecision): TreeBlock => {
    if (completed.has(node.id)) return { kind: 'done' };
    if (active?.focusId === node.id) return { kind: 'active' };
    const fromSim = detail?.treeBlocks?.[node.id];
    if (fromSim) return fromSim;
    const missing = (node.requires ?? []).filter((id) => !completed.has(id));
    return missing.length > 0 ? { kind: 'needs', ids: missing } : { kind: 'open' };
  };
  const reason = (node: TreeDecision, block: TreeBlock): string => {
    const opensDate = opensOnMap[node.id];
    const openSuffix = opensDate && block.kind !== 'early' && block.kind !== 'done' ? ` · ${U7_AR.opensOn(opensDate)}` : '';
    switch (block.kind) {
      case 'done':
        return TREE_AR.done;
      case 'active':
        return TREE_AR.active;
      case 'rival':
        return TREE_AR.rival(nameOf(block.id));
      case 'needs':
        return TREE_AR.needs(block.ids.map(nameOf), Boolean(node.requiresAny) && !node.requires?.some((id) => !completed.has(id))) + openSuffix;
      case 'early':
        return TREE_AR.early(block.date);
      case 'late':
        return TREE_AR.late(block.date);
      case 'condition':
        return (detail?.palestine?.conditionsAr[node.id] ?? TREE_AR.condition[block.condition] ?? TREE_AR.conditionOther) + openSuffix;
      default:
        return active ? TREE_AR.busy : opensDate ? U7_AR.opensOn(opensDate) : '';
    }
  };

  // Compute global (x, y) for every node across all areas
  const nodePos = new Map<string, { x: number; y: number; node: TreeDecision }>();
  for (const area of areas) {
    for (const n of area.nodes) {
      const nx = area.offsetX + (area.maxCol - n.col) * STEP_X + (STEP_X - NODE_W) / 2;
      const ny = PAD + 40 + (n.row - 1) * STEP_Y;
      nodePos.set(n.id, { x: nx, y: ny, node: n });
    }
  }

  const links = all.flatMap((n) => {
    const to = nodePos.get(n.id);
    if (!to) return [];
    return [
      ...(n.requires ?? []).map((id) => ({ id, any: false })),
      ...(n.requiresAny ?? []).map((id) => ({ id, any: true })),
    ].flatMap(({ id, any }) => {
      const from = nodePos.get(id);
      return from ? [{ from, to, any }] : [];
    });
  });

  const groups = [...new Set(all.flatMap((n) => n.choiceGroup ?? []))].map((group) =>
    all.filter((n) => n.choiceGroup === group && nodePos.has(n.id)),
  );

  const query = search.trim().toLowerCase();
  const matchingIds = new Set(
    query ? all.filter((n) => n.name.toLowerCase().includes(query) || n.gives.toLowerCase().includes(query)).map((n) => n.id) : [],
  );

  const jumpToX = (targetX: number) => {
    const el = viewportRef.current;
    if (!el) return;
    el.scrollTo({ left: Math.max(0, targetX * zoom - el.clientWidth * 0.25), behavior: 'smooth' });
  };

  const chosen = picked ? all.find((d) => d.id === picked) : undefined;
  const chosenBlock = chosen ? blockOf(chosen) : null;
  const closeDialog = () => setPicked(null);

  return (
    <div className="fixed inset-0 z-45 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={TREE_AR.title}
        className="relative flex h-[94vh] w-full max-w-[96vw] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
      >
        {/* Top bar: title, camera jump buttons, search, zoom, close */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel/80 px-4 py-2">
          <h2 className="font-editorial text-lg font-bold text-slate-50">
            {TREE_AR.title} — {country.nameAr}
          </h2>

          {/* Branch camera jump buttons (no tabs — one continuous canvas) */}
          <div className="flex flex-wrap items-center gap-1">
            {areas.slice().reverse().map((area) => (
              <button
                key={area.id}
                type="button"
                onClick={() => jumpToX(area.offsetX)}
                className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-bold text-slate-200 transition hover:border-gold/70 hover:text-amber-200"
              >
                {area.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative">
              <Search size={12} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  const q = val.trim().toLowerCase();
                  if (q) {
                    const hit = all.find((n) => n.name.toLowerCase().includes(q));
                    const pos = hit ? nodePos.get(hit.id) : undefined;
                    if (pos) jumpToX(pos.x);
                  }
                }}
                placeholder={U7_AR.searchPlaceholder}
                className="w-44 rounded-lg border border-border bg-surface py-1 pr-7 pl-2 text-[11px] text-slate-100 outline-none focus:border-gold"
              />
            </div>

            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.12) * 100) / 100))}
              aria-label="تصغير"
              className="rounded-lg border border-border bg-surface p-1.5 text-slate-300 hover:border-gold/60"
            >
              <ZoomOut size={14} />
            </button>
            <span className="w-10 text-center font-mono text-[11px] text-slate-300">
              <Bidi>{Math.round(zoom * 100)}%</Bidi>
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.35, Math.round((z + 0.12) * 100) / 100))}
              aria-label="تكبير"
              className="rounded-lg border border-border bg-surface p-1.5 text-slate-300 hover:border-gold/60"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              aria-label={TREE_AR.close}
              onClick={() => setOpen(false)}
              className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-rose-500/60"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Legend bar */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-1.5 text-[11px] text-slate-300">
          <span className="font-bold text-slate-100">{TREE_AR.clickHint}</span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-4 rounded-sm border border-amber-400/70 bg-slate-900" /> {TREE_AR.open}
          </span>
          <span className="flex items-center gap-1">
            <Clock size={12} className="text-sky-300" /> {TREE_AR.active}
          </span>
          <span className="flex items-center gap-1">
            <CheckCircle2 size={12} className="text-emerald-400" /> {TREE_AR.done}
          </span>
          <span className="flex items-center gap-1">
            <Lock size={12} className="text-slate-400" /> {TREE_AR.locked}
          </span>
          {groups.length > 0 && (
            <span className="flex items-center gap-1">
              <span className="h-3 w-4 rounded-sm border border-dashed border-gold" /> {TREE_AR.legendGroup}
            </span>
          )}
          {links.length > 0 && <LinkLegend text={TREE_AR.legendAll} />}
          {links.some((l) => l.any) && <LinkLegend dashed text={TREE_AR.legendAny} />}
        </div>

        {/* Single Draggable & Zoomable Canvas (pan only — never select text or images) */}
        <div
          ref={viewportRef}
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > 0) {
              e.preventDefault();
              setZoom((z) => Math.max(0.5, Math.min(1.35, Math.round((z + (e.deltaY < 0 ? 0.08 : -0.08)) * 100) / 100)));
            }
          }}
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            const el = viewportRef.current;
            if (!el) return;
            e.preventDefault();
            suppressClickRef.current = false;
            dragRef.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
          }}
          onMouseMove={(e) => {
            const d = dragRef.current;
            const el = viewportRef.current;
            if (!d || !el) return;
            e.preventDefault();
            const dx = e.clientX - d.x;
            const dy = e.clientY - d.y;
            if (!d.moved && Math.hypot(dx, dy) > 5) {
              d.moved = true;
              suppressClickRef.current = true;
            }
            if (d.moved) {
              el.scrollLeft = d.left - dx;
              el.scrollTop = d.top - dy;
            }
          }}
          onMouseUp={() => { dragRef.current = null; }}
          onMouseLeave={() => { dragRef.current = null; }}
          onDragStart={(e) => e.preventDefault()}
          dir="ltr"
          style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
          className="flex-1 cursor-grab select-none overflow-auto active:cursor-grabbing"
        >
          <div
            dir="ltr"
            style={{ width: totalWidth * zoom, height: totalHeight * zoom }}
            className="relative"
          >
            <div
              style={{ width: totalWidth, height: totalHeight, transform: `scale(${zoom})`, transformOrigin: 'top left' }}
              className="relative"
            >
              {/* Branch area headings */}
              {areas.map((area) => (
                <div
                  key={area.id}
                  dir="rtl"
                  style={{ left: area.offsetX, top: PAD - 6, width: area.width }}
                  className="absolute rounded-lg border border-gold/35 bg-panel/80 px-3 py-1 text-center font-editorial text-sm font-bold text-amber-200"
                >
                  {area.label}
                </div>
              ))}

              <svg width={totalWidth} height={totalHeight} className="pointer-events-none absolute inset-0">
                {groups.map((members) => {
                  const cards = members.map((m) => ({ id: m.id, ...nodePos.get(m.id)! }));
                  const { frames, bridges } = choiceFrames(cards, [...nodePos].map(([id, p]) => ({ id, ...p })), NODE_W, NODE_H);
                  return (
                    <g key={members[0].id} data-choice="" fill="none" stroke="#D4A13E" strokeDasharray="7 6">
                      {frames.map((f) => (
                        <rect key={f.x} {...f} rx={14} />
                      ))}
                      {bridges.map((b) => (
                        <g key={b.x1}>
                          <path d={`M ${b.x1 - 14} ${b.y} H ${b.x2 + 14}`} />
                          <text
                            x={(b.x1 + b.x2) / 2 + 44}
                            y={b.y + 4}
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="800"
                            fill="#fde68a"
                            stroke="#161B22"
                            strokeWidth="8"
                            strokeDasharray="none"
                            paintOrder="stroke"
                          >
                            {TREE_AR.or}
                          </text>
                        </g>
                      ))}
                    </g>
                  );
                })}
                {links.map(({ from, to, any }) => {
                  const x1 = from.x + NODE_W / 2;
                  const y1 = from.y + NODE_H;
                  const x2 = to.x + NODE_W / 2;
                  const y2 = to.y;
                  const gutter = to.x + (x1 < x2 ? -14 : NODE_W + 14);
                  const route =
                    to.node.row - from.node.row === 1
                      ? `V ${y1 + 11} H ${x2} V ${y2}`
                      : `V ${y1 + 11} H ${gutter} V ${y2 - 11} H ${x2} V ${y2}`;
                  return (
                    <path
                      key={`${from.node.id}-${to.node.id}`}
                      d={`M ${x1} ${y1} ${route}`}
                      strokeLinejoin="round"
                      strokeDasharray={any ? '5 4' : undefined}
                      fill="none"
                      stroke={completed.has(from.node.id) ? '#34d399' : '#475569'}
                      strokeWidth={2}
                    />
                  );
                })}
              </svg>

              {all.map((node) => {
                const pos = nodePos.get(node.id);
                if (!pos) return null;
                const block = blockOf(node);
                const locked = !['done', 'active', 'open'].includes(block.kind);
                const highlighted = query.length > 0 && matchingIds.has(node.id);
                const dimmed = query.length > 0 && !highlighted;
                return (
                  <button
                    key={node.id}
                    type="button"
                    dir="rtl"
                    onClick={() => {
                      if (suppressClickRef.current) {
                        suppressClickRef.current = false;
                        return;
                      }
                      setPicked(node.id);
                    }}
                    draggable={false}
                    title={isolateNumbers(
                      [node.name, `${TREE_AR.gives}: ${node.gives}`, `${TREE_AR.cost}: ${node.cost}`, reason(node, block)].filter(Boolean).join('\n'),
                    )}
                    style={{ left: pos.x, top: pos.y, width: NODE_W, height: NODE_H }}
                    className={`absolute flex items-center gap-2 rounded-xl border p-2 text-right transition duration-150 hover:border-slate-300 ${
                      highlighted ? 'ring-2 ring-gold' : ''
                    } ${dimmed ? 'opacity-30' : ''} ${
                      block.kind === 'done'
                        ? 'border-emerald-400/70 bg-emerald-950'
                        : block.kind === 'active'
                          ? 'border-sky-400 bg-sky-950'
                          : locked
                            ? 'border-slate-800 bg-slate-950 text-slate-400'
                            : 'border-amber-400/70 bg-slate-900'
                    }`}
                  >
                    <UnitSprite
                      src={`/assets/focus/${node.icon}.webp`}
                      alt=""
                      className="h-11 w-11 shrink-0 rounded-md border border-slate-700 object-cover"
                      fallback={<div className="h-11 w-11 shrink-0 rounded-md border border-slate-700 bg-slate-800" />}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-xs font-extrabold text-slate-100">{node.name}</span>
                      <span className="mt-0.5 block text-[11px] text-slate-400">
                        <Bidi>
                          {block.kind === 'active' && active
                            ? TREE_AR.progress(Math.floor(active.daysDone), active.durationDays)
                            : `${TREE_AR.days(node.days)} · ${block.kind === 'done' ? TREE_AR.done : locked ? TREE_AR.locked : TREE_AR.open}`}
                        </Bidi>
                      </span>
                    </span>
                    {block.kind === 'done' && <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />}
                    {block.kind === 'active' && <Clock size={14} className="shrink-0 text-sky-300" />}
                    {locked && <Lock size={14} className="shrink-0 text-slate-500" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Decision details dialog */}
        {chosen && chosenBlock && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70" onClick={closeDialog}>
            <div role="dialog" aria-label={chosen.name} className="w-[26rem] max-w-[90%] space-y-2 rounded-2xl border border-gold/50 bg-surface p-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-editorial text-lg font-bold text-slate-50">{chosen.name}</h3>
              <p className="text-xs text-slate-400">
                <Bidi>{TREE_AR.days(chosen.days)}</Bidi>
                {opensOnMap[chosen.id] && <span className="mr-2 text-amber-300">· {U7_AR.opensOn(opensOnMap[chosen.id])}</span>}
              </p>
              <p className="text-sm text-emerald-300">
                <strong>{TREE_AR.gives}: </strong>
                <Bidi>{chosen.gives}</Bidi>
              </p>
              <p className="text-sm text-amber-300">
                <strong>{TREE_AR.cost}: </strong>
                <Bidi>{chosen.cost}</Bidi>
              </p>
              <PalestineWhatIf changes={detail?.palestine?.whatIf[chosen.id]} />
              {Object.keys(chosen.effects).some((k) => PENDING_KEYS.includes(k)) && (
                <p className="text-[11px] text-sky-300">
                  {TREE_AR.soon}: {TREE_AR.soonNote}
                </p>
              )}
              {(chosenBlock.kind !== 'open' || active) && <p className="text-xs font-bold text-rose-300">{reason(chosen, chosenBlock)}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={closeDialog} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-200">
                  {TREE_AR.cancel}
                </button>
                <button
                  type="button"
                  disabled={chosenBlock.kind !== 'open' || active !== null}
                  onClick={() => {
                    sendCommand({ type: 'startFocus', country: playerCountry, focusId: chosen.id }, TREE_AR.started(chosen.name));
                    closeDialog();
                  }}
                  className="rounded-lg bg-gold px-4 py-1.5 text-xs font-extrabold text-slate-950 disabled:opacity-40"
                >
                  {TREE_AR.start}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
