import * as act from './actions';
import { evaluateNemesis } from './ai/nemesis';
import { assignAirMission, recallAirMission } from './air';
import { proposeBlocMotion } from './blocs';
import { upgradeCompany } from './companies';
import { cancelBuilding, getQueueBuildingQuote, orderBuilding } from './construction';
import {
  deescalateCrisis,
  setDeterrenceDoctrine,
  signalDeterrence,
  stockpileStrategicMunitions,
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
} from './divisions';
import { purchaseEquipmentFromTreasury } from './equipment';
import {
  assignDivisionToGeneral,
  recruitGeneral,
  selectOfficerTrait,
} from './generals';
import { saveCustomTankDesign, startIndustryUpgrade } from './industry';
import { setConscriptionLaw } from './manpower';
import { dismissMercenaryContract, hireMercenaryContract } from './mercenaries';
import { deployFleet, purchaseMerchantConvoys, setFleetMission } from './naval';
import { lootZone, scorchedEarth } from './occupation';
import {
  finalizePeaceConference,
  passPeaceConference,
  submitPeaceDemand,
} from './peaceConference';
import { resolveNewspaperChoice } from './pulse';
import { launchCyberOperation } from './shadowWar';
import { cancelResourceTrade, createResourceTrade } from './strategicResources';
import { assignFrontline, moveDivision } from './theater';
import {
  buyArmsPackage,
  launchForeignInvestment,
  listCustomTankForExport,
  unlistCustomTankForExport,
} from './tradeInfluence';
import type { WorldState } from './types';
import { lobbyP5Veto, proposeUnscResolution } from './unsc';

