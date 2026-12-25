import { useEffect, useMemo, useState } from 'react';
import { ProductionLines } from './ProductionLines';
import { PRODUCTION_AR, MILITARY_TAB_AR } from '../i18n/ar';
import { deliveryDays, IMPORT_PREMIUM } from '../sim-core/imports';
import { TerrainReadiness } from './TerrainReadiness';
import { decisionModifiers } from '../sim-core/decisionModifiers';
import {
  Anchor,
  Award,
  Crosshair,
  Flame,
  Package,
  Plane,
  Radiation,
  Shield,
  ShieldAlert,
  Swords,
  Users,
} from 'lucide-react';
import { TankSvg } from '../assets/units/TankSvg';
import {
  AirRoleIconSvg,
  DivisionIconSvg,
  FighterJetSvg,
  getTechEraYear,
  NavalRoleIconSvg,
  UnitSprite,
  WarshipSvg,
} from '../map/unitSprites';
import { COUNTRIES, getCountryProfile } from '../data';
import { AIR_WINGS_AR, countryNameAr, DIVISION_DESIGNER_AR, FLEETS_AR, PLAIN_LABEL_AR, PURCHASE_UI_AR } from '../i18n/ar';
import {
  CONSCRIPTION_LAW_DEFS,
  DETERRENCE_DOCTRINES,
  DETERRENCE_DOCTRINE_LABELS_AR,
  EQUIPMENT_DEFS,
  getPurchaseCostB,
  ESCALATION_STAGE_LABELS_AR,
  MIN_AIRBASE_CAPACITY,
  SEA_ZONES,
  SEA_ZONE_DEFS,
  computeMaxManpowerForLaw,
  getCountryStrategicZones,
  getStrategicZoneById,
  primarySeaZoneForCountry,
  type AirMissionType,
  type ConscriptionLawId,
  type DeterrenceDoctrine,
  type EquipmentType,
  type NavalMissionType,
  type SeaZoneId,
} from '../sim-core';
import {
  DivisionDesignerModal,
  DivisionDesignerPanel,
  MilitaryHoverCard,
  fmtNum,
  type HoverTooltipInfo,
} from './DivisionDesignerModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { deterrenceSignalAction, type PendingAction } from './confirmActions';
import { AirAndNavalSection } from './panels/AirAndNavalSection';
import { ConscriptionSection } from './panels/ConscriptionSection';
import { DefenseIndustrySection } from './panels/DefenseIndustrySection';
import { GeneralsSection, MercenariesSection } from './panels/GeneralsAndMercsSection';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

export type MilitaryViewMode = 'all' | 'production' | 'recruitment' | 'stockpile' | 'commanders';

interface MilitaryTabProps {
  countryIndex: number;
  isPlayer: boolean;
  /** When set, shows only the requested side-panel view instead of the 4-tab window. */
  view?: MilitaryViewMode;
}

type MilSubTab = 'manpower' | 'designer' | 'generals' | 'mercenaries';

function EquipmentUnitIcon({ type }: { type: EquipmentType }) {
  if (type === 'infantryGear') return <span className="inline-flex shrink-0 text-sky-300"><DivisionIconSvg kind="infantry" className="h-3.5 w-5" /></span>;
  if (type === 'armor') return <span className="inline-flex shrink-0 text-gold"><DivisionIconSvg kind="armor" className="h-3.5 w-5" /></span>;
  if (type === 'artillery') return <span className="inline-flex shrink-0 text-rose-400"><DivisionIconSvg kind="artillery" className="h-3.5 w-5" /></span>;
  if (type === 'fighters') return <span className="inline-flex shrink-0 text-sky-300"><AirRoleIconSvg kind="fighter" className="h-3.5 w-3.5" /></span>;
  if (type === 'casBombers') return <span className="inline-flex shrink-0 text-tension-amber"><AirRoleIconSvg kind="cas" className="h-3.5 w-3.5" /></span>;
  if (type === 'warships') return <span className="inline-flex shrink-0 text-cyan-300"><NavalRoleIconSvg kind="warship" className="h-3.5 w-5" /></span>;
  if (type === 'transportShips') return <span className="inline-flex shrink-0 text-sky-300"><NavalRoleIconSvg kind="transport" className="h-3.5 w-5" /></span>;
  return <Package size={12} className="shrink-0 text-emerald-400" />;
}

