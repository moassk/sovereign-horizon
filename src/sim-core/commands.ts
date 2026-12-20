import * as act from './actions';
import { evaluateNemesis } from './ai/nemesis';
import { proposeBlocMotion } from './blocs';
import { upgradeCompany } from './companies';
import { cancelBuilding, queueBuilding } from './construction';
import {
  deescalateCrisis,
  setDeterrenceDoctrine,
  signalDeterrence,
  stockpileStrategicMunitions,
} from './deterrence';
import { saveCustomTankDesign, startIndustryUpgrade } from './industry';
import { resolveNewspaperChoice } from './pulse';
import { launchCyberOperation } from './shadowWar';
import { cancelResourceTrade, createResourceTrade } from './strategicResources';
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
      case 'assignCommander':
        act.assignCommander(w, c, cmd.commanderId);
        break;
      case 'recruitForce':
        act.recruitForcePackage(w, c, cmd.packageIndex, cmd.amount);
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
        if (valid(w, cmd.target)) act.startWar(w, c, cmd.target, [], 0.8);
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
        queueBuilding(w, c, cmd.buildingType);
        break;
      case 'cancelBuilding':
        cancelBuilding(w, c, cmd.itemId);
        break;
      case 'upgradeCompany':
        upgradeCompany(w, c, cmd.sector);
        break;
    }
  }
}
