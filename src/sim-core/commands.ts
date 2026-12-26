import * as act from './actions';
import { buyLicense, buyTechTransfer, rentCapacity } from './leases';
import { createPledge } from './pledges';
import { recomputeStrategicResources } from './strategicResources';
import { upgradeAntiShip } from './weapons';
import { buildZoneWork } from './construction';
import { assignTerrainKit, purchaseTerrainKit, startTerrainTraining } from './terrainPrep';
import { evaluateNemesis } from './ai/nemesis';
import { assignAirMission, recallAirMission } from './air';
import {
  proposeBlocMotion,
  canProposeBlocMotion,
} from './blocs';
import {
  upgradeCompany,
  getCompanyUpgradeQuote,
} from './companies';
import {
  cancelBuilding,
  getQueueBuildingQuote,
  orderBuilding,
  setProjectFactories,
  isCoastalCountry,
} from './construction';
import {
  deescalateCrisis,
  setDeterrenceDoctrine,
  signalDeterrence,
  stockpileStrategicMunitions,
  quoteDoctrineChange,
} from './deterrence';
import {
  cancelCasusBelli,
  declareWarWithCasusBelli,
  issueDefensiveGuarantee,
  revokeDefensiveGuarantee,
  startCasusBelliJustification,
} from './diplomacyWar';
import {
  cancelDivisionTraining,
  disbandDivision,
  queueDivisionTraining,
  saveDivisionTemplate,
  railRedeploy,
} from './divisions';
import { getImportQuote, orderImport } from './imports';
import { setLineActive, setLineItem } from './production';
import {
  assignDivisionToGeneral,
  recruitGeneral,
  selectOfficerTrait,
  MAX_DIVISIONS_PER_GENERAL,
  MAX_GENERALS_PER_NATION,
  RECRUIT_GENERAL_PP_COST,
} from './generals';
import {
  saveCustomTankDesign,
  startIndustryUpgrade,
  getIndustryUpgradeQuote,
} from './industry';
import {
  setConscriptionLaw,
  getConscriptionLawQuote,
} from './manpower';
import { dismissMercenaryContract, hireMercenaryContract } from './mercenaries';
import { deployFleet, purchaseMerchantConvoys, setFleetMission } from './naval';
import { lootZone, scorchedEarth } from './occupation';
import {
  finalizePeaceConference,
  passPeaceConference,
  submitPeaceDemand,
} from './peaceConference';
import { resolveNewspaperChoice } from './pulse';
import {
  launchCyberOperation,
  getCyberOpQuote,
} from './shadowWar';
import {
  cancelResourceTrade,
  createResourceTrade,
  getResourceTradeQuote,
} from './strategicResources';
import { setVictoryConditions } from './victory';
import { cancelResearch, setScholarships, startResearch } from './research';
import { enactGovDecision } from './govDecisions';
import { repayLoan, takeLoan } from './loans';
import { transportDivisions } from './seaTransport';
import { assignFrontline, getZoneOwner, moveDivision } from './theater';
import {
  buyArmsPackage,
  launchForeignInvestment,
  listCustomTankForExport,
  unlistCustomTankForExport,
  canBuyArmsPackage,
  canInvestInCountry,
  canListCustomTankForExport,
} from './tradeInfluence';
import { allianceProblem } from './ai/alliances';
import { PP_COSTS } from './economy';
import { setGasStop } from './plants';
import { repairOccupied } from './warRuins';
import { setPowerPriority } from './power';
import { findWar, hasSanctions, isAllied } from './util';
import type { WorldState } from './types';
import { endAccess } from './access';
import { joinRegionalWar, requestAccess } from './diplomacyRequests';
import { askForVote, callAllyToWar, sendWarAid } from './warAid';
import { lobbyP5Veto, proposeUnscResolution } from './unsc';
import { cooldownReasonAr } from './cooldowns';
import { answerCeasefireOffer } from './pulse';
import { isDevCommand, runDevCommand } from './devCommands';
import { deleteFrontPlan, pauseFrontPlan, releaseFromPlan, setFrontPlan, startFrontPlan } from './frontPlans';
import { occupyZone } from './occupyOrders';
import {
  declareIndependence,
  freeSubject,
  independenceBlockAr,
  overlordOf,
  requestAutonomy,
  supportIndependence,
} from './subjects';
import { decisionBlock, treeDecision } from './systems/treeRules';

const valid = (w: WorldState, c: number) => Number.isInteger(c) && c >= 0 && c < w.n;

const GENERIC = 'رُفض الأمر: شروطه غير متوفرة حالياً.';
const INVALID_TARGET = 'الدولة المستهدفة غير صالحة.';

