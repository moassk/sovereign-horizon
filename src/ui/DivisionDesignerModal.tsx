import { createPortal } from 'react-dom';
import { useState } from 'react';
import { Crown } from 'lucide-react';
import { DIVISION_DESIGNER_AR, ppAr } from '../i18n/ar';
import { ConfirmDialog } from './components/ConfirmDialog';
import { WideModal } from './components/WideModal';
import type { PendingAction } from './confirmActions';
import { DivisionDesigner } from './designer/DivisionDesigner';
import { RecruitList } from './designer/RecruitList';
import type { HoverTooltipInfo } from './designer/tooltips';
import { FieldDivisions, TrainingQueue } from './designer/TrainingLists';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

export { fmtNum, type HoverTooltipInfo } from './designer/tooltips';

/** Fixed card with the details of the hovered control. */
export function MilitaryHoverCard({ info }: { info: HoverTooltipInfo | null }) {
  if (!info) return null;
  return (
        <div
          dir="rtl"
          className="pointer-events-none fixed right-4 bottom-4 z-50 w-80 rounded-xl border border-sky-400/50 bg-[#0b1120]/96 p-3.5 text-right shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div>
              <div className="text-xs font-extrabold text-slate-100">{info.title}</div>
              <div className="text-[11px] font-bold text-sky-300"><Bidi>{info.subtitle}</Bidi></div>
            </div>
            {info.ppCost !== undefined && (
              <span className="flex shrink-0 items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-200">
                <Crown size={10} />
                {ppAr(info.ppCost)}
              </span>
            )}
          </div>

          {info.costLabel && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-300">الكلفة</span>
              <strong className="text-amber-300"><Bidi>{info.costLabel}</Bidi></strong>
            </div>
          )}

          <div className="mt-2 space-y-1">
            <div className="text-[11px] font-extrabold text-emerald-400">الميزات</div>
            {info.pros.map((item, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-300">
                <span>•</span>
                <span><Bidi>{item}</Bidi></span>
              </div>
            ))}
          </div>

          <div className="mt-2 space-y-1">
            <div className="text-[11px] font-extrabold text-rose-400">الكلفة / السلبيات</div>
            {info.cons.map((item, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-[11px] text-rose-300">
                <span>•</span>
                <span><Bidi>{item}</Bidi></span>
              </div>
            ))}
          </div>
        </div>
      
  );
}

interface PanelProps {
  countryIndex: number;
  isPlayer: boolean;
  /** The designer needs the wide window; the side panel trains from ready templates. */
  wide?: boolean;
  onEdit?: (templateId: string) => void;
  startTemplateId?: string;
}

/** Division designer or template list, training queue and divisions; used by the side panel and the window. */
export function DivisionDesignerPanel({ countryIndex, isPlayer, wide = false, onEdit, startTemplateId }: PanelProps) {
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const detail = isPlayer ? playerDetail : selectedDetail;
  const shared = { countryIndex, isPlayer, detail };

  return (
    <div className="space-y-3">
      {wide ? (
        <DivisionDesigner {...shared} startTemplateId={startTemplateId} />
      ) : (
        <RecruitList {...shared} onEdit={onEdit} />
      )}
      <div className={wide ? 'grid grid-cols-1 items-start gap-3 lg:grid-cols-2' : 'space-y-3'}>
        <TrainingQueue {...shared} />
        <FieldDivisions {...shared} onAction={setPending} />
      </div>
      {pending && (
        <ConfirmDialog
          title={pending.title}
          body={pending.body}
          confirmLabel={pending.confirmLabel}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            sendCommand(pending.command, pending.successToast);
            setPending(null);
          }}
        />
      )}
    </div>
  );
}

interface DivisionDesignerModalProps {
  open: boolean;
  onClose: () => void;
  countryIndex: number;
  isPlayer: boolean;
  startTemplateId?: string;
}

/** The designer and recruitment in a wide window. */
export function DivisionDesignerModal({ open, onClose, countryIndex, isPlayer, startTemplateId }: DivisionDesignerModalProps) {
  if (!open) return null;
  // Portal: the side panel's blur would otherwise trap a fixed-position window inside it.
  return createPortal(
    <WideModal open title={DIVISION_DESIGNER_AR.windowTitle} onClose={onClose}>
      <DivisionDesignerPanel countryIndex={countryIndex} isPlayer={isPlayer} wide startTemplateId={startTemplateId} />
      <ArmyXpToggle />
    </WideModal>,
    document.body,
  );
}

/** Off by default. The engine has no Army XP yet, so the switch stays locked instead of pretending. */
export function ArmyXpToggle() {
  return (
    <label className="mt-3 flex cursor-not-allowed items-start gap-2 rounded-lg border border-border bg-panel px-3 py-2 text-[11px] text-slate-300">
      <input type="checkbox" checked={false} disabled readOnly className="mt-0.5 accent-gold" />
      <span>
        <span className="block font-bold text-slate-100">{DIVISION_DESIGNER_AR.armyXpToggle}</span>
        <span className="text-slate-400">{DIVISION_DESIGNER_AR.armyXpUnavailable}</span>
      </span>
    </label>
  );
}
