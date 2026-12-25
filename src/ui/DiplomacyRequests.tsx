import { useState } from 'react';
import { Footprints, HandCoins, Megaphone, Rocket, Swords, Vote, type LucideIcon } from 'lucide-react';
import { countryNameAr, REQUESTS_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { AID_INTERCEPTORS, AID_MISSILES, type DealingsView, type PlayerCommand } from '../sim-core';
import { ConfirmDialog } from './components/ConfirmDialog';
import { joinWarAction, type PendingAction } from './confirmActions';
import { useSimStore } from './store';

interface RequestButtonProps {
  icon: LucideIcon;
  label: string;
  cost: string;
  /** What it does, always on show. */
  explain: string;
  /** Why it cannot be done now, or null. */
  problem: string | null;
  onClick: () => void;
}

function RequestButton({ icon: Icon, label, cost, explain, problem, onClick }: RequestButtonProps) {
  return (
    <div>
      <button
        type="button"
        disabled={problem !== null}
        onClick={onClick}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-teal-500/35 bg-teal-500/10 px-3 py-2 text-xs font-bold text-teal-100 transition hover:bg-teal-500/20 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <span className="flex items-center gap-2 text-right">
          <Icon size={15} className="shrink-0" />
          <Bidi>{label}</Bidi>
        </span>
        <span className="shrink-0 text-[11px] text-teal-300"><Bidi>{cost}</Bidi></span>
      </button>
      <div className={`mt-0.5 px-1 text-[11px] ${problem ? 'text-amber-300/90' : 'text-slate-400'}`} role="note">
        <Bidi>{problem ?? explain}</Bidi>
      </div>
    </div>
  );
}

interface DiplomacyRequestsProps {
  countryIndex: number;
  dealings: DealingsView;
}

/** War aid, favors, passage and other nations' wars: what the player can ask of this country. */
export function DiplomacyRequests({ countryIndex, dealings }: DiplomacyRequestsProps) {
  const [pending, setPending] = useState<PendingAction | null>(null);
  const country = useSimStore((s) => s.playerCountry);
  const day = useSimStore((s) => s.day);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const name = countryNameAr(countryIndex);
  const { aid, favorsOwedToMe, favorsIOwe } = dealings;
  const send = (command: PlayerCommand, toast: string) => () => sendCommand(command, toast);
  const favorCost = (needsFavor: boolean) => (needsFavor ? REQUESTS_AR.costsFavor : REQUESTS_AR.free);

  return (
    <section className="space-y-1.5" aria-label={REQUESTS_AR.title}>
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-slate-200">
        <span>{REQUESTS_AR.title}</span>
        <span className="text-[11px] font-semibold text-slate-400">
          <Bidi>{REQUESTS_AR.favors(favorsOwedToMe, favorsIOwe)}</Bidi>
        </span>
      </div>

      {aid && (
        <>
          <RequestButton
            icon={HandCoins}
            label={REQUESTS_AR.sendCash}
            cost={REQUESTS_AR.cash(aid.cashB)}
            explain={REQUESTS_AR.aidExplain}
            problem={aid.cashProblem}
            onClick={send({ type: 'sendWarAid', country, target: countryIndex, kind: 'cash' }, REQUESTS_AR.aidSent(name))}
          />
          <RequestButton
            icon={Rocket}
            label={REQUESTS_AR.sendAmmo}
            cost={REQUESTS_AR.ammo(AID_MISSILES, AID_INTERCEPTORS)}
            explain={REQUESTS_AR.aidExplain}
            problem={aid.ammoProblem}
            onClick={send({ type: 'sendWarAid', country, target: countryIndex, kind: 'ammo' }, REQUESTS_AR.aidSent(name))}
          />
        </>
      )}

      {dealings.calls.map((call) => (
        <RequestButton
          key={`call-${call.enemy}`}
          icon={Megaphone}
          label={REQUESTS_AR.call(countryNameAr(call.enemy))}
          cost={favorCost(call.needsFavor)}
          explain={REQUESTS_AR.callExplain(name)}
          problem={call.problem}
          onClick={send({ type: 'callAllyToWar', country, ally: countryIndex, enemy: call.enemy }, REQUESTS_AR.called(name))}
        />
      ))}

      {dealings.accessUntilDay !== null ? (
        <RequestButton
          icon={Footprints}
          label={REQUESTS_AR.endAccess}
          cost={REQUESTS_AR.accessLeft(dealings.accessUntilDay - day)}
          explain={REQUESTS_AR.endAccessExplain}
          problem={null}
          onClick={send({ type: 'cancelAccess', country, host: countryIndex }, REQUESTS_AR.accessEnded(name))}
        />
      ) : dealings.isAlly ? (
        <p className="px-1 text-[11px] text-slate-400">{REQUESTS_AR.allyNote}</p>
      ) : (
        <RequestButton
          icon={Footprints}
          label={REQUESTS_AR.access}
          cost={favorCost(dealings.access.needsFavor)}
          explain={REQUESTS_AR.accessExplain}
          problem={dealings.access.problem}
          onClick={send({ type: 'requestAccess', country, host: countryIndex }, REQUESTS_AR.accessGranted(name))}
        />
      )}

      {(favorsOwedToMe > 0 || dealings.votePromised) && (
        <RequestButton
          icon={Vote}
          label={REQUESTS_AR.vote}
          cost={REQUESTS_AR.costsFavor}
          explain={REQUESTS_AR.voteExplain}
          problem={dealings.votePromised ? REQUESTS_AR.votePromised : null}
          onClick={send({ type: 'askForVote', country, target: countryIndex }, REQUESTS_AR.votePromised)}
        />
      )}

      {dealings.joins.map((join) => (
        <RequestButton
          key={`join-${join.enemy}`}
          icon={Swords}
          label={REQUESTS_AR.join(name, countryNameAr(join.enemy))}
          cost={REQUESTS_AR.joinCost}
          explain={REQUESTS_AR.joinExplain}
          problem={join.problem}
          onClick={() => setPending(joinWarAction(country, countryIndex, join.enemy))}
        />
      ))}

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
    </section>
  );
}