function refuse(w: WorldState, c: number, code: string, messageAr: string): void {
  w.lastCommandError = { code, messageAr, day: w.day, countryIndex: c };
}

const shortPp = (w: WorldState, c: number, cost: number): string | undefined =>
  w.politicalPower[c] < cost
    ? `القوة السياسية غير كافية (المطلوب ${cost}، المتوفر ${Math.floor(w.politicalPower[c])}).`
    : undefined;

const noFunds = (w: WorldState, c: number): string =>
  `الخزينة لا تكفي والدين السيادي (${Math.round(w.debtToGdp[c])}%) يمنع الاقتراض لهذا الطلب.`;

function earlyDecisionAr(w: WorldState, c: number, id: string): string | undefined {
  const node = treeDecision(w, c, id);
  const block = node && decisionBlock(w, c, node);
  if (block?.kind !== 'early') return undefined;
  const [year, month, day] = block.date.split('-').map(Number);
  return `لم يحن وقت هذا القرار بعد. يفتح في ${day}/${month}/${year}.`;
}

/**
 * True when the orders just flushed refused one from `c`. Every refusal writes a new error object,
 * so identity is compared: the same refusal twice on one day is still reported twice.
 */
export function commandRefused(before: WorldState['lastCommandError'], w: WorldState, c: number): boolean {
  const after = w.lastCommandError;
  return after !== null && after !== before && after.countryIndex === c;
}

