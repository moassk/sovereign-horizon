/**
 * Every way a nation is drawn into somebody else's war passes through here. An AI nation joins at
 * once; the player is asked in the news and enters only by accepting.
 */
import { COUNTRIES } from '../data/countries';
import { canDeclareWar, startWar } from './actions';
import { assessWar } from './ai/warRisk';
import { emitEvent, getCause, setCause } from './causality';
import { SUBJECT } from './subjectRules';
import { favorsOwed, spendFavor } from './favors';
import { enqueueWarCall } from './pulse';
import { coalitionWarIsOn } from './systems/iraq';
import { treeNames } from './systems/treeValues';
import { CAUSE_SLOT, type NewspaperChoice, type WorldState } from './types';
import { addRelation, findWar } from './util';

export type WarCallReason = 'bloc' | 'guarantee' | 'coalition' | 'ally' | 'overlord';

export interface WarCall {
  /** The nation asked to fight. */
  member: number;
  /** The nation already at war that needs help. */
  caller: number;
  enemy: number;
  reason: WarCallReason;
  intensity: number;
  causeId?: number;
  /** A war the history of the decision trees plans: its willing allies come without weighing the risk. */
  planned?: boolean;
}

const REASON_AR: Record<WarCallReason, string> = {
  bloc: 'اتفاق الدفاع الجماعي في تكتلكما',
  guarantee: 'الضمان الدفاعي الذي منحته لها',
  coalition: 'ائتلاف دولي يتشكل ضد المعتدي',
  ally: 'نداء حليف',
  overlord: 'واجب الدولة التابعة في الدفاع عن الدولة المهيمنة',
};

/** Relations lost with the caller when the player stays out. Nobody is owed a coalition. */
export const REFUSAL_COST: Record<WarCallReason, number> = { bloc: 25, guarantee: 35, coalition: 0, ally: 12, overlord: SUBJECT.refuseOverlordCall };

function refusalCost(w: WorldState, member: number, caller: number, reason: WarCallReason): number {
  return REFUSAL_COST[reason] * (reason === 'ally' && favorsOwed(w, caller, member) > 0 ? 2 : 1);
}

function join(w: WorldState, call: WarCall): boolean {
  const { member, caller, enemy, reason } = call;
  return (
    startWar(w, member, enemy, [call.causeId ?? null], call.intensity, true, {
      casusBelliType: 'defensiveCoalition',
      isSurpriseWar: false,
      tensionOverrideDelta: 2,
      onBehalfOf: caller,
      reasonAr: REASON_AR[reason],
    }) !== null
  );
}

/** True when the nation is now at war; false when it cannot be, or when the player has to answer first. */
export function joinWarOrAsk(w: WorldState, call: WarCall): boolean {
  const { member, caller, enemy, reason } = call;
  if (!canDeclareWar(w, member, enemy)) return false;
  // A nation that declared itself neutral in the Iraq war is left out of it without a question.
  if (treeNames(w, member, 'neutralIn', w.ids[enemy]) && coalitionWarIsOn(w)) return false;
  if (treeNames(w, member, 'neutralIn', w.ids[caller]) && coalitionWarIsOn(w)) return false;
  const war = findWar(w, caller, enemy);
  if (member !== w.player) {
    // Helping an ally attack is a choice, and it is weighed like a war of its own.
    if (reason === 'ally' && !call.planned && war?.attacker === caller && !assessWar(w, member, enemy, [caller]).go) return false;
    return join(w, call);
  }

  if (!war) return false;
  const callerAr = COUNTRIES[caller].nameAr;
  const enemyAr = COUNTRIES[enemy].nameAr;
  const cost = refusalCost(w, member, caller, reason);
  const tail = `${reason}:${caller}:${enemy}`;
  const choices: NewspaperChoice[] = [
    {
      id: `warcall:join:${tail}`,
      labelAr: `ندخل الحرب مع ${callerAr}`,
      descAr: `تصير دولتك في حرب رسمية مع ${enemyAr}.`,
      effectsSummaryAr: `حرب مع ${enemyAr}`,
    },
    {
      id: `warcall:refuse:${tail}`,
      labelAr: 'نبقى خارج الحرب',
      descAr: cost > 0 ? `${callerAr} كانت تنتظر وقوفك معها.` : 'لا يلزمك شيء تجاه هذا الائتلاف.',
      effectsSummaryAr: cost > 0 ? `علاقات ${callerAr} -${cost}` : 'لا شيء',
    },
  ];
  const starterAr = COUNTRIES[war.attacker].nameAr;
  const attackedAr = COUNTRIES[war.defender].nameAr;
  enqueueWarCall(w, {
    key: `warcall:${war.id}:${caller}`,
    headlineAr: `${callerAr} تطلب دخولك الحرب ضد ${enemyAr}`,
    subheadlineAr: `السبب: ${REASON_AR[reason]}`,
    bodyAr: `بدأت ${starterAr} الحرب على ${attackedAr}. لن تدخل دولتك هذه الحرب إلا إذا قبلت.`,
    countryIndex: caller,
    targetIndex: enemy,
    triggerEventId: call.causeId,
    choices,
  });
  return false;
}

/** The player's answer to a call. A war that ended while the question waited is not reopened. */
export function resolveWarCall(w: WorldState, c: number, choiceId: string): void {
  const [, answer, reasonId, callerId, enemyId] = choiceId.split(':');
  const reason = reasonId as WarCallReason;
  const caller = Number(callerId);
  const enemy = Number(enemyId);
  if (!findWar(w, caller, enemy)) return;
  if (answer === 'join') {
    const causeId = getCause(w, caller, CAUSE_SLOT.war) ?? undefined;
    const owed = reason === 'ally' && spendFavor(w, caller, c);
    if (owed) addRelation(w, c, caller, 8);
    if (join(w, { member: c, caller, enemy, reason, intensity: 0.7, causeId }) && reason === 'bloc') {
      w.sanctions[c * w.n + enemy] = 1;
      w.interceptors[caller] += 18;
      w.missiles[caller] += 10;
    }
    return;
  }
  // Refusing the nation that helped you settles the debt at a higher price.
  const cost = refusalCost(w, c, caller, reason);
  if (reason === 'ally') spendFavor(w, caller, c);
  if (cost > 0) addRelation(w, c, caller, -cost);
  if (reason === 'guarantee') {
    for (const g of w.defensiveGuarantees) {
      if (g.guarantorIndex === c && g.targetIndex === caller) g.active = false;
    }
  }
  const id = emitEvent(w, 'war_call_refused', c, caller, [getCause(w, caller, CAUSE_SLOT.war)], cost);
  setCause(w, c, CAUSE_SLOT.diplomacy, id);
}