export function MilitaryTab({ countryIndex, isPlayer, view = 'all' }: MilitaryTabProps) {
  const fields = useSimStore((s) => s.fields);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const mercenaryContracts = useSimStore((s) => s.mercenaryContracts);
  const airAssignments = useSimStore((s) => s.airAssignments);
  const fleets = useSimStore((s) => s.fleets);
  const wars = useSimStore((s) => s.wars);
  const worldTension = useSimStore((s) => s.worldTension);
  const nemesis = useSimStore((s) => s.nemesis);
  const playerRelations = useSimStore((s) => s.playerRelations);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const setTankCustomizerOpen = useSimStore((s) => s.setTankCustomizerOpen);

  void dataVersion;
  const detail = isPlayer ? playerDetail : selectedDetail;
  const def = COUNTRIES[countryIndex];
  const profile = getCountryProfile(def.countryId);

  const [subTab, setSubTab] = useState<MilSubTab>('manpower');
  const [hoverInfo, setHoverInfo] = useState<HoverTooltipInfo | null>(null);
  const [designerOpen, setDesignerOpen] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);

  // Air Wings Assignment UI state (P3.1)
  const ownZones = useMemo(() => getCountryStrategicZones(countryIndex), [countryIndex]);
  const warEnemyZones = useMemo(() => {
    const enemySet = new Set<number>();
    for (const war of wars) {
      if (war.attacker === countryIndex) enemySet.add(war.defender);
      else if (war.defender === countryIndex) enemySet.add(war.attacker);
    }
    const zones: Array<{ id: string; nameAr: string }> = [];
    for (const enemyIdx of enemySet) {
      const cName = countryNameAr(enemyIdx);
      for (const z of getCountryStrategicZones(enemyIdx)) {
        zones.push({ id: z.id, nameAr: `${z.nameAr} (${cName})` });
      }
    }
    return zones;
  }, [wars, countryIndex]);

  const [airMission, setAirMission] = useState<AirMissionType>('airSuperiority');
  const [airTargetZoneId, setAirTargetZoneId] = useState<string>('');
  const [airCount, setAirCount] = useState<number>(20);

  useEffect(() => {
    setAirTargetZoneId(ownZones[0]?.id ?? SEA_ZONES[0]);
  }, [countryIndex, ownZones]);

  const countryAirAssignments = useMemo(
    () => airAssignments.filter((a) => a.countryIndex === countryIndex),
    [airAssignments, countryIndex],
  );
  const assignedFighters = countryAirAssignments.reduce((s, a) => s + a.fighters, 0);
  const assignedCas = countryAirAssignments.reduce((s, a) => s + a.casBombers, 0);
  const assignedAirTotal = assignedFighters + assignedCas;
  const airbaseCapacity = detail?.airbaseCapacity ?? MIN_AIRBASE_CAPACITY;
  const stockFighters = Math.floor(detail?.equipmentStockpile?.fighters ?? 0);
  const stockCas = Math.floor(detail?.equipmentStockpile?.casBombers ?? 0);
  const existingAirTarget = countryAirAssignments.find(
    (a) => a.targetZoneId === airTargetZoneId && a.mission === airMission,
  );
  const availFightersForMission = Math.max(
    0,
    stockFighters - (assignedFighters - (existingAirTarget?.fighters ?? 0)),
  );
  const availCasForMission = Math.max(
    0,
    stockCas - (assignedCas - (existingAirTarget?.casBombers ?? 0)),
  );
  const availAirCapForMission = Math.max(
    0,
    airbaseCapacity - (assignedAirTotal - (existingAirTarget?.fighters ?? 0) - (existingAirTarget?.casBombers ?? 0)),
  );
  const availAircraftForMission =
    airMission === 'airSuperiority' ? availFightersForMission : availCasForMission;
  const maxAssignableAir = Math.min(availAircraftForMission, availAirCapForMission);

  const resolveAirZoneName = (zoneId: string): string => {
    const land = getStrategicZoneById(zoneId);
    if (land) return land.nameAr;
    const sea = SEA_ZONE_DEFS[zoneId as SeaZoneId];
    if (sea) return sea.nameAr;
    return zoneId;
  };

  const handleAssignAirWing = () => {
    if (!isPlayer || !airTargetZoneId || maxAssignableAir <= 0) return;
    const count = Math.max(1, Math.min(maxAssignableAir, Math.floor(airCount) || 1));
    const fighters = airMission === 'airSuperiority' ? count : 0;
    const casBombers = airMission === 'cas' ? count : 0;
    const missionLabel =
      airMission === 'airSuperiority'
        ? AIR_WINGS_AR.missionAirSuperiorityShort
        : AIR_WINGS_AR.missionCasShort;
    sendCommand(
      {
        type: 'assignAirMission',
        country: countryIndex,
        targetZoneId: airTargetZoneId,
        mission: airMission,
        fighters,
        casBombers,
      },
      AIR_WINGS_AR.assignedToast(missionLabel, resolveAirZoneName(airTargetZoneId), count),
    );
  };

  const handleRecallAirWing = (assignmentId: number, targetZoneId: string) => {
    if (!isPlayer) return;
    sendCommand(
      {
        type: 'recallAirMission',
        country: countryIndex,
        assignmentId,
      },
      AIR_WINGS_AR.recalledToast(resolveAirZoneName(targetZoneId)),
    );
  };

  // Naval Fleets UI state (P3.2)
  const isCoastal = detail ? detail.isCoastal : true;
  const countryFleets = useMemo(
    () => fleets.filter((f) => f.countryIndex === countryIndex),
    [fleets, countryIndex],
  );
  const deployedWarships = countryFleets.reduce((s, f) => s + f.warships, 0);
  const deployedTransports = countryFleets.reduce((s, f) => s + f.transportShips, 0);
  const availFleetWarships = Math.max(0, Math.floor(detail?.equipmentStockpile?.warships ?? 0) - deployedWarships);
  const availFleetTransports = Math.max(
    0,
    Math.floor(detail?.equipmentStockpile?.transportShips ?? 0) - deployedTransports,
  );
  const [fleetSeaZoneId, setFleetSeaZoneId] = useState<SeaZoneId>(() =>
    primarySeaZoneForCountry(def.countryId, def.geoRegion),
  );
  const [fleetMission, setFleetMission] = useState<NavalMissionType>('supremacy');
  const [fleetWarshipsReq, setFleetWarshipsReq] = useState<number>(4);
  const [fleetTransportsReq, setFleetTransportsReq] = useState<number>(2);

  useEffect(() => {
    setFleetSeaZoneId(primarySeaZoneForCountry(def.countryId, def.geoRegion));
  }, [countryIndex, def.countryId, def.geoRegion]);

  const canDeployFleet = isPlayer && isCoastal && (availFleetWarships > 0 || availFleetTransports > 0);

  const handleDeployFleet = () => {
    if (!canDeployFleet) return;
    const warships = Math.max(0, Math.min(availFleetWarships, Math.floor(fleetWarshipsReq) || 0));
    const transportShips = Math.max(0, Math.min(availFleetTransports, Math.floor(fleetTransportsReq) || 0));
    if (warships <= 0 && transportShips <= 0) return;
    sendCommand(
      {
        type: 'deployFleet',
        country: countryIndex,
        seaZoneId: fleetSeaZoneId,
        warships,
        transportShips,
        mission: fleetMission,
      },
      FLEETS_AR.deployedToast(SEA_ZONE_DEFS[fleetSeaZoneId].nameAr),
    );
  };

  const handleUpdateFleet = (
    fleetId: number,
    fleetName: string,
    mission: NavalMissionType,
    seaZoneId: SeaZoneId,
    zoneChanged: boolean,
  ) => {
    if (!isPlayer) return;
    sendCommand(
      {
        type: 'setFleetMission',
        country: countryIndex,
        fleetId,
        mission,
        seaZoneId,
      },
      zoneChanged
        ? FLEETS_AR.movedToast(fleetName, SEA_ZONE_DEFS[seaZoneId].nameAr)
        : FLEETS_AR.missionUpdatedToast(fleetName, FLEETS_AR.missions[mission]),
    );
  };

  const industryLevel = detail?.industryLevel ?? profile.initialIndustryLevel;
  const techEraYear = getTechEraYear(industryLevel);

  // Core country stats
  const popM = def.populationM;
  const pp = Math.floor(fields.politicalPower[countryIndex] ?? 0);
  const missiles = Math.round(fields.missiles[countryIndex]);
  const drones = Math.round(fields.drones[countryIndex]);
  const interceptors = Math.round(fields.interceptors[countryIndex]);
  const strategicMunitions = Math.round(fields.strategicMunitions[countryIndex] ?? 0);
  const weariness = Math.round(fields.warWeariness[countryIndex]);
  const doctrine: DeterrenceDoctrine = detail?.deterrenceDoctrine ?? 'CONVENTIONAL_ONLY';
  const escalation = detail?.escalationLevel ?? 0;
  const signalTarget = !isPlayer
    ? countryIndex
    : nemesis.rivalIndex >= 0
      ? nemesis.rivalIndex
      : -1;
  // Mirrors the engine's rule; a signal it would ignore must not look available.
  const canSignal =
    signalTarget >= 0 &&
    signalTarget !== playerCountry &&
    !(detail?.allies.includes(signalTarget) ?? false) &&
    ((playerRelations[signalTarget] ?? 0) < -20 ||
      worldTension >= 45 ||
      wars.some(
        (w) =>
          (w.attacker === playerCountry && w.defender === signalTarget) ||
          (w.defender === playerCountry && w.attacker === signalTarget),
      ));

  const quote = detail?.industryQuote;
  const activeTank = detail?.customTank ?? profile.defaultTankVisual;
  const leverage = detail?.armsLeverage;

  // Manpower & Equipment
  const conscriptionLaw: ConscriptionLawId = detail?.conscriptionLaw ?? 'volunteer';
  const manpowerPool = Math.round(detail?.manpowerPool ?? 0);
  const manpowerMax = Math.max(1, Math.round(detail?.manpowerMax ?? computeMaxManpowerForLaw(popM, conscriptionLaw)));
  const manpowerUsed = Math.round(detail?.manpowerUsed ?? 0);

  const eq = detail?.equipmentStockpile;
  const eqProd = detail?.equipmentWeeklyProd;
  const merchantConvoys = detail?.merchantConvoys ?? 0;

  // Divisions & Training Queue
  const divisions = detail?.divisions ?? [];
  const unassignedDivisions = divisions.filter((d) => d.generalId === null);

  // Command Hierarchy
  const fieldMarshal = detail?.fieldMarshal ?? null;
  const generals = detail?.generals ?? [];

  const handleStockpile = (kind: 'missiles' | 'drones' | 'interceptors', label: string) => {
    sendCommand(
      { type: 'stockpileAmmo', country: countryIndex, kind },
      `تم تعزيز مخزون ${label}`,
    );
  };

  const handleUpgradeIndustry = () => {
    sendCommand(
      { type: 'upgradeIndustry', country: countryIndex },
      `بدء ترقية الصناعة الدفاعية إلى ${PLAIN_LABEL_AR.level(quote?.nextLevel ?? industryLevel + 1)}`,
    );
  };

  const handleSetConscription = (law: ConscriptionLawId) => {
    sendCommand(
      { type: 'setConscriptionLaw', country: countryIndex, law },
      `تم تفعيل قانون التجنيد: ${CONSCRIPTION_LAW_DEFS[law].nameAr}`,
    );
  };

  const handleBuyEquipment = (equipmentType: EquipmentType, amount: number) => {
    sendCommand(
      { type: 'purchaseEquipment', country: countryIndex, equipmentType, amount },
      PRODUCTION_AR.ordered(amount, EQUIPMENT_DEFS[equipmentType].nameAr),
    );
  };

  const equipmentGroups: Array<{
    id: string;
    titleAr: string;
    icon: React.ReactNode;
    items: Array<{ type: EquipmentType; shortAr: string; buyBatch: number }>;
    extraMerchant?: boolean;
  }> = [
    {
      id: 'land',
      titleAr: 'برّي',
      icon: <Shield size={13} className="text-amber-400" />,
      items: [
        { type: 'infantryGear', shortAr: 'مشاة', buyBatch: 400 },
        { type: 'armor', shortAr: 'مدرعات', buyBatch: 50 },
        { type: 'artillery', shortAr: 'مدفعية', buyBatch: 40 },
        { type: 'supportGear', shortAr: 'دعم', buyBatch: 100 },
        { type: 'antiTank', shortAr: 'مضاد دروع', buyBatch: 60 },
        { type: 'antiAir', shortAr: 'مضاد طائرات', buyBatch: 30 },
      ],
    },
    {
      id: 'naval',
      titleAr: 'بحري',
      icon: <Anchor size={13} className="text-cyan-400" />,
      items: [
        { type: 'warships', shortAr: 'سفن حربية', buyBatch: 2 },
        { type: 'transportShips', shortAr: 'سفن نقل', buyBatch: 4 },
      ],
      extraMerchant: true,
    },
    {
      id: 'air',
      titleAr: 'جوي',
      icon: <Plane size={13} className="text-sky-400" />,
      items: [
        { type: 'fighters', shortAr: 'مقاتلات', buyBatch: 10 },
        { type: 'casBombers', shortAr: 'قاذفات دعم جوي', buyBatch: 8 },
        { type: 'transportPlanes', shortAr: 'طائرات نقل', buyBatch: 5 },
        { type: 'multirole', shortAr: 'متعددة المهام', buyBatch: 6 },
        { type: 'attackHeli', shortAr: 'مروحيات هجومية', buyBatch: 8 },
        { type: 'transportHeli', shortAr: 'مروحيات نقل', buyBatch: 8 },
      ],
    },
  ];

  const showConscription = view === 'recruitment' || (view === 'all' && subTab === 'manpower');
  const showProduction = view === 'production' || (view === 'all' && subTab === 'manpower');
  const showStockpile = view === 'stockpile' || (view === 'all' && subTab === 'manpower');
  const showDesigner = view === 'recruitment' || (view === 'all' && subTab === 'designer');
  const showGenerals = view === 'commanders' || (view === 'all' && subTab === 'generals');
  const showMercenaries = view === 'recruitment' || (view === 'all' && subTab === 'mercenaries');

  return (
    <div className="space-y-3" dir="rtl">
      {/* Power & Weariness Header */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="text-[11px] text-slate-400">مؤشر القوة القتالية</div>
          <div className="mt-0.5 text-base font-bold text-sky-300">{detail?.militaryPower ?? '—'}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="text-[11px] text-slate-400">إنهاك الحرب</div>
          <div className={`mt-0.5 text-base font-bold ${weariness > 35 ? 'text-rose-400' : 'text-emerald-400'}`}><Bidi>
            {weariness}%
          </Bidi></div>
        </div>
      </div>

      {/* 4 Internal Sub-Tabs (hidden when hosted inside a dedicated side panel) */}
      {view === 'all' && (
        <div className="sticky -top-5 z-20 grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
          {(
            [
              ['manpower', MILITARY_TAB_AR.forces, <Users key="i" size={12} />],
              ['designer', 'المصمّم', <Swords key="i" size={12} />],
              ['generals', 'الجنرالات', <Award key="i" size={12} />],
              ['mercenaries', 'المرتزقة', <ShieldAlert key="i" size={12} />],
            ] as const
          ).map(([id, label, icon]) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSubTab(id);
                  setHoverInfo(null);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? 'border border-sky-400/50 bg-sky-500/20 text-sky-100 shadow-sm'
                    : 'border border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                {icon}
                <span className="truncate leading-tight"><Bidi>{label}</Bidi></span>
              </button>
            );
          })}
        </div>
      )}

      {/* ==================== MANPOWER, PRODUCTION & STOCKPILE ==================== */}
      {(showConscription || showProduction || showStockpile) && (
        <div className={view === 'all' ? 'gap-3 space-y-3 lg:columns-2 [&>*]:break-inside-avoid' : 'space-y-3'}>
          {showConscription && (
            <ConscriptionSection
              conscriptionLaw={conscriptionLaw}
              manpowerPool={manpowerPool}
              manpowerUsed={manpowerUsed}
              manpowerMax={manpowerMax}
              popM={popM}
              pp={pp}
              isPlayer={isPlayer}
              onSelectLaw={handleSetConscription}
            />
          )}

          {showProduction && isPlayer && <ProductionLines />}
          {showStockpile && isPlayer && <TerrainReadiness />}

          {/* Categorized Equipment Stockpile */}
          {showStockpile && (
          <section className="space-y-2.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <Package size={14} className="text-amber-400" />
              <span>مخزون المعدات والإنتاج الأسبوعي</span>
            </div>
            <p className="text-[11px] leading-snug text-slate-400"><Bidi>{PURCHASE_UI_AR.hint}</Bidi></p>

            {equipmentGroups.map((group) => (
              <div key={group.id} className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
                  {group.icon}
                  <span>{group.titleAr}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {group.items.map(({ type, shortAr, buyBatch }) => {
                    const count = eq?.[type] ?? 0;
                    const weekly = eqProd?.[type] ?? 0;
                    const isNaval = EQUIPMENT_DEFS[type].isNaval;
                    const blockedLandlocked = isNaval && detail && !detail.isCoastal;
                    return (
                      <div
                        key={type}
                        className="flex flex-col justify-between rounded-lg border border-border bg-panel/85 p-2"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="flex min-w-0 items-center gap-1 text-[11px] font-bold text-slate-200">
                            <EquipmentUnitIcon type={type} />
                            <span className="truncate">{shortAr}</span>
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-emerald-400"><Bidi>
                            +{weekly.toFixed(1)} أسبوعيًا
                          </Bidi></span>
                        </div>
                        <div className="my-1 font-mono text-sm font-bold text-sky-300">
                          {fmtNum(count)}
                        </div>
                        {isPlayer && (
                          <button
                            type="button"
                            disabled={Boolean(blockedLandlocked)}
                            title={PURCHASE_UI_AR.title(deliveryDays(type))}
                            onClick={() => handleBuyEquipment(type, buyBatch)}
                            className="rounded border border-amber-500/35 bg-amber-500/12 py-0.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Bidi>
                              {blockedLandlocked
                                ? 'غير ساحلية'
                                : PURCHASE_UI_AR.buy(buyBatch, getPurchaseCostB(type, buyBatch, decisionModifiers(def.countryId, detail?.completedFocuses ?? []).procurementMul * IMPORT_PREMIUM))}
                            </Bidi>
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {group.extraMerchant && (
                    <>
                      <div className="col-span-2 flex items-center gap-2.5 rounded-lg border border-cyan-500/30 bg-[#070f1d] p-2">
                        <UnitSprite
                          src={`/assets/tech/warship_${techEraYear}.webp`}
                          alt={`الأسطول البحري جيل ${techEraYear}`}
                          className="h-14 w-24 shrink-0 rounded-md border border-cyan-500/30 object-cover"
                          fallback={<WarshipSvg className="h-10 w-20 shrink-0" />}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-cyan-200">
                              الأسطول البحري ({PLAIN_LABEL_AR.level(industryLevel)})
                            </span>
                            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
                              {techEraYear}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            يتطور مظهر القطع البحرية تلقائياً مع ترقية الصناعة الدفاعية.
                          </div>
                        </div>
                      </div>
                      <div className="col-span-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2">
                      <div>
                        <div className="text-[11px] font-bold text-slate-200">سفن تجارية (قوافل إمداد)</div>
                        <div className="font-mono text-sm font-bold text-cyan-300">
                          {fmtNum(merchantConvoys)}
                        </div>
                      </div>
                      {isPlayer && (
                        <button
                          type="button"
                          disabled={Boolean(detail && !detail.isCoastal)}
                          onClick={() => {
                            sendCommand(
                              { type: 'purchaseConvoys', country: countryIndex, amount: 5 },
                              'تم شراء +5 سفن تجارية',
                            );
                          }}
                          className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Bidi>{detail && !detail.isCoastal ? 'غير ساحلية' : 'شراء +5'}</Bidi>
                        </button>
                      )}
                    </div>
                    </>
                  )}
                </div>

                {group.id === 'land' && (
                  <div className="flex items-center gap-2.5 rounded-lg border border-amber-500/30 bg-[#070f1d] p-2">
                    <UnitSprite
                      src={`/assets/tech/tank_${techEraYear}.webp`}
                      alt={`الدبابة القتالية جيل ${techEraYear}`}
                      className="h-14 w-24 shrink-0 rounded-md border border-amber-500/30 object-cover"
                      fallback={<TankSvg config={activeTank} className="h-12 w-20 shrink-0" />}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-amber-200">
                          المدرعات الرئيسية ({PLAIN_LABEL_AR.level(industryLevel)})
                        </span>
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                          {techEraYear}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        يتطور طراز الدبابة القتالية تلقائياً مع ترقية الصناعة الدفاعية.
                      </div>
                    </div>
                  </div>
                )}

                {group.id === 'air' && (
                  <div className="flex items-center gap-2.5 rounded-lg border border-sky-500/30 bg-[#070f1d] p-2">
                    <UnitSprite
                      src={`/assets/tech/fighter_${techEraYear}.webp`}
                      alt={`المقاتلات الجوية جيل ${techEraYear}`}
                      className="h-14 w-24 shrink-0 rounded-md border border-sky-500/30 object-cover"
                      fallback={<FighterJetSvg className="h-10 w-20 shrink-0" />}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-sky-200">
                          أسطول المقاتلات ({PLAIN_LABEL_AR.level(industryLevel)})
                        </span>
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-sky-300">
                          {techEraYear}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        يتطور الجيل الجوي تلقائياً عبر 4 حقب (2000–2026) مع الصناعة الدفاعية.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </section>
          )}

          {showProduction && (
            <AirAndNavalSection
              isPlayer={isPlayer}
              isCoastal={isCoastal}
              airMission={airMission}
              setAirMission={setAirMission}
              airTargetZoneId={airTargetZoneId}
              setAirTargetZoneId={setAirTargetZoneId}
              airCount={airCount}
              setAirCount={setAirCount}
              ownZones={ownZones}
              warEnemyZones={warEnemyZones}
              assignedAirTotal={assignedAirTotal}
              airbaseCapacity={airbaseCapacity}
              availAircraftForMission={availAircraftForMission}
              availAirCapForMission={availAirCapForMission}
              maxAssignableAir={maxAssignableAir}
              countryAirAssignments={countryAirAssignments}
              resolveAirZoneName={resolveAirZoneName}
              handleAssignAirWing={handleAssignAirWing}
              handleRecallAirWing={handleRecallAirWing}
              countryFleets={countryFleets}
              availFleetWarships={availFleetWarships}
              availFleetTransports={availFleetTransports}
              fleetSeaZoneId={fleetSeaZoneId}
              setFleetSeaZoneId={setFleetSeaZoneId}
              fleetMission={fleetMission}
              setFleetMission={setFleetMission}
              fleetWarshipsReq={fleetWarshipsReq}
              setFleetWarshipsReq={setFleetWarshipsReq}
              fleetTransportsReq={fleetTransportsReq}
              setFleetTransportsReq={setFleetTransportsReq}
              canDeployFleet={canDeployFleet}
              handleDeployFleet={handleDeployFleet}
              handleUpdateFleet={handleUpdateFleet}
            />
          )}

          {/* Defense Industry (L0-L3) & Real Tank Showcase */}
          {showProduction && (
            <DefenseIndustrySection
              isPlayer={isPlayer}
              industryLevel={industryLevel}
              activeTank={activeTank}
              hasCustomTank={Boolean(detail?.customTank)}
              leverage={leverage}
              quote={quote}
              onOpenTankCustomizer={() => setTankCustomizerOpen(true)}
              onUpgradeIndustry={handleUpgradeIndustry}
            />
          )}

          {/* Ammo Economy L1 Stockpiles */}
          {showStockpile && (
          <section className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Crosshair size={14} className="text-amber-400" />
              <span>مخزون الذخائر الاستراتيجية</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['missiles', 'صواريخ', missiles, 'text-rose-300'],
                  ['drones', 'مسيّرات', drones, 'text-amber-300'],
                  ['interceptors', 'اعتراضية', interceptors, 'text-cyan-300'],
                ] as const
              ).map(([kind, label, qty, tone]) => (
                <div
                  key={kind}
                  className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-900/75 p-2 text-center"
                >
                  <div className="text-[11px] text-slate-400"><Bidi>{label}</Bidi></div>
                  <div className={`my-1 font-mono text-sm font-bold ${tone}`}>{qty}</div>
                  {isPlayer && (
                    <button
                      type="button"
                      onClick={() => handleStockpile(kind, label)}
                      className="rounded border border-amber-500/40 bg-amber-500/12 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25"
                    ><Bidi>
                      تخزين +
                    </Bidi></button>
                  )}
                </div>
              ))}
            </div>
          </section>
          )}

          {/* Strategic Munitions & Nuclear Deterrence */}
          {showProduction && (
          <section className="space-y-2 rounded-xl border border-rose-500/35 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-200">
                <Radiation size={14} className="text-rose-400" />
                <span>الذخائر الاستراتيجية والردع النووي</span>
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                  escalation >= 3
                    ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                    : escalation >= 2
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300'
                }`}
              >
                {ESCALATION_STAGE_LABELS_AR[escalation]} ({escalation}/4)
              </span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/65 p-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">احتياطي الذخائر الاستراتيجية</span>
                <strong
                  className={
                    strategicMunitions >= 50
                      ? 'text-emerald-300'
                      : strategicMunitions >= 25
                        ? 'text-amber-300'
                        : 'text-rose-400'
                  }
                ><Bidi>
                  {strategicMunitions}%
                </Bidi></strong>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all ${
                    strategicMunitions >= 50
                      ? 'bg-emerald-400'
                      : strategicMunitions >= 25
                        ? 'bg-amber-400'
                        : 'bg-rose-400'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, strategicMunitions))}%` }}
                />
              </div>
              {isPlayer && (
                <button
                  type="button"
                  onClick={() => {
                    sendCommand(
                      { type: 'stockpileStrategicMunitions', country: countryIndex },
                      'تم تعزيز مخزون الذخائر الاستراتيجية والاعتراضية',
                    );
                  }}
                  className="mt-2 w-full rounded-md border border-amber-500/40 bg-amber-500/12 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/22"
                ><Bidi>
                  تخزين استراتيجي (+12% ذخائر · +18 صواريخ · +1.4% دين)
                </Bidi></button>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>عقيدة الردع المعتمدة</span>
                <span className="font-bold text-slate-200">{DETERRENCE_DOCTRINE_LABELS_AR[doctrine]}</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {DETERRENCE_DOCTRINES.map((doc) => {
                  const active = doctrine === doc;
                  const canPick =
                    isPlayer &&
                    !active &&
                    (doc === 'CONVENTIONAL_ONLY' ||
                      (doc === 'THRESHOLD_AMBIGUITY' && (detail?.canAdoptThreshold ?? false)) ||
                      (doc === 'SECOND_STRIKE_DOCTRINE' && (detail?.canAdoptSecondStrike ?? false)));
                  const shortLabel =
                    doc === 'CONVENTIONAL_ONLY'
                      ? 'تقليدي'
                      : doc === 'THRESHOLD_AMBIGUITY'
                        ? 'عتبة غامضة'
                        : 'ضربة ثانية';
                  return (
                    <button
                      key={doc}
                      type="button"
                      disabled={!canPick}
                      title={
                        active
                          ? MILITARY_TAB_AR.doctrineActive
                          : canPick
                            ? DETERRENCE_DOCTRINE_LABELS_AR[doc]
                            : doc === 'THRESHOLD_AMBIGUITY'
                              ? MILITARY_TAB_AR.thresholdNeeds
                              : MILITARY_TAB_AR.secondStrikeNeeds
                      }
                      onClick={() => {
                        sendCommand(
                          { type: 'setDeterrenceDoctrine', country: countryIndex, doctrine: doc },
                          `تم اعتماد عقيدة: ${DETERRENCE_DOCTRINE_LABELS_AR[doc]}`,
                        );
                      }}
                      className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition ${
                        active
                          ? 'border-rose-400/70 bg-rose-500/20 text-rose-100'
                          : canPick
                            ? 'border-slate-700 bg-slate-900 text-slate-300 hover:border-rose-400/50 hover:text-rose-200'
                            : 'border-slate-800 bg-slate-950/50 text-slate-500 opacity-60'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {isPlayer && (
              <div className="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  disabled={!canSignal}
                  title={canSignal ? undefined : MILITARY_TAB_AR.noSignalTarget}
                  onClick={() => {
                    if (signalTarget >= 0) setPending(deterrenceSignalAction(playerCountry, signalTarget));
                  }}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-rose-500/45 bg-rose-500/15 px-2 py-1.5 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Flame size={12} />
                  <span>إشارة ردع</span>
                </button>
                <button
                  type="button"
                  disabled={escalation === 0}
                  title={escalation === 0 ? MILITARY_TAB_AR.noEscalation : undefined}
                  onClick={() => {
                    sendCommand(
                      {
                        type: 'deescalateCrisis',
                        country: playerCountry,
                        target: signalTarget >= 0 ? signalTarget : -1,
                      },
                      'تم فتح قناة تهدئة دبلوماسية لخفض التصعيد',
                    );
                  }}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/12 px-2 py-1.5 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/22 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>خفض التصعيد</span>
                </button>
              </div>
            )}
          </section>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 2: designer and training live in DivisionDesignerModal.tsx */}
      {showDesigner && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              setHoverInfo(null);
              setDesignerOpen(true);
            }}
            className="w-full rounded-lg border border-gold/55 bg-gold/12 py-1.5 text-[11px] font-bold text-amber-100 transition duration-150 hover:bg-gold/25"
          >
            {DIVISION_DESIGNER_AR.openWide}
          </button>
          {/* One copy at a time, so a stale draft here can never overwrite one saved in the window. */}
          {!designerOpen && <DivisionDesignerPanel countryIndex={countryIndex} isPlayer={isPlayer} />}
          <DivisionDesignerModal
            open={designerOpen}
            onClose={() => setDesignerOpen(false)}
            countryIndex={countryIndex}
            isPlayer={isPlayer}
          />
        </div>
      )}

      {/* ==================== SUB-TAB 3: FIELD MARSHAL & GENERALS ==================== */}
      {showGenerals && (
        <GeneralsSection
          countryIndex={countryIndex}
          countryId={def.countryId}
          isPlayer={isPlayer}
          pp={pp}
          armyXp={detail?.armyXp ?? 0}
          fieldMarshal={fieldMarshal}
          generals={generals}
          divisions={divisions}
          unassignedDivisions={unassignedDivisions}
          compact={view !== 'all'}
          setHoverInfo={setHoverInfo}
        />
      )}

      {showMercenaries && (
        <MercenariesSection
          countryIndex={countryIndex}
          playerCountry={playerCountry}
          isPlayer={isPlayer}
          treasury={fields.treasury[countryIndex] ?? 0}
          gdpBillions={fields.gdpBillions[countryIndex] ?? 0}
          detail={detail}
          mercenaryContracts={mercenaryContracts}
          compact={view !== 'all'}
          setHoverInfo={setHoverInfo}
        />
      )}

      {!isPlayer && (
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <ShieldAlert size={12} />
          <span>يمكنك تجنيد القوات وتعديل القوالب وتعيين الجنرالات من لوحة دولتك فقط.</span>
        </div>
      )}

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

      {/* Bottom-Right Instant Hover Tooltip (Arabic RTL) */}
      <MilitaryHoverCard info={hoverInfo} />
    </div>
  );
}