export function applyCommands(w: WorldState): void {
  if (w.commands.length === 0) return;
  const queue = w.commands;
  w.commands = [];

  for (const cmd of queue) {
    if (!valid(w, cmd.country)) continue;
    if (cmd.type === 'setPlayer') {
      w.player = cmd.country;
      w.nemesis = evaluateNemesis(w);
      continue;
    }
    if (w.player >= 0 && cmd.country !== w.player) continue;
    const c = cmd.country;
    if (isDevCommand(cmd)) {
      const result = runDevCommand(w, cmd);
      if (!result.ok) refuse(w, w.player >= 0 ? w.player : c, 'DEV_REFUSED', result.reasonAr ?? GENERIC);
      continue;
    }

    /**
     * Runs one order. A refusal always leaves a fresh `lastCommandError`: the one the engine set
     * itself, or else the reason given here. Orders never report success when nothing happened.
     */
    const attempt = (code: string, action: () => unknown, reason: () => string): void => {
      const before = w.lastCommandError;
      if (!action() && w.lastCommandError === before) refuse(w, c, code, reason());
    };

    switch (cmd.type) {
      case 'setPolicy':
        attempt(
          'POLICY_REJECTED',
          () =>
            act.setPolicies(w, c, {
              taxLevel: cmd.taxLevel,
              milSpendPct: cmd.milSpendPct,
              infraInvestment: cmd.infraInvestment,
              debtRepayment: cmd.debtRepayment,
              eduBudget: cmd.eduBudget,
              secBudget: cmd.secBudget,
              welfareBudget: cmd.welfareBudget,
            }),
          () => {
            const pillar =
              (cmd.eduBudget !== undefined && cmd.eduBudget !== Math.round(w.eduBudget[c])) ||
              (cmd.secBudget !== undefined && cmd.secBudget !== Math.round(w.secBudget[c])) ||
              (cmd.welfareBudget !== undefined && cmd.welfareBudget !== Math.round(w.welfareBudget[c]));
            const cost = pillar ? PP_COSTS.policyPillarShift : PP_COSTS.policySliderShift;
            return shortPp(w, c, cost) ?? 'لم تتغير السياسة: هذه القيمة مطبقة بالفعل أو تتجاوز الحد المسموح لدولتك.';
          },
        );
        break;
      case 'startFocus':
        attempt('FOCUS_REJECTED', () => act.startFocus(w, c, cmd.focusId), () => 
          w.activeFocus[c] !== null
            ? 'يوجد قرار آخر قيد التنفيذ.'
            : w.completedFocuses[c].includes(cmd.focusId)
              ? 'هذا القرار منجز بالفعل.'
              : earlyDecisionAr(w, c, cmd.focusId) ?? 'لا يمكن بدء هذا القرار: متطلباته أو كلفته غير متوفرة.');
        break;
      case 'stockpileAmmo':
        attempt('STOCKPILE_REJECTED', () => act.stockpileAmmo(w, c, cmd.kind), () => noFunds(w, c));
        break;
      case 'improveRelations':
        attempt(
          'RELATIONS_REJECTED',
          () => valid(w, cmd.target) && act.improveRelations(w, c, cmd.target),
          () => (valid(w, cmd.target) ? (cooldownReasonAr(w, 'relations', c, cmd.target) ?? shortPp(w, c, PP_COSTS.improveRelations) ?? 'لا يمكن تحسين العلاقات مع دولة في حالة حرب معك.') : INVALID_TARGET),
        );
        break;
      case 'formAlliance':
        attempt(
          'ALLIANCE_REJECTED',
          () => valid(w, cmd.target) && allianceProblem(w, c, cmd.target) === null && act.formAlliance(w, c, cmd.target),
          () => (valid(w, cmd.target) ? allianceProblem(w, c, cmd.target) ?? shortPp(w, c, PP_COSTS.formAlliance) ?? GENERIC : INVALID_TARGET),
        );
        break;
      case 'breakAlliance':
        attempt(
          'ALLIANCE_BREAK_REJECTED',
          () => valid(w, cmd.target) && act.breakAlliance(w, c, cmd.target),
          () => (valid(w, cmd.target) ? act.boundToStayAllied(w, c, cmd.target) ? 'قرارك في الشجرة يبقي هذا التحالف قائمًا.' : isAllied(w, c, cmd.target) ? (shortPp(w, c, PP_COSTS.breakAlliance) ?? GENERIC) : 'لا يوجد تحالف قائم لإلغائه.' : INVALID_TARGET),
        );
        break;
      case 'sendWarAid':
      {
        let why = GENERIC;
        attempt(
          'WAR_AID_REJECTED',
          () => {
            const result = sendWarAid(w, c, valid(w, cmd.target) ? cmd.target : -1, cmd.kind);
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'callAllyToWar':
      {
        let why = GENERIC;
        attempt(
          'ALLY_CALL_REJECTED',
          () => {
            const result = valid(w, cmd.ally) && valid(w, cmd.enemy) ? callAllyToWar(w, c, cmd.ally, cmd.enemy) : { ok: false as const, reasonAr: INVALID_TARGET };
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'askForVote':
      {
        let why = GENERIC;
        attempt(
          'VOTE_ASK_REJECTED',
          () => {
            const result = askForVote(w, c, cmd.target);
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'requestAccess':
      {
        let why = GENERIC;
        attempt(
          'ACCESS_REJECTED',
          () => {
            const result = requestAccess(w, c, valid(w, cmd.host) ? cmd.host : -1);
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'cancelAccess':
        endAccess(w, c, cmd.host);
        break;
      case 'joinRegionalWar':
      {
        let why = GENERIC;
        attempt(
          'JOIN_WAR_REJECTED',
          () => {
            const result = valid(w, cmd.side) && valid(w, cmd.enemy) ? joinRegionalWar(w, c, cmd.side, cmd.enemy) : { ok: false as const, reasonAr: INVALID_TARGET };
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'imposeSanctions':
        attempt(
          'SANCTIONS_REJECTED',
          () => valid(w, cmd.target) && act.imposeSanctions(w, c, cmd.target),
          () => (valid(w, cmd.target) ? hasSanctions(w, c, cmd.target)
              ? 'العقوبات مفروضة بالفعل.'
              : act.boundToStayAllied(w, c, cmd.target) ? 'قرارك في الشجرة يبقي هذا التحالف قائمًا.'
              : (shortPp(w, c, PP_COSTS.imposeSanctions) ?? GENERIC) : INVALID_TARGET),
        );
        break;
      case 'liftSanctions':
        attempt(
          'SANCTIONS_LIFT_REJECTED',
          () => valid(w, cmd.target) && act.liftSanctions(w, c, cmd.target),
          () => (valid(w, cmd.target) ? hasSanctions(w, c, cmd.target) ? (shortPp(w, c, PP_COSTS.liftSanctions) ?? GENERIC) : 'لا توجد عقوبات لرفعها.' : INVALID_TARGET),
        );
        break;
      case 'declareWar':
        attempt(
          'WAR_REJECTED',
          () =>
            valid(w, cmd.target) &&
            declareWarWithCasusBelli(w, c, cmd.target, {
              allowSurprise: cmd.allowSurprise,
              casusBelliId: cmd.casusBelliId,
              intensity: 0.8,
            }).ok,
          () => (valid(w, cmd.target) ? 'تعذر إعلان الحرب على هذه الدولة.' : INVALID_TARGET),
        );
        break;
      case 'justifyCasusBelli':
        attempt(
          'CASUS_BELLI_REJECTED',
          () => valid(w, cmd.target) && startCasusBelliJustification(w, c, cmd.target, cmd.cbType),
          () => (valid(w, cmd.target) ? 'تعذر بدء تبرير الحرب.' : INVALID_TARGET),
        );
        break;
      case 'cancelCasusBelli':
        attempt('CASUS_BELLI_CANCEL_REJECTED', () => cancelCasusBelli(w, c, cmd.cbId), () => 'لا يوجد تبرير قيد التحضير لإلغائه.');
        break;
      case 'issueGuarantee':
        attempt(
          'GUARANTEE_REJECTED',
          () => valid(w, cmd.target) && issueDefensiveGuarantee(w, c, cmd.target),
          () => (valid(w, cmd.target) ? 'لا يمكن منح الضمان: الضمان قائم بالفعل أو الدولة في حرب معك.' : INVALID_TARGET),
        );
        break;
      case 'revokeGuarantee':
        attempt(
          'GUARANTEE_REVOKE_REJECTED',
          () => valid(w, cmd.target) && revokeDefensiveGuarantee(w, c, cmd.target),
          () => (valid(w, cmd.target) ? 'لا يوجد ضمان دفاعي قائم لسحبه.' : INVALID_TARGET),
        );
        break;
      case 'submitPeaceDemand':
        attempt('PEACE_DEMAND_REJECTED', () => submitPeaceDemand(w, cmd.conferenceId, c, cmd.demand), () => 'تعذر تقديم هذا المطلب.');
        break;
      case 'passPeaceConference':
        attempt('PEACE_PASS_REJECTED', () => passPeaceConference(w, cmd.conferenceId, c), () => 'المؤتمر مغلق أو دولتك ليست طرفاً منتصراً فيه.');
        break;
      case 'finalizePeaceConference':
        attempt('PEACE_FINALIZE_REJECTED', () => finalizePeaceConference(w, cmd.conferenceId), () => 'مؤتمر السلام غير مفتوح.');
        break;
      case 'lootZone':
        attempt('LOOT_REJECTED', () => lootZone(w, c, cmd.zoneId).ok, () => 'تعذر نهب هذه المنطقة.');
        break;
      case 'scorchedEarth':
        attempt('SCORCHED_REJECTED', () => scorchedEarth(w, c, cmd.zoneId).ok, () => 'تعذر تنفيذ الأرض المحروقة.');
        break;
      case 'hireMercenary':
        attempt('MERCENARY_HIRE_REJECTED', () => hireMercenaryContract(w, c, cmd.contractType), () => 'تعذر التعاقد مع المرتزقة.');
        break;
      case 'dismissMercenary':
        attempt('MERCENARY_DISMISS_REJECTED', () => dismissMercenaryContract(w, c, cmd.contractId, 'dismissed'), () => 'لا يوجد عقد نشط بهذا الرقم.');
        break;
      case 'proposePeace': {
        // Read before the offer: making it starts the next pause.
        const war = valid(w, cmd.target) ? findWar(w, c, cmd.target) : undefined;
        const waiting =
          war && act.independenceTooYoung(w, war)
            ? 'حرب الاستقلال لا تتوقف بالتفاوض في سنتها الأولى.'
            : valid(w, cmd.target)
              ? cooldownReasonAr(w, 'peace', c, cmd.target)
              : undefined;
        attempt(
          'PEACE_REFUSED',
          () => valid(w, cmd.target) && act.proposePeace(w, c, cmd.target),
          () => (valid(w, cmd.target) ? findWar(w, c, cmd.target) ? (waiting ?? 'رفض الطرف الآخر عرض السلام.') : 'لا توجد حرب قائمة مع هذه الدولة.' : INVALID_TARGET),
        );
        break;
      }
      case 'upgradeIndustry':
        attempt('INDUSTRY_REJECTED', () => startIndustryUpgrade(w, c), () => getIndustryUpgradeQuote(w, c).reasonAr ?? GENERIC);
        break;
      case 'saveTankDesign':
        attempt('TANK_DESIGN_REJECTED', () => saveCustomTankDesign(w, c, cmd.design), () => 
          w.industryLevel[c] < 2
            ? 'اعتماد تصميم الدبابة يتطلب صناعة دفاعية من المستوى 2.'
            : 'العقوبات تمنع استخدام القطع عالية التقنية المستوردة في هذا التصميم.');
        break;
      case 'proposeUnscResolution':
        attempt(
          'UNSC_PROPOSAL_REJECTED',
          () => valid(w, cmd.target) && proposeUnscResolution(w, c, cmd.target, cmd.resolutionType),
          () => (valid(w, cmd.target) ? 'تعذر طرح مشروع القرار.' : INVALID_TARGET),
        );
        break;
      case 'lobbyP5Veto':
        attempt(
          'LOBBY_REJECTED',
          () => valid(w, cmd.p5Country) && lobbyP5Veto(w, c, cmd.p5Country),
          () => (valid(w, cmd.p5Country) ? 'رُفض طلب الحماية: يتطلب عضواً دائماً وعلاقات غير معادية وقدرة على تحمل الدين.' : INVALID_TARGET),
        );
        break;
      case 'resolveNewspaperChoice':
        attempt('NEWS_CHOICE_REJECTED', () => resolveNewspaperChoice(w, c, cmd.eventId, cmd.choiceId), () => 'هذا الخبر لم يعد بانتظار قرار.');
        break;
      case 'enableFreeplay':
        w.freeplayMode = true;
        break;
      case 'investForeign':
        attempt(
          'INVEST_REJECTED',
          () => valid(w, cmd.target) && launchForeignInvestment(w, c, cmd.target, cmd.projectType),
          () => (valid(w, cmd.target) ? (canInvestInCountry(w, c, cmd.target, cmd.projectType).reasonAr ?? GENERIC) : INVALID_TARGET),
        );
        break;
      case 'buyArmsPackage':
        attempt('ARMS_PURCHASE_REJECTED', () => buyArmsPackage(w, c, cmd.packageId), () => canBuyArmsPackage(w, c, cmd.packageId).reasonAr ?? GENERIC);
        break;
      case 'listCustomTankExport':
        attempt('TANK_EXPORT_REJECTED', () => listCustomTankForExport(w, c, cmd.priceBillions), () => canListCustomTankForExport(w, c).reasonAr ?? GENERIC);
        break;
      case 'unlistCustomTankExport':
        attempt('TANK_UNLIST_REJECTED', () => unlistCustomTankForExport(w, c), () => 'لا توجد دبابة معروضة للتصدير.');
        break;
      case 'proposeBlocMotion':
        attempt('BLOC_MOTION_REJECTED', () => proposeBlocMotion(w, c, cmd.blocId, cmd.motion, cmd.target ?? -1), () => canProposeBlocMotion(w, c, cmd.blocId, cmd.motion, cmd.target ?? -1).reasonAr ?? GENERIC);
        break;
      case 'launchCyberOp':
        attempt(
          'CYBER_REJECTED',
          () => valid(w, cmd.target) && launchCyberOperation(w, c, cmd.target, cmd.opType, cmd.falseFlagTarget ?? -1),
          () =>
            valid(w, cmd.target)
              ? (getCyberOpQuote(w, c, cmd.target, cmd.opType, cmd.falseFlagTarget ?? -1).reasonAr ?? GENERIC)
              : INVALID_TARGET,
        );
        break;
      case 'setDeterrenceDoctrine':
        attempt('DOCTRINE_REJECTED', () => setDeterrenceDoctrine(w, c, cmd.doctrine), () => quoteDoctrineChange(w, c, cmd.doctrine).reasonAr ?? GENERIC);
        break;
      case 'stockpileStrategicMunitions':
        attempt('MUNITIONS_REJECTED', () => stockpileStrategicMunitions(w, c), () => 'الدين السيادي مرتفع جداً (260% أو أكثر) لتمويل الذخائر.');
        break;
      case 'signalDeterrence':
        attempt(
          'SIGNAL_REJECTED',
          () => valid(w, cmd.target) && signalDeterrence(w, c, cmd.target),
          () => (valid(w, cmd.target) ? 'لا يمكن إرسال إشارة ردع: الدولة حليفة أو لا يوجد توتر يبررها.' : INVALID_TARGET),
        );
        break;
      case 'deescalateCrisis':
        attempt('DEESCALATE_REJECTED', () => deescalateCrisis(w, c, valid(w, cmd.target) ? cmd.target : -1), () => 'لا يوجد تصعيد لخفضه.');
        break;
      case 'createResourceTrade':
        attempt(
          'TRADE_REJECTED',
          () => valid(w, cmd.exporter) && createResourceTrade(w, c, cmd.exporter, cmd.resource, cmd.amount),
          () =>
            valid(w, cmd.exporter)
              ? (getResourceTradeQuote(w, c, cmd.exporter, cmd.resource, cmd.amount).reasonAr ?? GENERIC)
              : INVALID_TARGET,
        );
        break;
      case 'cancelResourceTrade':
        attempt('TRADE_CANCEL_REJECTED', () => cancelResourceTrade(w, c, cmd.contractId), () => 'العقد غير موجود أو أُلغي من قبل.');
        break;
      case 'queueBuilding':
        attempt(
          'BUILD_REJECTED',
          () => orderBuilding(w, c, cmd.buildingType, { max: cmd.max, toTop: cmd.toTop, factories: cmd.factories, plant: cmd.plant }).length > 0,
          () => getQueueBuildingQuote(w, c, cmd.buildingType, cmd.plant).reasonAr ?? 'تعذر إضافة المشروع إلى الطابور',
        );
        break;
      case 'repairOccupied':
      {
        const result = repairOccupied(w, c, cmd.zoneId);
        if (!result.ok) refuse(w, c, 'REPAIR_REJECTED', result.reasonAr);
      }
        break;
      case 'setGasStop':
      {
        const result = setGasStop(w, c, cmd.pct);
        if (!result.ok) refuse(w, c, 'GAS_STOP_REJECTED', result.reasonAr);
      }
        break;
      case 'setPowerPriority':
      {
        const result = setPowerPriority(w, c, cmd.order);
        if (!result.ok) refuse(w, c, 'POWER_PRIORITY_REJECTED', result.reasonAr);
      }
        break;
      case 'setProjectFactories':
      {
        const result = setProjectFactories(w, c, cmd.itemId, cmd.factories);
        if (!result.ok) refuse(w, c, 'BUILD_CREW_REJECTED', result.reasonAr);
      }
        break;
      case 'cancelBuilding':
        attempt('BUILD_CANCEL_REJECTED', () => cancelBuilding(w, c, cmd.itemId), () => 'المشروع غير موجود في الطابور.');
        break;
      case 'upgradeCompany':
        attempt('COMPANY_REJECTED', () => upgradeCompany(w, c, cmd.sector), () => getCompanyUpgradeQuote(w, c, cmd.sector).reasonAr ?? GENERIC);
        break;
      case 'setConscriptionLaw':
        attempt('CONSCRIPTION_REJECTED', () => setConscriptionLaw(w, c, cmd.law), () => getConscriptionLawQuote(w, c, cmd.law).reasonAr ?? GENERIC);
        break;
      case 'buildZoneWork':
      {
        let why = 'تعذر بدء المشروع.';
        attempt(
          'ZONE_WORK_REJECTED',
          () => {
            const result = buildZoneWork(w, c, cmd.zoneId, cmd.work);
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'trainTerrain':
      case 'assignTerrainKit':
      case 'purchaseTerrainKit':
      {
        let why = 'تعذر تنفيذ الأمر.';
        attempt(
          'TERRAIN_PREP_REJECTED',
          () => {
            const result =
              cmd.type === 'trainTerrain'
                ? startTerrainTraining(w, c, cmd.divisionId, cmd.terrain)
                : cmd.type === 'assignTerrainKit'
                  ? assignTerrainKit(w, c, cmd.divisionId, cmd.terrain)
                  : purchaseTerrainKit(w, c, cmd.terrain, cmd.amount);
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'purchaseEquipment':
        attempt(
          'PURCHASE_REJECTED',
          () => orderImport(w, c, cmd.equipmentType, cmd.amount),
          () => getImportQuote(w, c, cmd.equipmentType, cmd.amount).reasonAr ?? 'الخزينة لا تكفي والدين بلغ حده.',
        );
        break;
      case 'rentCapacity':
      case 'buyLicense':
      case 'buyTechTransfer':
      {
        let why = 'تعذر التعاقد.';
        attempt(
          'DEAL_REJECTED',
          () => {
            const result =
              cmd.type === 'rentCapacity'
                ? rentCapacity(w, c, cmd.lessor, cmd.asset)
                : cmd.type === 'buyLicense'
                  ? buyLicense(w, c, cmd.seller, cmd.item)
                  : buyTechTransfer(w, c, cmd.seller);
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'sellResource':
        // A sale is the buyer's contract with us, at the same fair price.
        attempt(
          'TRADE_REJECTED',
          () => valid(w, cmd.importer) && createResourceTrade(w, cmd.importer, c, cmd.resource, cmd.amount),
          () =>
            valid(w, cmd.importer)
              ? (getResourceTradeQuote(w, cmd.importer, c, cmd.resource, cmd.amount).reasonAr ?? GENERIC)
              : INVALID_TARGET,
        );
        break;
      case 'pledgeForResource':
      {
        let why = 'تعذر عقد الرهن.';
        attempt(
          'PLEDGE_REJECTED',
          () => {
            const result = createPledge(w, c, cmd.partner, cmd.resource, cmd.asset);
            if (!result.ok) why = result.reasonAr;
            else recomputeStrategicResources(w);
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'upgradeAntiShip':
      {
        let why = 'تعذر تزويد المقاتلات بالصواريخ.';
        attempt(
          'UPGRADE_REJECTED',
          () => {
            const result = upgradeAntiShip(w, c);
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'setLineItem':
      {
        let why = 'تعذر تغيير خط الإنتاج.';
        attempt(
          'LINE_REJECTED',
          () => {
            const result = setLineItem(w, c, cmd.line, cmd.item);
            if (!result.ok) why = result.reasonAr;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'setLineActive':
        attempt('LINE_REJECTED', () => setLineActive(w, c, cmd.line, cmd.active), () => 'خط إنتاج غير صالح');
        break;
      case 'saveDivisionTemplate':
        attempt('TEMPLATE_SAVE_REJECTED', () => saveDivisionTemplate(w, c, cmd.template), () => 'تعذر حفظ قالب الفرقة.');
        break;
      case 'queueDivisionTraining':
        attempt('DIVISION_TRAIN_REJECTED', () => queueDivisionTraining(w, c, cmd.templateId, cmd.nameAr), () => 'تعذر بدء تدريب الفرقة.');
        break;
      case 'cancelDivisionTraining':
        attempt('TRAINING_CANCEL_REJECTED', () => cancelDivisionTraining(w, c, cmd.orderId), () => 'أمر التدريب غير موجود.');
        break;
      case 'disbandDivision':
        attempt('DISBAND_REJECTED', () => disbandDivision(w, c, cmd.divisionId), () => 'الفرقة غير موجودة.');
        break;
      case 'assignDivisionToGeneral':
        attempt('ASSIGN_REJECTED', () => assignDivisionToGeneral(w, c, cmd.divisionId, cmd.generalId), () => 
          w.generals[c]?.some((g) => g.id === cmd.generalId && g.assignedDivisionIds.length >= MAX_DIVISIONS_PER_GENERAL)
            ? `بلغ الجنرال الحد الأقصى (${MAX_DIVISIONS_PER_GENERAL} فرق).`
            : 'الفرقة أو الجنرال غير موجود.');
        break;
      case 'selectOfficerTrait':
        attempt('TRAIT_REJECTED', () => selectOfficerTrait(w, c, cmd.officerId, cmd.trait), () => 'لا يمكن تفعيل السمة: لا توجد نقطة سمة متاحة أو السمة مفعّلة.');
        break;
      case 'recruitGeneral':
        attempt('RECRUIT_REJECTED', () => recruitGeneral(w, c, cmd.nameAr), () => 
          (w.generals[c]?.length ?? 0) >= MAX_GENERALS_PER_NATION
            ? `بلغت الحد الأقصى للجنرالات (${MAX_GENERALS_PER_NATION}).`
            : (shortPp(w, c, RECRUIT_GENERAL_PP_COST) ?? GENERIC));
        break;
      case 'railRedeploy':
      {
        let why = 'تعذر النقل بالقطار.';
        attempt(
          'MOVE_REJECTED',
          () => {
            const result = railRedeploy(w, c, cmd.divisionId, cmd.targetZoneId);
            why = result.reasonAr ?? why;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'moveDivision':
      {
        let why = 'تعذر تحريك الفرقة.';
        attempt(
          'MOVE_REJECTED',
          () => {
            const owner = getZoneOwner(w, cmd.targetZoneId);
            // An order to a whole enemy zone takes the whole zone, not only its city.
            const whole = !cmd.airdrop && !cmd.targetTileId && owner >= 0 && owner !== c && findWar(w, c, owner);
            const div = w.divisions[c]?.find((d) => d.id === cmd.divisionId);
            if (div) delete div.occupyZoneId;
            releaseFromPlan(w, c, [cmd.divisionId]);
            const result = whole
              ? occupyZone(w, c, [cmd.divisionId], cmd.targetZoneId)
              : moveDivision(w, c, cmd.divisionId, cmd.targetZoneId, Boolean(cmd.airdrop), cmd.targetTileId);
            why = result.reasonAr ?? why;
            return result.ok;
          },
          () => why,
        );
      }
        break;
      case 'occupyZone': {
        let why = 'تعذر احتلال المنطقة.';
        attempt(
          'OCCUPY_REJECTED',
          () => {
            releaseFromPlan(w, c, cmd.divisionIds);
            const result = occupyZone(w, c, cmd.divisionIds, cmd.zoneId);
            why = result.reasonAr ?? why;
            return result.ok;
          },
          () => why,
        );
        break;
      }
      case 'setFrontPlan':
      case 'startFrontPlan':
      case 'pauseFrontPlan':
      case 'deleteFrontPlan': {
        const result =
          cmd.type === 'setFrontPlan'
            ? setFrontPlan(w, c, cmd)
            : cmd.type === 'startFrontPlan'
              ? startFrontPlan(w, c, cmd.planId)
              : cmd.type === 'pauseFrontPlan'
                ? pauseFrontPlan(w, c, cmd.planId)
                : deleteFrontPlan(w, c, cmd.planId);
        if (!result.ok) refuse(w, c, 'FRONT_PLAN_REFUSED', result.reasonAr ?? GENERIC);
        break;
      }
      case 'acceptCeasefire':
      case 'refuseCeasefire':
        attempt(
          'NO_CEASEFIRE_OFFER',
          () => answerCeasefireOffer(w, c, cmd.warId, cmd.type === 'acceptCeasefire'),
          () => 'لا يوجد عرض وقف إطلاق نار قائم في هذه الحرب.',
        );
        break;
      case 'requestAutonomy': {
        const answer = requestAutonomy(w, c);
        if (!answer.ok) refuse(w, c, 'AUTONOMY_REFUSED', answer.reasonAr ?? GENERIC);
        break;
      }
      case 'declareIndependence': {
        const why = independenceBlockAr(w, c);
        attempt('INDEPENDENCE_REFUSED', () => declareIndependence(w, c), () => why ?? GENERIC);
        break;
      }
      case 'releaseSubject':
        attempt(
          'RELEASE_REFUSED',
          () => overlordOf(w, cmd.subject) === c && freeSubject(w, cmd.subject, 'released'),
          () => 'هذه الدولة ليست تابعة لك.',
        );
        break;
      case 'supportIndependence': {
        const answer = supportIndependence(w, c, cmd.subject);
        if (!answer.ok) refuse(w, c, 'SUPPORT_REFUSED', answer.reasonAr ?? GENERIC);
        break;
      }
      case 'transportDivisions':
        {
          let why = 'تعذر نقل الفرق بحرًا.';
          attempt(
            'TRANSPORT_REJECTED',
            () => {
              const ids = Array.isArray(cmd.divisionIds) ? cmd.divisionIds.filter(Number.isInteger) : [];
              const result = transportDivisions(w, c, ids, String(cmd.portZoneId));
              if (result.ok) releaseFromPlan(w, c, ids);
              else why = result.reasonAr ?? why;
              return result.ok;
            },
            () => why,
          );
        }
        break;
      case 'assignFrontline':
        attempt(
          'FRONT_REJECTED',
          () => valid(w, cmd.targetCountry) && assignFrontline(w, c, cmd.targetCountry, cmd.generalId, cmd.divisionIds),
          () => (valid(w, cmd.targetCountry) ? 'تعذر رسم الجبهة: لا توجد فرق يمكنها الانتشار.' : INVALID_TARGET),
        );
        break;
      case 'deployFleet':
        attempt('FLEET_REJECTED', () => deployFleet(w, c, cmd.seaZoneId, cmd.warships, cmd.transportShips, cmd.mission, cmd.nameAr), () => 'تعذر تشكيل الأسطول.');
        break;
      case 'setFleetMission':
        attempt('FLEET_UPDATE_REJECTED', () => setFleetMission(w, c, cmd.fleetId, cmd.mission, cmd.seaZoneId, cmd.seaTileId), () => 'تعذر تحديث الأسطول.');
        break;
      case 'purchaseConvoys':
        attempt('CONVOY_REJECTED', () => purchaseMerchantConvoys(w, c, cmd.amount), () => isCoastalCountry(w.ids[c]) ? noFunds(w, c) : 'دولتك غير ساحلية: لا يمكنها شراء سفن تجارية.');
        break;
      case 'assignAirMission':
        attempt('AIR_ASSIGN_REJECTED', () => assignAirMission(w, c, cmd.targetZoneId, cmd.mission, cmd.fighters, cmd.casBombers), () => 'تعذر إرسال السرب الجوي.');
        break;
      case 'enactGovDecision': {
        const answer = enactGovDecision(w, c, cmd.decisionId);
        if (!answer.ok) refuse(w, c, 'GOV_DECISION_REFUSED', answer.reasonAr ?? GENERIC);
        break;
      }
      case 'takeLoan':
      case 'repayLoan': {
        const answer = (cmd.type === 'takeLoan' ? takeLoan : repayLoan)(w, c, cmd.amountB);
        if (!answer.ok) refuse(w, c, 'LOAN_REFUSED', answer.reasonAr ?? GENERIC);
        break;
      }
      case 'startResearch':
      case 'cancelResearch': {
        const answer = (cmd.type === 'startResearch' ? startResearch : cancelResearch)(w, c, cmd.itemId);
        if (!answer.ok) refuse(w, c, 'RESEARCH_REFUSED', answer.reasonAr);
        break;
      }
      case 'setVictoryConditions':
        if (typeof cmd.enabled === 'boolean') setVictoryConditions(w, cmd.enabled);
        else refuse(w, c, 'VICTORY_SETTING_REFUSED', 'قيمة غير صالحة لشروط الفوز.');
        break;
      case 'setScholarships': {
        const answer = setScholarships(w, c, cmd.level);
        if (!answer.ok) refuse(w, c, 'RESEARCH_REFUSED', answer.reasonAr);
        break;
      }
      case 'recallAirMission':
        attempt('AIR_RECALL_REJECTED', () => recallAirMission(w, c, cmd.assignmentId), () => 'تعذر استدعاء السرب.');
        break;
    }
  }
}
