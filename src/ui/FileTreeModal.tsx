/** The decision tree of a nation that has a file in src/data/trees, drawn from its col and row. */
import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Lock, X } from 'lucide-react';
import { NATION_TREES, type NationTree, type TreeDecision } from '../data/trees';
import { COUNTRIES, getCountryProfile } from '../data';
import { TREE_AR } from '../i18n/ar';
import { Bidi, isolateNumbers } from '../i18n/numberFormat';
import { UnitSprite } from '../map/unitSprites';
import { PENDING_KEYS } from '../sim-core/systems/treeEffects';
import type { TreeBlock } from '../sim-core/systems/treeRules';
import { ESCAPE_PRIORITY, registerKey } from './keyboard';
import { useSimStore } from './store';

const NODE_W = 208;
const NODE_H = 88;
const STEP_X = NODE_W + 28;
const STEP_Y = NODE_H + 22;
const PAD = 20;

interface Tab {
  id: string;
  label: string;
  nodes: TreeDecision[];
}

/** One tab per branch; economy and society share one. The satellite programmes keep their own. */
function tabsOf(tree: NationTree, satellites: TreeDecision[]): Tab[] {
  const tabs: Tab[] = [];
  for (const [branch, label] of Object.entries(tree.branches)) {
    if (branch === 'society') continue;
    const shared = branch === 'economy' && tree.branches.society;
    const nodes = tree.decisions.filter((d) => d.branch === branch || (shared && d.branch === 'society'));
    if (nodes.length > 0) tabs.push({ id: branch, label: shared ? `${label} و${tree.branches.society}` : label, nodes });
  }
  tabs.push({ id: 'satellites', label: TREE_AR.satellites, nodes: satellites });
  return tabs;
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
  const [tabId, setTabId] = useState('economy');
  const [picked, setPicked] = useState<string | null>(null);
  // Escape closes the confirm window before it closes the tree.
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
  if (!open || !country || !tree) return null;

  const gdp = fields.gdpBillions[playerCountry] ?? 100;
  const programmes = getCountryProfile(country.countryId).focusTree.filter((f) => f.id.startsWith('sat_'));
  const satellites: TreeDecision[] = programmes.map((f, i) => ({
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
  const tabs = tabsOf(tree, satellites);
  const tab = tabs.find((t) => t.id === tabId) ?? tabs[0];
  const all = [...tree.decisions, ...satellites];
  const nameOf = (id: string) => all.find((d) => d.id === id)?.name ?? id;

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
    switch (block.kind) {
      case 'done':
        return TREE_AR.done;
      case 'active':
        return TREE_AR.active;
      case 'rival':
        return TREE_AR.rival(nameOf(block.id));
      case 'needs':
        return TREE_AR.needs(block.ids.map(nameOf), Boolean(node.requiresAny) && !node.requires?.some((id) => !completed.has(id)));
      case 'early':
        return TREE_AR.early(block.date);
      case 'late':
        return TREE_AR.late(block.date);
      case 'condition':
        return TREE_AR.condition[block.condition] ?? TREE_AR.conditionOther;
      default:
        return active ? TREE_AR.busy : '';
    }
  };

  const cols = Math.max(...tab.nodes.map((n) => n.col));
  const rows = Math.max(...tab.nodes.map((n) => n.row));
  const width = PAD * 2 + cols * STEP_X;
  const height = PAD * 2 + rows * STEP_Y;
  // Column 1 is the rightmost one.
  const x = (n: TreeDecision) => width - PAD - n.col * STEP_X + (STEP_X - NODE_W) / 2;
  const y = (n: TreeDecision) => PAD + (n.row - 1) * STEP_Y;
  const inTab = new Map(tab.nodes.map((n) => [n.id, n]));
  const links = tab.nodes.flatMap((n) =>
    [...(n.requires ?? []).map((id) => ({ id, any: false })), ...(n.requiresAny ?? []).map((id) => ({ id, any: true }))].flatMap(
      ({ id, any }) => (inTab.has(id) ? [{ from: inTab.get(id)!, to: n, any }] : []),
    ),
  );
  const groups = [...new Set(tab.nodes.flatMap((n) => n.choiceGroup ?? []))].map((group) =>
    tab.nodes.filter((n) => n.choiceGroup === group),
  );

  const chosen = picked ? all.find((d) => d.id === picked) : undefined;
  const chosenBlock = chosen ? blockOf(chosen) : null;
  const closeDialog = () => setPicked(null);

  return (
    <div className="fixed inset-0 z-45 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label={TREE_AR.title} className="relative flex h-[94vh] w-full max-w-[96vw] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel/60 px-4 py-2">
          <h2 className="font-editorial text-lg font-bold text-slate-50">
            {TREE_AR.title} — {country.nameAr}
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTabId(t.id)}
                aria-pressed={t.id === tab.id}
                className={`rounded-lg border px-3 py-1 text-xs font-bold ${
                  t.id === tab.id ? 'border-gold bg-gold/20 text-gold underline' : 'border-slate-700 text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
            <button type="button" aria-label={TREE_AR.close} onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 p-1.5 text-slate-300">
              <X size={16} />
            </button>
          </div>
        </div>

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

        <div className="flex-1 overflow-auto">
          <div dir="ltr" className="relative mx-auto" style={{ width, height }}>
            <svg width={width} height={height} className="pointer-events-none absolute inset-0">
              {groups.map((members) => {
                const left = Math.min(...members.map(x)) - 7;
                const top = Math.min(...members.map(y)) - 7;
                return (
                  <rect
                    key={members[0].id}
                    x={left}
                    y={top}
                    width={Math.max(...members.map(x)) + NODE_W + 7 - left}
                    height={Math.max(...members.map(y)) + NODE_H + 7 - top}
                    rx={14}
                    fill="none"
                    stroke="#D4A13E"
                    strokeDasharray="7 6"
                  />
                );
              })}
              {links.map(({ from, to, any }) => {
                const x1 = x(from) + NODE_W / 2;
                const y1 = y(from) + NODE_H;
                const x2 = x(to) + NODE_W / 2;
                const y2 = y(to);
                // Lines run only in the gaps between the cards, so none seems to join a card it passes.
                const gutter = x(to) + (x1 < x2 ? -14 : NODE_W + 14);
                const route =
                  to.row - from.row === 1
                    ? `V ${y1 + 11} H ${x2} V ${y2}`
                    : `V ${y1 + 11} H ${gutter} V ${y2 - 11} H ${x2} V ${y2}`;
                return (
                  <path
                    key={`${from.id}-${to.id}`}
                    d={`M ${x1} ${y1} ${route}`}
                    strokeLinejoin="round"
                    strokeDasharray={any ? '5 4' : undefined}
                    fill="none"
                    stroke={completed.has(from.id) ? '#34d399' : '#475569'}
                    strokeWidth={2}
                  />
                );
              })}
            </svg>
            {groups.map((members) => (
              <span
                key={members[0].id}
                dir="rtl"
                style={{ left: Math.min(...members.map(x)) + 6, top: Math.min(...members.map(y)) - 16 }}
                className="absolute z-10 rounded bg-surface px-1.5 text-[11px] font-bold leading-[16px] text-gold"
              >
                {TREE_AR.chooseOne}
              </span>
            ))}
            {tab.nodes.map((node) => {
              const block = blockOf(node);
              const locked = !['done', 'active', 'open'].includes(block.kind);
              return (
                <button
                  key={node.id}
                  type="button"
                  dir="rtl"
                  onClick={() => setPicked(node.id)}
                  title={isolateNumbers(
                    [node.name, `${TREE_AR.gives}: ${node.gives}`, `${TREE_AR.cost}: ${node.cost}`, reason(node, block)].filter(Boolean).join('\n'),
                  )}
                  style={{ left: x(node), top: y(node), width: NODE_W, height: NODE_H }}
                  className={`absolute flex items-center gap-2 rounded-xl border p-2 text-right transition duration-150 hover:border-slate-300 ${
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

        {chosen && chosenBlock && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70" onClick={closeDialog}>
            <div role="dialog" aria-label={chosen.name} className="w-[26rem] max-w-[90%] space-y-2 rounded-2xl border border-gold/50 bg-surface p-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-editorial text-lg font-bold text-slate-50">{chosen.name}</h3>
              <p className="text-xs text-slate-400">
                <Bidi>{TREE_AR.days(chosen.days)}</Bidi>
              </p>
              <p className="text-sm text-emerald-300">
                <strong>{TREE_AR.gives}: </strong>
                <Bidi>{chosen.gives}</Bidi>
              </p>
              <p className="text-sm text-amber-300">
                <strong>{TREE_AR.cost}: </strong>
                <Bidi>{chosen.cost}</Bidi>
              </p>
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