const valid = (w: WorldState, c: number) => Number.isInteger(c) && c >= 0 && c < w.n;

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

    switch (cmd.type) {
      case 'setPolicy':
        act.setPolicies(w, c, {
          taxLevel: cmd.taxLevel,
          milSpendPct: cmd.milSpendPct,
          infraInvestment: cmd.infraInvestment,
          debtRepayment: cmd.debtRepayment,
          eduBudget: cmd.eduBudget,
          secBudget: cmd.secBudget,
          welfareBudget: cmd.welfareBudget,
        });
        break;
      case 'startFocus':
        act.startFocus(w, c, cmd.focusId);
        break;
      case 'stockpileAmmo':
        act.stockpileAmmo(w, c, cmd.kind);
        break;
      case 'improveRelations':
        if (valid(w, cmd.target)) act.improveRelations(w, c, cmd.target);
        break;
      case 'formAlliance':
        if (valid(w, cmd.target)) act.formAlliance(w, c, cmd.target);
        break;
      case 'breakAlliance':
        if (valid(w, cmd.target)) act.breakAlliance(w, c, cmd.target);
        break;
      case 'imposeSanctions':
        if (valid(w, cmd.target)) act.imposeSanctions(w, c, cmd.target);
        break;
      case 'liftSanctions':
        if (valid(w, cmd.target)) act.liftSanctions(w, c, cmd.target);
        break;
      case 'declareWar':
        if (valid(w, cmd.target)) {
          declareWarWithCasusBelli(w, c, cmd.target, {
            allowSurprise: cmd.allowSurprise,
            casusBelliId: cmd.casusBelliId,
            intensity: 0.8,
          });
        }
        break;
      case 'justifyCasusBelli':
        if (valid(w, cmd.target)) startCasusBelliJustification(w, c, cmd.target, cmd.cbType);
        break;
      case 'cancelCasusBelli':
        cancelCasusBelli(w, c, cmd.cbId);
        break;
      case 'issueGuarantee':
        if (valid(w, cmd.target)) issueDefensiveGuarantee(w, c, cmd.target);
        break;
      case 'revokeGuarantee':
        if (valid(w, cmd.target)) revokeDefensiveGuarantee(w, c, cmd.target);
        break;
      case 'submitPeaceDemand':
        submitPeaceDemand(w, cmd.conferenceId, c, cmd.demand);
        break;
      case 'passPeaceConference':
        passPeaceConference(w, cmd.conferenceId, c);
        break;
      case 'finalizePeaceConference':
        finalizePeaceConference(w, cmd.conferenceId);
        break;
      case 'lootZone':
        lootZone(w, c, cmd.zoneId);
        break;
      case 'scorchedEarth':
        scorchedEarth(w, c, cmd.zoneId);
        break;
      case 'hireMercenary':
        hireMercenaryContract(w, c, cmd.contractType);
        break;
      case 'dismissMercenary':
        dismissMercenaryContract(w, c, cmd.contractId, 'dismissed');
        break;
      case 'proposePeace':
        if (valid(w, cmd.target)) act.proposePeace(w, c, cmd.target);
        break;
      case 'upgradeIndustry':
        startIndustryUpgrade(w, c);
        break;
      case 'saveTankDesign':
        saveCustomTankDesign(w, c, cmd.design);
        break;
      case 'proposeUnscResolution':
        if (valid(w, cmd.target)) proposeUnscResolution(w, c, cmd.target, cmd.resolutionType);
        break;
      case 'lobbyP5Veto':
        if (valid(w, cmd.p5Country)) lobbyP5Veto(w, c, cmd.p5Country);
        break;
      case 'resolveNewspaperChoice':
        resolveNewspaperChoice(w, c, cmd.eventId, cmd.choiceId);
        break;
      case 'enableFreeplay':
        w.freeplayMode = true;
        break;
      case 'investForeign':
        if (valid(w, cmd.target)) launchForeignInvestment(w, c, cmd.target, cmd.projectType);
        break;
      case 'buyArmsPackage':
        buyArmsPackage(w, c, cmd.packageId);
        break;
      case 'listCustomTankExport':
        listCustomTankForExport(w, c, cmd.priceBillions);
        break;
      case 'unlistCustomTankExport':
        unlistCustomTankForExport(w, c);
        break;
      case 'proposeBlocMotion':
        proposeBlocMotion(w, c, cmd.blocId, cmd.motion, cmd.target ?? -1);
        break;
      case 'launchCyberOp':
        if (valid(w, cmd.target)) {
          launchCyberOperation(w, c, cmd.target, cmd.opType, cmd.falseFlagTarget ?? -1);
        }
        break;
      case 'setDeterrenceDoctrine':
        setDeterrenceDoctrine(w, c, cmd.doctrine);
        break;
      case 'stockpileStrategicMunitions':
        stockpileStrategicMunitions(w, c);
        break;
      case 'signalDeterrence':
        if (valid(w, cmd.target)) signalDeterrence(w, c, cmd.target);
        break;
      case 'deescalateCrisis':
        deescalateCrisis(w, c, valid(w, cmd.target) ? cmd.target : -1);
        break;
      case 'createResourceTrade':
        if (valid(w, cmd.exporter)) createResourceTrade(w, c, cmd.exporter, cmd.resource, cmd.amount);
        break;
      case 'cancelResourceTrade':
        cancelResourceTrade(w, c, cmd.contractId);
        break;
      case 'queueBuilding':
        if (orderBuilding(w, c, cmd.buildingType, { max: cmd.max, toTop: cmd.toTop }).length === 0) {
          w.lastCommandError = {
            code: 'BUILD_REJECTED',
            messageAr: getQueueBuildingQuote(w, c, cmd.buildingType).reasonAr ?? 'تعذر إضافة المشروع إلى الطابور',
            day: w.day,
            countryIndex: c,
          };
        }
        break;
      case 'cancelBuilding':
        cancelBuilding(w, c, cmd.itemId);
        break;
      case 'upgradeCompany':
        upgradeCompany(w, c, cmd.sector);
        break;
      case 'setConscriptionLaw':
        setConscriptionLaw(w, c, cmd.law);
        break;
      case 'purchaseEquipment':
        purchaseEquipmentFromTreasury(w, c, cmd.equipmentType, cmd.amount);
        break;
      case 'saveDivisionTemplate':
        saveDivisionTemplate(w, c, cmd.template);
        break;
      case 'queueDivisionTraining':
        queueDivisionTraining(w, c, cmd.templateId, cmd.nameAr);
        break;
      case 'cancelDivisionTraining':
        cancelDivisionTraining(w, c, cmd.orderId);
        break;
      case 'disbandDivision':
        disbandDivision(w, c, cmd.divisionId);
        break;
      case 'assignDivisionToGeneral':
        assignDivisionToGeneral(w, c, cmd.divisionId, cmd.generalId);
        break;
      case 'selectOfficerTrait':
        selectOfficerTrait(w, c, cmd.officerId, cmd.trait);
        break;
      case 'recruitGeneral':
        recruitGeneral(w, c, cmd.nameAr);
        break;
      case 'moveDivision':
        moveDivision(w, c, cmd.divisionId, cmd.targetZoneId, Boolean(cmd.airdrop));
        break;
      case 'assignFrontline':
        if (valid(w, cmd.targetCountry)) {
          assignFrontline(w, c, cmd.targetCountry, cmd.generalId, cmd.divisionIds);
        }
        break;
      case 'deployFleet':
        deployFleet(w, c, cmd.seaZoneId, cmd.warships, cmd.transportShips, cmd.mission, cmd.nameAr);
        break;
      case 'setFleetMission':
        setFleetMission(w, c, cmd.fleetId, cmd.mission, cmd.seaZoneId);
        break;
      case 'purchaseConvoys':
        purchaseMerchantConvoys(w, c, cmd.amount);
        break;
      case 'assignAirMission':
        assignAirMission(w, c, cmd.targetZoneId, cmd.mission, cmd.fighters, cmd.casBombers);
        break;
      case 'recallAirMission':
        recallAirMission(w, c, cmd.assignmentId);
        break;
    }
  }
}
