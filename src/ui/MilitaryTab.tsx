import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Award,
  Crosshair,
  Crown,
  Factory,
  Flame,
  HeartPulse,
  Mountain,
  Package,
  PackagePlus,
  Plane,
  Plus,
  Radiation,
  Radio,
  Save,
  Shield,
  ShieldAlert,
  Star,
  Swords,
  Trash2,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { TankSvg } from '../assets/units/TankSvg';
import {
  AirRoleIconSvg,
  DIVISION_ICON_TONE,
  DivisionIconSvg,
  FighterJetSvg,
  getGeneralPortraitSrc,
  getTechEraYear,
  NavalRoleIconSvg,
  UnitSprite,
  WarshipSvg,
} from '../map/unitSprites';
import { COUNTRIES, FORCE_PACKAGES, getCountryProfile } from '../data';
import { AIR_WINGS_AR, countryNameAr, DIVISION_DESIGNER_AR, FLEETS_AR } from '../i18n/ar';
import {
  BATTALION_DEFS,
  CONSCRIPTION_LAWS,
  CONSCRIPTION_LAW_DEFS,
  DETERRENCE_DOCTRINES,
  DETERRENCE_DOCTRINE_LABELS_AR,
  EQUIPMENT_DEFS,
  ESCALATION_STAGE_LABELS_AR,
  GENERAL_TRAITS,
  GENERAL_TRAIT_DEFS,
  INDUSTRY_LEVEL_LABELS_AR,
  MAX_BATTALIONS_PER_DIVISION,
  MAX_DIVISIONS_PER_GENERAL,
  MAX_GENERALS_PER_NATION,
  MAX_SUPPORT_COMPANIES,
  MAX_ACTIVE_MERCENARY_CONTRACTS,
  MERCENARY_CONTRACT_TYPES,
  MERCENARY_POOL,
  MIN_AIRBASE_CAPACITY,
  NAVAL_MISSIONS,
  RECRUIT_GENERAL_PP_COST,
  SEA_ZONES,
  SEA_ZONE_DEFS,
  SPECIAL_FORCES_BATTALIONS,
  SUPPORT_COMPANY_DEFS,
  computeDivisionStats,
  computeMaxManpowerForLaw,
  getCountryStrategicZones,
  getStrategicZoneById,
  primarySeaZoneForCountry,
  type AirMissionType,
  type BattalionType,
  type ConscriptionLawId,
  type DeterrenceDoctrine,
  type DivisionTemplate,
  type EquipmentType,
  type GeneralTraitId,
  type MercenaryContractType,
  type MilitaryOfficer,
  type NavalMissionType,
  type SeaZoneId,
  type SupportCompanyType,
} from '../sim-core';
import { LeaderPortrait } from './components/LeaderPortrait';
import { useSimStore } from './store';

interface MilitaryTabProps {
  countryIndex: number;
  isPlayer: boolean;
}

type MilSubTab = 'manpower' | 'designer' | 'generals' | 'mercenaries';

interface HoverTooltipInfo {
  title: string;
  subtitle: string;
  costLabel?: string;
  ppCost?: number;
  pros: string[];
  cons: string[];
}

const DISCOVERED_GENERAL_FILES = Object.keys(
  import.meta.glob('/public/assets/generals/*.webp', { eager: false }),
);

const ALL_BATTALIONS: BattalionType[] = [
  'infantry',
  'armor',
  'artillery',
  'mountaineer',
  'marine',
  'paratrooper',
];

const ALL_SUPPORT: SupportCompanyType[] = ['radio', 'engineer', 'logistics', 'medical'];

const BATTALION_SHORT_AR: Record<BattalionType, string> = {
  infantry: 'مشاة',
  armor: 'مدرعات',
  artillery: 'مدفعية',
  mountaineer: 'جبلي',
  marine: 'بحري',
  paratrooper: 'مظلات',
};

const SUPPORT_SHORT_AR: Record<SupportCompanyType, string> = {
  radio: 'راديو/إشارة',
  engineer: 'هندسة/حفر',
  logistics: 'إمداد/خيمة',
  medical: 'إسعاف',
};

function BattalionIcon({ type, size = 14 }: { type: BattalionType; size?: number }) {
  const sizeClass = size >= 15 ? 'h-4 w-6' : 'h-3.5 w-5';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${DIVISION_ICON_TONE[type]}`}>
      <DivisionIconSvg kind={type} className={sizeClass} />
    </span>
  );
}

function EquipmentUnitIcon({ type }: { type: EquipmentType }) {
  switch (type) {
    case 'infantryGear':
      return (
        <span className="inline-flex shrink-0 text-sky-300">
          <DivisionIconSvg kind="infantry" className="h-3.5 w-5" />
        </span>
      );
    case 'armor':
      return (
        <span className="inline-flex shrink-0 text-gold">
          <DivisionIconSvg kind="armor" className="h-3.5 w-5" />
        </span>
      );
    case 'artillery':
      return (
        <span className="inline-flex shrink-0 text-rose-400">
          <DivisionIconSvg kind="artillery" className="h-3.5 w-5" />
        </span>
      );
    case 'fighters':
      return (
        <span className="inline-flex shrink-0 text-sky-300">
          <AirRoleIconSvg kind="fighter" className="h-3.5 w-3.5" />
        </span>
      );
    case 'casBombers':
      return (
        <span className="inline-flex shrink-0 text-tension-amber">
          <AirRoleIconSvg kind="cas" className="h-3.5 w-3.5" />
        </span>
      );
    case 'warships':
      return (
        <span className="inline-flex shrink-0 text-cyan-300">
          <NavalRoleIconSvg kind="warship" className="h-3.5 w-5" />
        </span>
      );
    case 'transportShips':
      return (
        <span className="inline-flex shrink-0 text-sky-300">
          <NavalRoleIconSvg kind="transport" className="h-3.5 w-5" />
        </span>
      );
    default:
      return <Package size={12} className="shrink-0 text-emerald-400" />;
  }
}

function SupportIcon({ type, size = 13 }: { type: SupportCompanyType; size?: number }) {
  switch (type) {
    case 'radio':
      return <Radio size={size} className="text-sky-300" />;
    case 'engineer':
      return <Wrench size={size} className="text-amber-300" />;
    case 'logistics':
      return <Package size={size} className="text-emerald-300" />;
    case 'medical':
      return <HeartPulse size={size} className="text-rose-300" />;
  }
}

function GeneralPortrait({
  generalId,
  nameAr,
  traits = [],
  countryId,
  isFieldMarshal = false,
  size = 'md',
}: {
  generalId: number;
  nameAr: string;
  traits?: readonly string[];
  countryId?: string;
  isFieldMarshal?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const portraitMode = useSimStore((s) => s.portraitMode);
  const [imgFailed, setImgFailed] = useState(false);

  const src = getGeneralPortraitSrc(isFieldMarshal, generalId, traits, countryId);
  const publicPath = `/public${src}`;
  const hasAsset = DISCOVERED_GENERAL_FILES.includes(publicPath);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const sizeClass = size === 'lg' ? 'h-14 w-14' : size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';
  const showImg = portraitMode !== 'svg_only' && hasAsset && !imgFailed;

  if (showImg) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden rounded-lg border ${
          isFieldMarshal ? 'border-amber-400/70' : 'border-slate-700/80'
        } bg-slate-900 shadow-inner ${sizeClass}`}
      >
        <img
          src={src}
          alt={nameAr}
          className="h-full w-full object-cover"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <LeaderPortrait
      portraitId={`gen_${generalId}`}
      nameAr={nameAr}
      fallbackStyle="military_uniform"
      size={size === 'lg' ? 'lg' : size === 'sm' ? 'sm' : 'md'}
      className={isFieldMarshal ? 'border-amber-400/70' : ''}
    />
  );
}

function fmtNum(v: number): string {
  return Math.round(v).toLocaleString('en-US');
}

function buildConscriptionTooltip(law: ConscriptionLawId, popM: number): HoverTooltipInfo {
  const def = CONSCRIPTION_LAW_DEFS[law];
  const maxMp = computeMaxManpowerForLaw(popM, law);
  const pros = [
    `القوى البشرية المؤهلة: ${(def.popRate * 100).toFixed(1)}% من السكان (≈ ${fmtNum(maxMp)})`,
  ];
  if (def.factoryOutputPenalty === 0 && def.incomePenalty === 0 && def.stabilityPenalty === 0) {
    pros.push('دون أي عقوبات اقتصادية أو صناعية أو استقرارية');
  }
  const cons: string[] = [];
  if (def.factoryOutputPenalty > 0) {
    cons.push(`إنتاج المصانع: -${Math.round(def.factoryOutputPenalty * 100)}%`);
  }
  if (def.incomePenalty > 0) {
    cons.push(`دخل الدولة الشهري: -${Math.round(def.incomePenalty * 100)}%`);
  }
  if (def.stabilityPenalty > 0) {
    cons.push(`الاستقرار الوطني: -${def.stabilityPenalty} نقطة`);
  }
  if (cons.length === 0) {
    cons.push('احتياطي تعبئة محدود مقارنة بالتجنيد الإلزامي');
  }
  return {
    title: def.nameAr,
    subtitle: 'قانون التجنيد والقوى البشرية',
    ppCost: def.ppCost,
    costLabel: `${def.ppCost} نقطة سياسية`,
    pros,
    cons,
  };
}

function buildBattalionTooltip(type: BattalionType): HoverTooltipInfo {
  const def = BATTALION_DEFS[type];
  const pros = [
    `هجوم ناعم ${def.softAttack} · هجوم صلب ${def.hardAttack}`,
    `دفاع ${def.defense} · تنظيم ${def.organization}`,
    `سرعة ${def.speed} · تدريب +${def.extraTrainingDays} يوم`,
  ];
  if (def.isSpecialForces) {
    const tList: string[] = [];
    if (def.terrainBonus.mountain > 0) tList.push(`جبلي +${Math.round(def.terrainBonus.mountain * 100)}%`);
    if (def.terrainBonus.amphibious > 0) tList.push(`برمائي +${Math.round(def.terrainBonus.amphibious * 100)}%`);
    if (def.terrainBonus.airdrop > 0) tList.push(`إنزال جوي +${Math.round(def.terrainBonus.airdrop * 100)}%`);
    if (def.terrainBonus.urban > 0) tList.push(`مدن +${Math.round(def.terrainBonus.urban * 100)}%`);
    if (tList.length > 0) pros.push(`مكافأة تضاريس: ${tList.join(' · ')}`);
  }
  const eqParts: string[] = [];
  if (def.equipment.infantryGear > 0) eqParts.push(`${def.equipment.infantryGear} مشاة`);
  if (def.equipment.armor > 0) eqParts.push(`${def.equipment.armor} مدرعات`);
  if (def.equipment.artillery > 0) eqParts.push(`${def.equipment.artillery} مدفعية`);
  if (def.equipment.supportGear > 0) eqParts.push(`${def.equipment.supportGear} دعم`);
  const cons = [
    `قوى بشرية: ${fmtNum(def.manpower)} جندي`,
    `استهلاك إمداد: ${def.supplyUse}`,
  ];
  if (def.isSpecialForces) {
    cons.push('يُحتسب ضمن سقف القوات الخاصة (6% من الجيش)');
  }
  if (def.terrainBonus.mountain < 0) {
    cons.push(`عقوبة جبلية ${Math.round(def.terrainBonus.mountain * 100)}%`);
  }
  return {
    title: def.nameAr,
    subtitle: def.isSpecialForces ? 'كتيبة قوات خاصة' : 'كتيبة قتال نظامية',
    costLabel: eqParts.join(' · '),
    pros,
    cons,
  };
}

function buildSupportTooltip(type: SupportCompanyType): HoverTooltipInfo {
  const def = SUPPORT_COMPANY_DEFS[type];
  const pros: string[] = [];
  if (def.attackMul > 1) pros.push(`مضاعف هجوم +${Math.round((def.attackMul - 1) * 100)}%`);
  if (def.defenseMul > 1) pros.push(`مضاعف دفاع +${Math.round((def.defenseMul - 1) * 100)}%`);
  if (def.orgBonus > 0) pros.push(`تنظيم +${def.orgBonus}`);
  if (def.speedBonus > 0) pros.push(`سرعة +${def.speedBonus}`);
  if (def.supplyMul < 1) pros.push(`توفير إمداد -${Math.round((1 - def.supplyMul) * 100)}%`);
  if (def.urbanBonus > 0) pros.push(`قتال مدن +${Math.round(def.urbanBonus * 100)}%`);
  if (def.amphibiousBonus > 0) pros.push(`إنزال برمائي +${Math.round(def.amphibiousBonus * 100)}%`);
  const cons = [
    `قوى بشرية: ${fmtNum(def.manpower)} · دعم: ${def.supportGear}`,
    `إمداد أساسي +${def.supplyAdd} · تدريب +${def.extraTrainingDays} يوم`,
  ];
  return {
    title: def.nameAr,
    subtitle: 'سرية دعم وإسناد',
    costLabel: `${def.supportGear} معدات دعم`,
    pros,
    cons,
  };
}

function buildTraitTooltip(traitId: GeneralTraitId): HoverTooltipInfo {
  const def = GENERAL_TRAIT_DEFS[traitId];
  const pros: string[] = [];
  if (def.attackBonus > 0) pros.push(`هجوم عام +${Math.round(def.attackBonus * 100)}%`);
  if (def.hardAttackBonus > 0) pros.push(`هجوم مدرع/صلب +${Math.round(def.hardAttackBonus * 100)}%`);
  if (def.defenseBonus > 0) pros.push(`دفاع +${Math.round(def.defenseBonus * 100)}%`);
  if (def.supplyReduction > 0) pros.push(`خفض استهلاك الإمداد -${Math.round(def.supplyReduction * 100)}%`);
  if (def.fortAttackBonus > 0) pros.push(`هجوم التحصينات +${Math.round(def.fortAttackBonus * 100)}%`);
  if (def.speedBonus > 0) pros.push(`سرعة الحركة +${Math.round(def.speedBonus * 100)}%`);
  return {
    title: def.nameAr,
    subtitle: 'سمة قيادية للضباط',
    costLabel: 'نقطة سمة واحدة (تُفتح كل مستويين)',
    pros,
    cons: ['لا يمكن استبدال السمة بعد اختيارها للضابط'],
  };
}

export function MilitaryTab({ countryIndex, isPlayer }: MilitaryTabProps) {
  const fields = useSimStore((s) => s.fields);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const mercenaryContracts = useSimStore((s) => s.mercenaryContracts);
  const airAssignments = useSimStore((s) => s.airAssignments);
  const fleets = useSimStore((s) => s.fleets);
  const wars = useSimStore((s) => s.wars);
  const nemesis = useSimStore((s) => s.nemesis);
  const playerRelations = useSimStore((s) => s.playerRelations);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const setTankCustomizerOpen = useSimStore((s) => s.setTankCustomizerOpen);
  const showToast = useSimStore((s) => s.showToast);

  void dataVersion;
  const detail = isPlayer ? playerDetail : selectedDetail;
  const def = COUNTRIES[countryIndex];
  const profile = getCountryProfile(def.countryId);

  const [subTab, setSubTab] = useState<MilSubTab>('manpower');
  const [hoverInfo, setHoverInfo] = useState<HoverTooltipInfo | null>(null);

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

  // Division designer draft state
  const templates = detail?.divisionTemplates ?? [];
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [creatingTemplateId, setCreatingTemplateId] = useState<string | null>(null);
  const [draftNameAr, setDraftNameAr] = useState<string>('فرقة مشاة قياسية');
  const [draftGrid, setDraftGrid] = useState<(BattalionType | null)[]>(() =>
    Array.from({ length: MAX_BATTALIONS_PER_DIVISION }, () => null),
  );
  const [draftSupport, setDraftSupport] = useState<SupportCompanyType[]>([]);
  const [activeSlot, setActiveSlot] = useState<number>(0);

  const activeTemplate = useMemo(() => {
    if (creatingTemplateId !== null) return null;
    if (!templates.length) return null;
    return templates.find((t) => t.id === selectedTemplateId) ?? templates[0];
  }, [templates, selectedTemplateId, creatingTemplateId]);

  useEffect(() => {
    setCreatingTemplateId(null);
  }, [countryIndex]);

  useEffect(() => {
    if (creatingTemplateId && templates.some((t) => t.id === creatingTemplateId)) {
      setSelectedTemplateId(creatingTemplateId);
      setCreatingTemplateId(null);
    }
  }, [templates, creatingTemplateId]);

  useEffect(() => {
    if (!activeTemplate) return;
    setSelectedTemplateId(activeTemplate.id);
    setDraftNameAr(activeTemplate.nameAr);
    const grid: (BattalionType | null)[] = Array.from({ length: MAX_BATTALIONS_PER_DIVISION }, (_, i) =>
      activeTemplate.battalions[i] ?? null,
    );
    setDraftGrid(grid);
    setDraftSupport(activeTemplate.supportCompanies.slice(0, MAX_SUPPORT_COMPANIES));
  }, [activeTemplate?.id, countryIndex]);

  const draftBattalions = useMemo(
    () => draftGrid.filter((b): b is BattalionType => b !== null),
    [draftGrid],
  );
  const draftTemplate: DivisionTemplate = useMemo(
    () => ({
      id: creatingTemplateId ?? activeTemplate?.id ?? 'custom_div',
      nameAr: draftNameAr.trim() || 'فرقة مخصصة',
      battalions: draftBattalions,
      supportCompanies: draftSupport,
    }),
    [creatingTemplateId, activeTemplate?.id, draftNameAr, draftBattalions, draftSupport],
  );

  const industryLevel = detail?.industryLevel ?? profile.initialIndustryLevel;
  const techEraYear = getTechEraYear(industryLevel);
  const draftStats = useMemo(
    () => computeDivisionStats(draftTemplate, detail?.customTankStats ?? null, industryLevel),
    [draftTemplate, detail?.customTankStats, industryLevel],
  );
  const hasArmorInDraft = draftBattalions.includes('armor');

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
  const canSignal =
    signalTarget >= 0 &&
    signalTarget !== playerCountry &&
    ((playerRelations[signalTarget] ?? 0) < -20 || nemesis.rivalIndex === signalTarget);

  const quote = detail?.industryQuote;
  const activeTank = detail?.customTank ?? profile.defaultTankVisual;
  const leverage = detail?.armsLeverage;

  // Manpower & Equipment
  const conscriptionLaw: ConscriptionLawId = detail?.conscriptionLaw ?? 'volunteer';
  const manpowerPool = Math.round(detail?.manpowerPool ?? 0);
  const manpowerMax = Math.max(1, Math.round(detail?.manpowerMax ?? computeMaxManpowerForLaw(popM, conscriptionLaw)));
  const manpowerUsed = Math.round(detail?.manpowerUsed ?? 0);
  const poolPct = Math.min(100, Math.max(0, (manpowerPool / manpowerMax) * 100));
  const usedPct = Math.min(100, Math.max(0, (manpowerUsed / manpowerMax) * 100));

  const eq = detail?.equipmentStockpile;
  const eqProd = detail?.equipmentWeeklyProd;
  const merchantConvoys = detail?.merchantConvoys ?? 0;

  // Special Forces Cap & Save Requirement Validation
  const sfUsed = detail?.specialForcesUsed ?? 0;
  const sfCap = Math.max(1, detail?.specialForcesCap ?? 2);
  const sfPct = Math.min(100, Math.max(0, (sfUsed / sfCap) * 100));
  const draftSfCount = draftStats.specialForcesBattalions;
  const sfExceeds = draftSfCount > 0 && sfUsed + draftSfCount > sfCap;

  const draftValidationError = useMemo(() => {
    if (draftBattalions.length === 0) return DIVISION_DESIGNER_AR.needOneBattalion;
    if (sfExceeds) return DIVISION_DESIGNER_AR.sfCapExceeded(sfUsed + draftSfCount, sfCap);
    if (detail && manpowerPool < draftStats.manpowerCost) {
      return DIVISION_DESIGNER_AR.insufficientManpower(draftStats.manpowerCost);
    }
    if (eq) {
      if (eq.infantryGear < draftStats.equipmentCost.infantryGear) {
        return DIVISION_DESIGNER_AR.insufficientEquipment(
          DIVISION_DESIGNER_AR.eqInfantryGear,
          draftStats.equipmentCost.infantryGear,
        );
      }
      if (eq.armor < draftStats.equipmentCost.armor) {
        return DIVISION_DESIGNER_AR.insufficientEquipment(
          DIVISION_DESIGNER_AR.eqArmor,
          draftStats.equipmentCost.armor,
        );
      }
      if (eq.artillery < draftStats.equipmentCost.artillery) {
        return DIVISION_DESIGNER_AR.insufficientEquipment(
          DIVISION_DESIGNER_AR.eqArtillery,
          draftStats.equipmentCost.artillery,
        );
      }
      if (eq.supportGear < draftStats.equipmentCost.supportGear) {
        return DIVISION_DESIGNER_AR.insufficientEquipment(
          DIVISION_DESIGNER_AR.eqSupportGear,
          draftStats.equipmentCost.supportGear,
        );
      }
    }
    return null;
  }, [draftBattalions.length, sfExceeds, sfUsed, draftSfCount, sfCap, detail, manpowerPool, draftStats, eq]);

  // Divisions & Training Queue
  const divisions = detail?.divisions ?? [];
  const trainingQueue = detail?.divisionTrainingQueue ?? [];
  const unassignedDivisions = divisions.filter((d) => d.generalId === null);

  // Command Hierarchy
  const fieldMarshal = detail?.fieldMarshal ?? null;
  const generals = detail?.generals ?? [];

  const handleRecruit = (packageIndex: number, nameAr: string) => {
    sendCommand(
      { type: 'recruitForce', country: countryIndex, packageIndex, amount: 2 },
      `تم تجنيد +2 وحدة من ${nameAr}`,
    );
  };

  const handleStockpile = (kind: 'missiles' | 'drones' | 'interceptors', label: string) => {
    sendCommand(
      { type: 'stockpileAmmo', country: countryIndex, kind },
      `تم تعزيز مخزون ${label}`,
    );
  };

  const handleCommander = (commanderId: string, nameAr: string) => {
    sendCommand(
      { type: 'assignCommander', country: countryIndex, commanderId },
      `تم تعيين ${nameAr} قائداً للمسرح`,
    );
  };

  const handleUpgradeIndustry = () => {
    sendCommand(
      { type: 'upgradeIndustry', country: countryIndex },
      `بدء ترقية الصناعة الدفاعية إلى L${quote?.nextLevel ?? industryLevel + 1}`,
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
      `تم شراء +${amount} من ${EQUIPMENT_DEFS[equipmentType].nameAr}`,
    );
  };

  const handlePlaceBattalion = (type: BattalionType) => {
    if (!isPlayer) return;
    setDraftGrid((prev) => {
      const next = [...prev];
      const targetIdx = next[activeSlot] === null ? activeSlot : activeSlot;
      next[targetIdx] = type;
      return next;
    });
    const nextEmpty = draftGrid.findIndex((b, idx) => idx > activeSlot && b === null);
    if (nextEmpty >= 0) setActiveSlot(nextEmpty);
    else setActiveSlot((s) => (s + 1) % MAX_BATTALIONS_PER_DIVISION);
  };

  const handleClearSlot = (idx: number) => {
    if (!isPlayer) return;
    setDraftGrid((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
    setActiveSlot(idx);
  };

  const handleToggleSupport = (type: SupportCompanyType) => {
    if (!isPlayer) return;
    setDraftSupport((prev) => {
      if (prev.includes(type)) return prev.filter((s) => s !== type);
      if (prev.length >= MAX_SUPPORT_COMPANIES) {
        showToast('الحد الأقصى لسرايا الدعم هو 4 سرايا');
        return prev;
      }
      return [...prev, type];
    });
  };

  const handleNewTemplate = () => {
    if (!isPlayer) return;
    if (templates.length >= 12) {
      showToast(DIVISION_DESIGNER_AR.templateLimitReached);
      return;
    }
    const existingIds = new Set(templates.map((t) => t.id));
    let k = templates.length + 1;
    while (existingIds.has(`custom_tpl_${k}`)) k++;
    const newId = `custom_tpl_${k}`;
    setCreatingTemplateId(newId);
    setSelectedTemplateId(newId);
    setDraftNameAr(DIVISION_DESIGNER_AR.defaultNewTemplateName(k));
    setDraftGrid(Array.from({ length: MAX_BATTALIONS_PER_DIVISION }, () => null));
    setDraftSupport([]);
    setActiveSlot(0);
  };

  const handleSaveTemplate = () => {
    if (draftBattalions.length === 0) {
      showToast(DIVISION_DESIGNER_AR.needOneBattalion);
      return;
    }
    sendCommand(
      {
        type: 'saveDivisionTemplate',
        country: countryIndex,
        template: draftTemplate,
      },
      DIVISION_DESIGNER_AR.templateSaved(draftTemplate.nameAr),
    );
  };

  const handleTrainDivision = () => {
    if (draftValidationError) {
      showToast(draftValidationError);
      return;
    }
    sendCommand({
      type: 'saveDivisionTemplate',
      country: countryIndex,
      template: draftTemplate,
    });
    sendCommand(
      {
        type: 'queueDivisionTraining',
        country: countryIndex,
        templateId: draftTemplate.id,
      },
      DIVISION_DESIGNER_AR.trainingStarted(draftTemplate.nameAr),
    );
  };

  const renderOfficerTraits = (officer: MilitaryOfficer) => (
    <div className="mt-1.5 space-y-1.5">
      <div className="flex flex-wrap gap-1">
        {officer.traits.length > 0 ? (
          officer.traits.map((tid) => (
            <span
              key={tid}
              onMouseEnter={() => setHoverInfo(buildTraitTooltip(tid))}
              onMouseLeave={() => setHoverInfo(null)}
              className="cursor-help rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
            >
              {GENERAL_TRAIT_DEFS[tid].nameAr}
            </span>
          ))
        ) : (
          <span className="text-[10px] text-slate-500">لا توجد سمات مُفعّلة بعد</span>
        )}
      </div>

      {isPlayer && officer.availableTraitPoints > 0 && (
        <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-1.5">
          <div className="mb-1 text-[10px] font-bold text-emerald-300">
            اختر سمة جديدة (متاح: {officer.availableTraitPoints})
          </div>
          <div className="flex flex-wrap gap-1">
            {GENERAL_TRAITS.filter((tid) => !officer.traits.includes(tid)).map((tid) => (
              <button
                key={tid}
                type="button"
                onMouseEnter={() => setHoverInfo(buildTraitTooltip(tid))}
                onMouseLeave={() => setHoverInfo(null)}
                onClick={() => {
                  sendCommand(
                    {
                      type: 'selectOfficerTrait',
                      country: countryIndex,
                      officerId: officer.id,
                      trait: tid,
                    },
                    `تم تفعيل سمة ${GENERAL_TRAIT_DEFS[tid].nameAr} لـ ${officer.nameAr}`,
                  );
                }}
                className="rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                + {GENERAL_TRAIT_DEFS[tid].nameAr}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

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
      ],
    },
  ];

  return (
    <div className="space-y-3" dir="rtl">
      {/* Power & Weariness Header */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="text-[10px] text-slate-400">مؤشر القوة القتالية</div>
          <div className="mt-0.5 text-base font-bold text-sky-300">{detail?.militaryPower ?? '—'}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="text-[10px] text-slate-400">إنهاك الحرب</div>
          <div className={`mt-0.5 text-base font-bold ${weariness > 35 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {weariness}%
          </div>
        </div>
      </div>

      {/* 4 Internal Sub-Tabs (Arabic RTL) */}
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
        {(
          [
            ['manpower', 'البشرية', <Users key="i" size={12} />],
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
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1.5 text-[10px] font-bold transition ${
                active
                  ? 'border border-sky-400/50 bg-sky-500/20 text-sky-100 shadow-sm'
                  : 'border border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              {icon}
              <span className="truncate leading-tight">{label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== SUB-TAB 1: MANPOWER & EQUIPMENT ==================== */}
      {subTab === 'manpower' && (
        <div className="space-y-3">
          {/* Manpower Pool & Conscription Laws */}
          <section className="space-y-2.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
                <Users size={14} className="text-sky-400" />
                <span>القوى البشرية وقوانين التجنيد</span>
              </div>
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                {CONSCRIPTION_LAW_DEFS[conscriptionLaw].nameAr}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                <div className="text-[9px] text-slate-400">الاحتياطي المتاح</div>
                <div className="mt-0.5 font-mono text-xs font-bold text-emerald-300">{fmtNum(manpowerPool)}</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                <div className="text-[9px] text-slate-400">المُستخدم</div>
                <div className="mt-0.5 font-mono text-xs font-bold text-amber-300">{fmtNum(manpowerUsed)}</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                <div className="text-[9px] text-slate-400">الحد الأقصى</div>
                <div className="mt-0.5 font-mono text-xs font-bold text-sky-300">{fmtNum(manpowerMax)}</div>
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="flex h-full w-full">
                <div className="h-full bg-emerald-400/90 transition-all" style={{ width: `${poolPct}%` }} />
                <div className="h-full bg-amber-400/80 transition-all" style={{ width: `${usedPct}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {CONSCRIPTION_LAWS.map((lawId) => {
                const lDef = CONSCRIPTION_LAW_DEFS[lawId];
                const isActive = conscriptionLaw === lawId;
                const canAfford = pp >= lDef.ppCost;
                const canSwitch = isPlayer && !isActive && canAfford;
                return (
                  <button
                    key={lawId}
                    type="button"
                    disabled={!canSwitch}
                    onMouseEnter={() => setHoverInfo(buildConscriptionTooltip(lawId, popM))}
                    onMouseLeave={() => setHoverInfo(null)}
                    onClick={() => handleSetConscription(lawId)}
                    className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-right transition ${
                      isActive
                        ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-100'
                        : canSwitch
                          ? 'border-slate-700 bg-slate-950/75 text-slate-200 hover:border-sky-400/60 hover:bg-slate-800/80'
                          : 'cursor-not-allowed border-slate-800 bg-slate-950/45 text-slate-500 opacity-65'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="text-[11px] font-bold">{lDef.nameAr}</span>
                      <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-bold text-violet-200">
                        {lDef.ppCost} ن.س
                      </span>
                    </div>
                    <div className="mt-0.5 text-[9px] text-slate-400">
                      {(lDef.popRate * 100).toFixed(1)}% من السكان
                      {isActive ? ' · مُفعّل' : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Categorized Equipment Stockpile */}
          <section className="space-y-2.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <Package size={14} className="text-amber-400" />
              <span>مخزون المعدات والإنتاج الأسبوعي</span>
            </div>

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
                          <span className="flex min-w-0 items-center gap-1 text-[10px] font-bold text-slate-200">
                            <EquipmentUnitIcon type={type} />
                            <span className="truncate">{shortAr}</span>
                          </span>
                          <span className="font-mono text-[9px] tabular-nums text-emerald-400">
                            +{weekly.toFixed(1)}/أ
                          </span>
                        </div>
                        <div className="my-1 font-mono text-sm font-bold text-sky-300">
                          {fmtNum(count)}
                        </div>
                        {isPlayer && (
                          <button
                            type="button"
                            disabled={Boolean(blockedLandlocked)}
                            onClick={() => handleBuyEquipment(type, buyBatch)}
                            className="rounded border border-amber-500/35 bg-amber-500/12 py-0.5 text-[9px] font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {blockedLandlocked ? 'غير ساحلية' : `شراء +${buyBatch}`}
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
                            <span className="text-[10px] font-bold text-cyan-200">
                              الأسطول البحري (L{industryLevel})
                            </span>
                            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-300">
                              {techEraYear}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[9px] text-slate-400">
                            يتطور مظهر القطع البحرية تلقائياً مع ترقية الصناعة الدفاعية.
                          </div>
                        </div>
                      </div>
                      <div className="col-span-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2">
                      <div>
                        <div className="text-[10px] font-bold text-slate-200">سفن تجارية (قوافل إمداد)</div>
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
                          className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-bold text-cyan-200 transition hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {detail && !detail.isCoastal ? 'غير ساحلية' : 'شراء +5'}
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
                        <span className="text-[10px] font-bold text-amber-200">
                          المدرعات الرئيسية (L{industryLevel})
                        </span>
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-300">
                          {techEraYear}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[9px] text-slate-400">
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
                        <span className="text-[10px] font-bold text-sky-200">
                          أسطول المقاتلات (L{industryLevel})
                        </span>
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-300">
                          {techEraYear}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[9px] text-slate-400">
                        يتطور الجيل الجوي تلقائياً عبر 4 حقب (2000–2026) مع الصناعة الدفاعية.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </section>

          {/* Air Wings & Active Missions (P3.1) */}
          <section className="space-y-2.5 rounded-xl border border-sky-500/35 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
                <Plane size={14} className="text-sky-400" />
                <span>{AIR_WINGS_AR.sectionTitle}</span>
              </div>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                {AIR_WINGS_AR.airbaseCapacity(assignedAirTotal, airbaseCapacity)}
              </span>
            </div>

            {isPlayer && (
              <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAirMission('airSuperiority')}
                    className={`rounded-md border px-2 py-1.5 text-[10px] font-bold transition ${
                      airMission === 'airSuperiority'
                        ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {AIR_WINGS_AR.missionAirSuperiority}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAirMission('cas')}
                    className={`rounded-md border px-2 py-1.5 text-[10px] font-bold transition ${
                      airMission === 'cas'
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {AIR_WINGS_AR.missionCas}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <div className="col-span-2">
                    <label className="mb-1 block text-[9px] text-slate-400">
                      {AIR_WINGS_AR.targetZoneLabel}
                    </label>
                    <select
                      value={airTargetZoneId}
                      onChange={(e) => setAirTargetZoneId(e.target.value)}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-bold text-slate-100 outline-none focus:border-sky-400"
                    >
                      {ownZones.length > 0 && (
                        <optgroup label={AIR_WINGS_AR.groupOwnZones}>
                          {ownZones.map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.nameAr}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {warEnemyZones.length > 0 && (
                        <optgroup label={AIR_WINGS_AR.groupWarZones}>
                          {warEnemyZones.map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.nameAr}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label={AIR_WINGS_AR.groupSeaZones}>
                        {SEA_ZONES.map((szId) => (
                          <option key={szId} value={szId}>
                            {SEA_ZONE_DEFS[szId].nameAr}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[9px] text-slate-400">
                      {AIR_WINGS_AR.aircraftCountLabel}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, maxAssignableAir)}
                      value={airCount}
                      onChange={(e) => setAirCount(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] font-bold text-sky-200 outline-none focus:border-sky-400"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[9px] text-slate-400">
                  <span>{AIR_WINGS_AR.availableHint(availAircraftForMission, availAirCapForMission)}</span>
                </div>

                <button
                  type="button"
                  disabled={!airTargetZoneId || maxAssignableAir <= 0}
                  onClick={handleAssignAirWing}
                  className="w-full rounded-md border border-sky-400/50 bg-sky-500/20 py-1.5 text-[10px] font-bold text-sky-100 transition hover:bg-sky-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {maxAssignableAir <= 0 ? AIR_WINGS_AR.noAircraftAvailable : AIR_WINGS_AR.assignButton}
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-slate-300">
                {AIR_WINGS_AR.activeMissionsTitle} ({countryAirAssignments.length})
              </div>
              {countryAirAssignments.length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2 text-center text-[10px] text-slate-500">
                  {AIR_WINGS_AR.noActiveMissions}
                </div>
              ) : (
                <div className="space-y-1">
                  {countryAirAssignments.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 text-[10px]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-100">
                          {resolveAirZoneName(a.targetZoneId)}
                        </div>
                        <div className="flex items-center gap-1.5 text-[9px] text-slate-400">
                          <span
                            className={`rounded px-1 py-0.5 font-bold ${
                              a.mission === 'airSuperiority'
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {a.mission === 'airSuperiority'
                              ? AIR_WINGS_AR.missionAirSuperiorityShort
                              : AIR_WINGS_AR.missionCasShort}
                          </span>
                          <span className="font-mono text-slate-300">
                            {a.mission === 'airSuperiority'
                              ? AIR_WINGS_AR.fightersCount(a.fighters)
                              : AIR_WINGS_AR.casCount(a.casBombers)}
                          </span>
                        </div>
                      </div>
                      {isPlayer && (
                        <button
                          type="button"
                          onClick={() => handleRecallAirWing(a.id, a.targetZoneId)}
                          className="shrink-0 rounded border border-rose-500/45 bg-rose-500/15 px-2 py-1 text-[9px] font-bold text-rose-200 transition hover:bg-rose-500/25"
                        >
                          {AIR_WINGS_AR.recallButton}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Naval Fleets Management (P3.2) */}
          <section className="space-y-2.5 rounded-xl border border-cyan-500/35 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-200">
                <Anchor size={14} className="text-cyan-400" />
                <span>{FLEETS_AR.sectionTitle}</span>
              </div>
              <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                {FLEETS_AR.fleetCountBadge(countryFleets.length)}
              </span>
            </div>

            {!isCoastal ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2 text-center text-[10px] text-slate-400">
                {FLEETS_AR.landlockedNotice}
              </div>
            ) : (
              <>
                {isPlayer && (
                  <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                    <div className="text-[9px] text-slate-400">
                      {FLEETS_AR.availableShipsHint(availFleetWarships, availFleetTransports)}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="mb-1 block text-[9px] text-slate-400">
                          {FLEETS_AR.seaZoneLabel}
                        </label>
                        <select
                          value={fleetSeaZoneId}
                          onChange={(e) => setFleetSeaZoneId(e.target.value as SeaZoneId)}
                          className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-bold text-slate-100 outline-none focus:border-cyan-400"
                        >
                          {SEA_ZONES.map((szId) => (
                            <option key={szId} value={szId}>
                              {SEA_ZONE_DEFS[szId].nameAr}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[9px] text-slate-400">
                          {FLEETS_AR.missionLabel}
                        </label>
                        <select
                          value={fleetMission}
                          onChange={(e) => setFleetMission(e.target.value as NavalMissionType)}
                          className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-bold text-slate-100 outline-none focus:border-cyan-400"
                        >
                          {NAVAL_MISSIONS.map((m) => (
                            <option key={m} value={m}>
                              {FLEETS_AR.missions[m]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="mb-1 block text-[9px] text-slate-400">
                          {FLEETS_AR.warshipsLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, availFleetWarships)}
                          value={fleetWarshipsReq}
                          onChange={(e) => setFleetWarshipsReq(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] font-bold text-cyan-200 outline-none focus:border-cyan-400"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[9px] text-slate-400">
                          {FLEETS_AR.transportsLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, availFleetTransports)}
                          value={fleetTransportsReq}
                          onChange={(e) => setFleetTransportsReq(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] font-bold text-sky-200 outline-none focus:border-cyan-400"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={
                        !canDeployFleet ||
                        (Math.min(availFleetWarships, Math.floor(fleetWarshipsReq) || 0) <= 0 &&
                          Math.min(availFleetTransports, Math.floor(fleetTransportsReq) || 0) <= 0)
                      }
                      onClick={handleDeployFleet}
                      className="w-full rounded-md border border-cyan-400/50 bg-cyan-500/20 py-1.5 text-[10px] font-bold text-cyan-100 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {availFleetWarships <= 0 && availFleetTransports <= 0
                        ? FLEETS_AR.noShipsAvailable
                        : FLEETS_AR.deployButton}
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold text-slate-300">
                    {FLEETS_AR.activeFleetsTitle} ({countryFleets.length})
                  </div>
                  {countryFleets.length === 0 ? (
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2 text-center text-[10px] text-slate-500">
                      {FLEETS_AR.noActiveFleets}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {countryFleets.map((fl) => (
                        <div
                          key={fl.id}
                          className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/75 p-2 text-[10px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-bold text-slate-100">{fl.nameAr}</span>
                            <span className="shrink-0 font-mono text-[9px] text-cyan-300">
                              {FLEETS_AR.shipSummary(fl.warships, fl.transportShips)}
                            </span>
                          </div>
                          {isPlayer ? (
                            <div className="grid grid-cols-2 gap-1.5">
                              <select
                                aria-label={FLEETS_AR.moveSeaZoneLabel}
                                value={fl.seaZoneId}
                                onChange={(e) =>
                                  handleUpdateFleet(
                                    fl.id,
                                    fl.nameAr,
                                    fl.mission,
                                    e.target.value as SeaZoneId,
                                    true,
                                  )
                                }
                                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[9px] font-bold text-cyan-100 outline-none focus:border-cyan-400"
                              >
                                {SEA_ZONES.map((szId) => (
                                  <option key={szId} value={szId}>
                                    {SEA_ZONE_DEFS[szId].nameAr}
                                  </option>
                                ))}
                              </select>
                              <select
                                aria-label={FLEETS_AR.missionLabel}
                                value={fl.mission}
                                onChange={(e) =>
                                  handleUpdateFleet(
                                    fl.id,
                                    fl.nameAr,
                                    e.target.value as NavalMissionType,
                                    fl.seaZoneId,
                                    false,
                                  )
                                }
                                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[9px] font-bold text-slate-200 outline-none focus:border-cyan-400"
                              >
                                {NAVAL_MISSIONS.map((m) => (
                                  <option key={m} value={m}>
                                    {FLEETS_AR.missions[m]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between text-[9px] text-slate-400">
                              <span>{SEA_ZONE_DEFS[fl.seaZoneId].nameAr}</span>
                              <span>{FLEETS_AR.missions[fl.mission]}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Defense Industry (L0-L3) & Real Tank Showcase */}
          <section className="space-y-2 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                <Factory size={14} className="text-amber-400" />
                <span>الصناعة الدفاعية والترسانة</span>
              </div>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                {INDUSTRY_LEVEL_LABELS_AR[industryLevel]}
              </span>
            </div>

            <div className="rounded-lg border border-border bg-surface p-2 text-center">
              <TankSvg config={activeTank} className="mx-auto h-24 w-full max-w-[250px]" />
              <div className="mt-0.5 flex items-center justify-center gap-2 text-[11px] font-bold text-slate-200">
                <span>{activeTank.nameAr}</span>
                {detail?.customTank && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                    تصميم وطني
                  </span>
                )}
              </div>
            </div>

            {leverage?.isVulnerable && (
              <div
                className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] ${
                  leverage.sparePartsCutoffActive
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                <span>
                  اعتماد تسليحي مرتفع على <strong>{leverage.dominantSupplierId}</strong> (
                  {Math.round(leverage.dominantShare * 100)}%)
                  {leverage.sparePartsCutoffActive
                    ? ' — قطع الغيار متوقفة (-25% اعتمادية قتالية)!'
                    : ' — طوّر الصناعة لـ L2 لتقليل النفوذ الأجنبي.'}
                </span>
              </div>
            )}

            {isPlayer && (
              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setTankCustomizerOpen(true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
                >
                  <Wrench size={14} />
                  <span>
                    {industryLevel >= 2
                      ? 'فتح مُصمّم الدبابة الوطنية'
                      : 'معاينة مُصمّم الدبابة الوطنية (يُفتح عند L2)'}
                  </span>
                </button>

                {quote && quote.nextLevel !== null && (
                  <button
                    type="button"
                    disabled={!quote.canUpgrade}
                    onClick={handleUpgradeIndustry}
                    className="flex w-full items-center justify-between rounded-lg border border-sky-500/40 bg-sky-500/12 px-3 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/22 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="flex items-center gap-1.5">
                      <Factory size={13} />
                      {quote.inProgress
                        ? `جاري الترقية إلى L${quote.nextLevel}...`
                        : `ترقية الصناعة إلى L${quote.nextLevel}`}
                    </span>
                    <span className="font-mono text-[10px] text-sky-300">
                      {quote.inProgress
                        ? `${quote.daysLeft}ي متبقي`
                        : `+${quote.debtCostPct}% دين · ${quote.durationDays}ي`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </section>

          {/* 6 Fixed Force Packages */}
          <section className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Swords size={14} className="text-sky-400" />
              <span>الحزم القتالية الست</span>
            </div>
            <div className="space-y-1.5">
              {FORCE_PACKAGES.map((pkg, idx) => {
                const count = detail?.forces[idx] ?? 0;
                return (
                  <div
                    key={pkg.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/75 px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100">{pkg.nameAr}</div>
                      <div className="text-[10px] text-slate-400">
                        هجوم {pkg.groundAttack} · دفاع {pkg.groundDefense}
                        {pkg.interceptBonus > 0 ? ` · اعتراض ${pkg.interceptBonus}` : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="min-w-[38px] text-left font-mono text-xs font-bold text-sky-300">
                        {count.toFixed(1)}
                      </span>
                      {isPlayer && (
                        <button
                          type="button"
                          onClick={() => handleRecruit(idx, pkg.nameAr)}
                          className="flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 transition hover:bg-sky-500/25"
                        >
                          <PackagePlus size={12} />
                          <span>+2</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Ammo Economy L1 Stockpiles */}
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
                  <div className="text-[10px] text-slate-400">{label}</div>
                  <div className={`my-1 font-mono text-sm font-bold ${tone}`}>{qty}</div>
                  {isPlayer && (
                    <button
                      type="button"
                      onClick={() => handleStockpile(kind, label)}
                      className="rounded border border-amber-500/40 bg-amber-500/12 py-1 text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/25"
                    >
                      تخزين +
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Strategic Munitions & Nuclear Deterrence */}
          <section className="space-y-2 rounded-xl border border-rose-500/35 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-200">
                <Radiation size={14} className="text-rose-400" />
                <span>الذخائر الاستراتيجية والردع النووي</span>
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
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
                >
                  {strategicMunitions}%
                </strong>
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
                  className="mt-2 w-full rounded-md border border-amber-500/40 bg-amber-500/12 py-1 text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/22"
                >
                  تخزين استراتيجي (+12% ذخائر · +18 صواريخ · +1.4% دين)
                </button>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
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
                      onClick={() => {
                        sendCommand(
                          { type: 'setDeterrenceDoctrine', country: countryIndex, doctrine: doc },
                          `تم اعتماد عقيدة: ${DETERRENCE_DOCTRINE_LABELS_AR[doc]}`,
                        );
                      }}
                      className={`rounded-md border px-1.5 py-1.5 text-[10px] font-bold transition ${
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
                  onClick={() => {
                    if (signalTarget >= 0) {
                      sendCommand(
                        { type: 'signalDeterrence', country: playerCountry, target: signalTarget },
                        `تم إرسال إشارة ردع استراتيجي نحو ${countryNameAr(signalTarget)}`,
                      );
                    }
                  }}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-rose-500/45 bg-rose-500/15 px-2 py-1.5 text-[10px] font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Flame size={12} />
                  <span>إشارة ردع</span>
                </button>
                <button
                  type="button"
                  disabled={escalation === 0}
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
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/12 px-2 py-1.5 text-[10px] font-bold text-emerald-200 transition hover:bg-emerald-500/22 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>خفض التصعيد</span>
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== SUB-TAB 2: HOI4-STYLE DIVISION DESIGNER & TRAINING ==================== */}
      {subTab === 'designer' && (
        <div className="space-y-3">
          {/* Special Forces Cap Indicator */}
          <section className="rounded-xl border border-violet-500/35 bg-slate-900/85 p-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 font-bold text-violet-200">
                <Mountain size={13} className="text-violet-400" />
                سقف القوات الخاصة
              </span>
              <span className={`font-mono font-bold ${sfExceeds ? 'text-rose-400' : 'text-violet-300'}`}>
                {sfUsed} / {sfCap} كتيبة
                {draftSfCount > 0 ? ` (+${draftSfCount})` : ''}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${sfExceeds ? 'bg-rose-400' : 'bg-violet-400'}`}
                style={{ width: `${sfPct}%` }}
              />
            </div>
          </section>

          {/* Template Selector & Designer Grid */}
          <section className="space-y-2.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-200">مصمم الفرق القتالية (3×3)</span>
              <div className="flex items-center gap-1.5">
                {templates.length > 0 && (
                  <select
                    value={creatingTemplateId ?? activeTemplate?.id ?? ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      if (nextId === creatingTemplateId) return;
                      setCreatingTemplateId(null);
                      setSelectedTemplateId(nextId);
                    }}
                    className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-bold text-slate-200 outline-none focus:border-sky-400"
                  >
                    {creatingTemplateId && (
                      <option value={creatingTemplateId}>{DIVISION_DESIGNER_AR.newDraftBadge}</option>
                    )}
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nameAr}
                      </option>
                    ))}
                  </select>
                )}
                {isPlayer && (
                  <button
                    type="button"
                    disabled={templates.length >= 12}
                    onClick={handleNewTemplate}
                    title={
                      templates.length >= 12
                        ? DIVISION_DESIGNER_AR.templateLimitReached
                        : DIVISION_DESIGNER_AR.newTemplateTitle
                    }
                    className="flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Plus size={11} />
                    <span>{DIVISION_DESIGNER_AR.newTemplate}</span>
                  </button>
                )}
              </div>
            </div>

            {isPlayer && (
              <div className="text-[10px] text-slate-400">{DIVISION_DESIGNER_AR.editNoteNewOnly}</div>
            )}

            {isPlayer && (
              <input
                type="text"
                value={draftNameAr}
                onChange={(e) => setDraftNameAr(e.target.value)}
                placeholder="اسم قالب الفرقة..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-slate-100 outline-none focus:border-sky-400"
              />
            )}

            {/* 3x3 Combat Battalion Grid */}
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-400">
                كتائب القتال (انقر على الخانة ثم اختر كتيبة)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {draftGrid.map((bType, idx) => {
                  const selected = activeSlot === idx;
                  const isSf = bType ? SPECIAL_FORCES_BATTALIONS.has(bType) : false;
                  return (
                    <div
                      key={idx}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveSlot(idx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setActiveSlot(idx);
                      }}
                      onMouseEnter={() => bType && setHoverInfo(buildBattalionTooltip(bType))}
                      onMouseLeave={() => setHoverInfo(null)}
                      className={`relative flex h-12 cursor-pointer flex-col items-center justify-center rounded-lg border transition ${
                        selected
                          ? 'border-sky-400 bg-sky-500/20'
                          : bType
                            ? isSf
                              ? 'border-violet-500/45 bg-violet-500/12'
                              : 'border-slate-700 bg-slate-950/80'
                            : 'border-dashed border-slate-700/80 bg-slate-950/40'
                      }`}
                    >
                      {bType ? (
                        <>
                          <BattalionIcon type={bType} size={15} />
                          <span className="mt-0.5 text-[9px] font-bold text-slate-100">
                            {BATTALION_SHORT_AR[bType]}
                          </span>
                          {isPlayer && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleClearSlot(idx);
                              }}
                              className="absolute left-1 top-1 rounded bg-slate-900/80 p-0.5 text-slate-400 hover:text-rose-400"
                              aria-label="إزالة الكتيبة"
                            >
                              <X size={10} />
                            </button>
                          )}
                        </>
                      ) : (
                        <Plus size={14} className="text-slate-600" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Battalion Palette */}
            {isPlayer && (
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-slate-400">إضافة كتيبة إلى الخانة المحددة</div>
                <div className="grid grid-cols-3 gap-1">
                  {ALL_BATTALIONS.map((bType) => {
                    const isSf = SPECIAL_FORCES_BATTALIONS.has(bType);
                    return (
                      <button
                        key={bType}
                        type="button"
                        onMouseEnter={() => setHoverInfo(buildBattalionTooltip(bType))}
                        onMouseLeave={() => setHoverInfo(null)}
                        onClick={() => handlePlaceBattalion(bType)}
                        className={`flex items-center justify-center gap-1 rounded-md border px-1.5 py-1.5 text-[10px] font-bold transition ${
                          isSf
                            ? 'border-violet-500/40 bg-violet-500/12 text-violet-200 hover:bg-violet-500/25'
                            : 'border-slate-700 bg-slate-950/75 text-slate-200 hover:border-sky-400/50 hover:bg-slate-800'
                        }`}
                      >
                        <BattalionIcon type={bType} size={12} />
                        <span>{BATTALION_SHORT_AR[bType]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4 Support Company Slots */}
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-400">
                سرايا الدعم والإسناد ({draftSupport.length}/{MAX_SUPPORT_COMPANIES})
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ALL_SUPPORT.map((sType) => {
                  const active = draftSupport.includes(sType);
                  return (
                    <button
                      key={sType}
                      type="button"
                      disabled={!isPlayer}
                      onMouseEnter={() => setHoverInfo(buildSupportTooltip(sType))}
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => handleToggleSupport(sType)}
                      className={`flex items-center justify-between gap-1.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition ${
                        active
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                          : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <UnitSprite
                          src={`/assets/support/support_${sType}.webp`}
                          alt={SUPPORT_SHORT_AR[sType]}
                          className="h-7 w-7 shrink-0 rounded border border-slate-700/80 bg-slate-900 object-cover"
                          fallback={<SupportIcon type={sType} size={13} />}
                        />
                        <span className="truncate">{SUPPORT_SHORT_AR[sType]}</span>
                      </span>
                      <span className="shrink-0 text-[9px]">{active ? '✓' : '+'}</span>
                    </button>
                  );
                })}
              </div>
              {/* Era-evolving Support & Combat Tech Cards */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {(
                  [
                    ['medical', 'الإسناد الطبي', `/assets/tech/medical_${techEraYear}.webp`, true],
                    ['radio', 'الراديو والاتصالات', `/assets/tech/radio_${techEraYear}.webp`, true],
                    ['armor', 'الدبابة الرئيسية', `/assets/tech/tank_${techEraYear}.webp`, false],
                    ['air', 'المقاتلة الجوية', `/assets/tech/fighter_${techEraYear}.webp`, false],
                  ] as const
                ).map(([kind, label, src, isSupport]) => (
                  <div
                    key={kind}
                    className={`overflow-hidden rounded-lg border bg-slate-950/80 ${
                      isSupport && draftSupport.includes(kind)
                        ? 'border-emerald-400/50'
                        : kind === 'armor' && hasArmorInDraft
                          ? 'border-amber-400/50'
                          : 'border-slate-800'
                    }`}
                  >
                    <UnitSprite
                      src={src}
                      alt={`${label} ${techEraYear}`}
                      className="h-14 w-full object-cover"
                      fallback={
                        <div className="flex h-14 w-full items-center justify-center bg-slate-900">
                          {isSupport ? (
                            <SupportIcon type={kind} size={20} />
                          ) : kind === 'armor' ? (
                            <TankSvg config={activeTank} className="h-12 w-20" />
                          ) : (
                            <FighterJetSvg className="h-8 w-8" />
                          )}
                        </div>
                      }
                    />
                    <div className="flex items-center justify-between px-1.5 py-1 text-[9px] font-bold">
                      <span className="text-slate-200">{label}</span>
                      <span className="font-mono text-sky-300">{techEraYear}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Linked Active TankSvg when armor is included */}
            {hasArmorInDraft && (
              <div className="rounded-lg border border-gold/45 bg-surface p-2 text-center">
                <div className="mb-0.5 text-[9px] font-bold text-gold">
                  الدبابة الوطنية المعتمدة في هذه الفرقة
                </div>
                <TankSvg config={activeTank} className="mx-auto h-20 w-full max-w-[230px]" />
                <div className="text-[10px] font-bold text-slate-200">{activeTank.nameAr}</div>
              </div>
            )}

            {/* Live Computed Division Stats */}
            <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2.5">
              <div className="mb-1.5 text-[10px] font-bold text-sky-300">الإحصاءات المحسوبة مباشرة</div>
              <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[9px] text-slate-400">الهجوم</div>
                  <div className="font-mono font-bold text-rose-300">
                    {draftStats.softAttack}/{draftStats.hardAttack}
                  </div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[9px] text-slate-400">الدفاع</div>
                  <div className="font-mono font-bold text-emerald-300">{draftStats.defense}</div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[9px] text-slate-400">التنظيم</div>
                  <div className="font-mono font-bold text-sky-300">{draftStats.organization}</div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[9px] text-slate-400">السرعة</div>
                  <div className="font-mono font-bold text-amber-300">{draftStats.speed}</div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[9px] text-slate-400">استهلاك الإمداد</div>
                  <div className="font-mono font-bold text-orange-300">{draftStats.supplyUse}</div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[9px] text-slate-400">التدريب</div>
                  <div className="font-mono font-bold text-slate-200">{draftStats.trainingDays}ي</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-slate-800 pt-1.5 text-[9px] text-slate-300">
                <span>القوة البشرية: <strong>{fmtNum(draftStats.manpowerCost)}</strong></span>
                <span>
                  المعدات: مشاة {draftStats.equipmentCost.infantryGear} · مدرعات {draftStats.equipmentCost.armor} ·
                  مدفعية {draftStats.equipmentCost.artillery} · دعم {draftStats.equipmentCost.supportGear}
                </span>
              </div>
            </div>

            {/* Validation Reason Notice */}
            {isPlayer && draftValidationError && (
              <div className="flex items-start gap-1.5 rounded-lg border border-rose-500/45 bg-rose-500/12 px-2.5 py-1.5 text-[10px] font-bold text-rose-200">
                <AlertTriangle size={12} className="mt-0.5 shrink-0 text-rose-400" />
                <span>{draftValidationError}</span>
              </div>
            )}

            {/* Save & Train Buttons */}
            {isPlayer && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleSaveTemplate}
                  className="flex items-center justify-center gap-1 rounded-lg border border-sky-500/45 bg-sky-500/15 py-2 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25"
                >
                  <Save size={13} />
                  <span>حفظ القالب</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(draftValidationError)}
                  onClick={handleTrainDivision}
                  className="flex items-center justify-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/20 py-2 text-[11px] font-bold text-emerald-100 transition hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <PackagePlus size={13} />
                  <span>تدريب ونشر</span>
                </button>
              </div>
            )}
          </section>

          {/* Training Queue */}
          <section className="space-y-1.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>طابور التدريب</span>
              <span className="font-mono text-[10px] text-sky-300">{trainingQueue.length} / 8</span>
            </div>

            {trainingQueue.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-center text-[10px] text-slate-500">
                لا توجد فرق قيد التدريب حالياً
              </div>
            ) : (
              <div className="space-y-1.5">
                {trainingQueue.map((order) => {
                  const pct = Math.min(100, Math.round((order.daysDone / Math.max(1, order.totalDays)) * 100));
                  return (
                    <div
                      key={order.id}
                      className="rounded-lg border border-slate-800 bg-slate-950/70 p-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="truncate font-bold text-slate-200">{order.nameAr}</span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-mono text-sky-300">
                            {order.daysDone}/{order.totalDays}ي ({pct}%)
                          </span>
                          {isPlayer && (
                            <button
                              type="button"
                              onClick={() => {
                                sendCommand(
                                  {
                                    type: 'cancelDivisionTraining',
                                    country: countryIndex,
                                    orderId: order.id,
                                  },
                                  'تم إلغاء تدريب الفرقة واسترداد 80% من المعدات',
                                );
                              }}
                              className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-300 hover:bg-rose-500/25"
                            >
                              إلغاء
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Active Divisions Summary */}
          <section className="space-y-1.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>الفرق النشطة في الميدان</span>
              <span className="font-mono text-[10px] text-emerald-300">{divisions.length}</span>
            </div>
            <div className="max-h-48 space-y-1 overflow-y-auto pl-0.5">
              {divisions.map((div) => (
                <div
                  key={div.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/65 px-2.5 py-1.5 text-[10px]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-200">{div.nameAr}</div>
                    <div className="text-[9px] text-slate-400">
                      هجوم {div.stats.softAttack} · دفاع {div.stats.defense} · إمداد {Math.round(div.supplyStatus)}%
                    </div>
                  </div>
                  {isPlayer && (
                    <button
                      type="button"
                      onClick={() => {
                        sendCommand(
                          {
                            type: 'disbandDivision',
                            country: countryIndex,
                            divisionId: div.id,
                          },
                          `تم تسريح ${div.nameAr}`,
                        );
                      }}
                      className="rounded border border-rose-500/35 bg-rose-500/12 p-1 text-rose-300 hover:bg-rose-500/25"
                      title="تسريح الفرقة"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================== SUB-TAB 3: FIELD MARSHAL & GENERALS ==================== */}
      {subTab === 'generals' && (
        <div className="space-y-3">
          {/* Supreme Commander / Field Marshal Card */}
          {fieldMarshal && (
            <section className="rounded-xl border border-amber-400/55 bg-gradient-to-br from-amber-950/40 via-slate-900/90 to-slate-950 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                  <Crown size={14} className="text-amber-400" />
                  <span>القائد العام (المشير)</span>
                </span>
                <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[9px] font-bold text-amber-200">
                  ينقل 50% من مكافآته
                </span>
              </div>

              <div className="flex items-start gap-2.5">
                <GeneralPortrait
                  generalId={fieldMarshal.id}
                  nameAr={fieldMarshal.nameAr}
                  traits={fieldMarshal.traits}
                  countryId={def.countryId}
                  isFieldMarshal
                  size="lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-100">{fieldMarshal.nameAr}</span>
                    <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                      م{fieldMarshal.level}
                    </span>
                  </div>

                  {/* XP Bar */}
                  <div className="mt-1 flex items-center gap-1.5 text-[9px] text-slate-400">
                    <span>خبرة</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{
                          width: `${Math.min(100, (fieldMarshal.xp / Math.max(1, fieldMarshal.xpToNext)) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="font-mono">
                      {Math.floor(fieldMarshal.xp)}/{fieldMarshal.xpToNext}
                    </span>
                  </div>

                  <div className="mt-1.5 grid grid-cols-4 gap-1 text-center text-[9px]">
                    <div className="rounded bg-slate-950/70 py-1">
                      <div className="text-slate-400">هجوم</div>
                      <div className="font-mono font-bold text-rose-300">{fieldMarshal.attack}</div>
                    </div>
                    <div className="rounded bg-slate-950/70 py-1">
                      <div className="text-slate-400">دفاع</div>
                      <div className="font-mono font-bold text-emerald-300">{fieldMarshal.defense}</div>
                    </div>
                    <div className="rounded bg-slate-950/70 py-1">
                      <div className="text-slate-400">تخطيط</div>
                      <div className="font-mono font-bold text-sky-300">{fieldMarshal.planning}</div>
                    </div>
                    <div className="rounded bg-slate-950/70 py-1">
                      <div className="text-slate-400">إمداد</div>
                      <div className="font-mono font-bold text-amber-300">{fieldMarshal.logistics}</div>
                    </div>
                  </div>
                </div>
              </div>

              {renderOfficerTraits(fieldMarshal)}
            </section>
          )}

          {/* Generals Header + Recruit Button */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Star size={14} className="text-sky-400" />
              <span>
                الجنرالات الميدانيون ({generals.length}/{MAX_GENERALS_PER_NATION})
              </span>
            </div>
            {isPlayer && (
              <button
                type="button"
                disabled={generals.length >= MAX_GENERALS_PER_NATION || pp < RECRUIT_GENERAL_PP_COST}
                onClick={() => {
                  sendCommand(
                    { type: 'recruitGeneral', country: countryIndex },
                    'تم تجنيد جنرال ميداني جديد',
                  );
                }}
                className="flex items-center gap-1 rounded-md border border-sky-500/45 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <UserPlus size={12} />
                <span>جنرال جديد ({RECRUIT_GENERAL_PP_COST} ن.س)</span>
              </button>
            )}
          </div>

          {/* Generals Grid */}
          <div className="space-y-2">
            {generals.map((gen) => {
              const assignedDivs = divisions.filter((d) => gen.assignedDivisionIds.includes(d.id));
              const xpPct = Math.min(100, (gen.xp / Math.max(1, gen.xpToNext)) * 100);
              const isFull = assignedDivs.length >= MAX_DIVISIONS_PER_GENERAL;

              return (
                <div
                  key={gen.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/85 p-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <GeneralPortrait generalId={gen.id} nameAr={gen.nameAr} traits={gen.traits} countryId={def.countryId} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-slate-100">{gen.nameAr}</span>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-200">
                            م{gen.level}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                              isFull
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {assignedDivs.length}/{MAX_DIVISIONS_PER_GENERAL} فرق
                          </span>
                        </div>
                      </div>

                      {/* XP Bar */}
                      <div className="mt-1 flex items-center gap-1.5 text-[9px] text-slate-400">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-sky-400 transition-all"
                            style={{ width: `${xpPct}%` }}
                          />
                        </div>
                        <span className="font-mono">
                          {Math.floor(gen.xp)}/{gen.xpToNext}
                        </span>
                      </div>

                      <div className="mt-1.5 grid grid-cols-4 gap-1 text-center text-[9px]">
                        <div className="rounded bg-slate-950/75 py-0.5">
                          <span className="text-slate-400">هـ </span>
                          <strong className="font-mono text-rose-300">{gen.attack}</strong>
                        </div>
                        <div className="rounded bg-slate-950/75 py-0.5">
                          <span className="text-slate-400">د </span>
                          <strong className="font-mono text-emerald-300">{gen.defense}</strong>
                        </div>
                        <div className="rounded bg-slate-950/75 py-0.5">
                          <span className="text-slate-400">تـ </span>
                          <strong className="font-mono text-sky-300">{gen.planning}</strong>
                        </div>
                        <div className="rounded bg-slate-950/75 py-0.5">
                          <span className="text-slate-400">إ </span>
                          <strong className="font-mono text-amber-300">{gen.logistics}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {renderOfficerTraits(gen)}

                  {/* Assigned Divisions (up to 4) + Easy Assign/Unassign */}
                  <div className="mt-2 space-y-1 border-t border-slate-800 pt-2">
                    <div className="flex items-center justify-between text-[9px] font-bold text-slate-400">
                      <span>الفرق الموكلة إليه ({assignedDivs.length}/{MAX_DIVISIONS_PER_GENERAL})</span>
                    </div>

                    {assignedDivs.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {assignedDivs.map((div) => (
                          <span
                            key={div.id}
                            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-bold text-slate-200"
                          >
                            <span>{div.nameAr}</span>
                            {isPlayer && (
                              <button
                                type="button"
                                onClick={() => {
                                  sendCommand(
                                    {
                                      type: 'assignDivisionToGeneral',
                                      country: countryIndex,
                                      divisionId: div.id,
                                      generalId: null,
                                    },
                                    `تم فك ارتباط ${div.nameAr}`,
                                  );
                                }}
                                className="text-slate-400 hover:text-rose-400"
                                title="فك ارتباط الفرقة"
                              >
                                <X size={10} />
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    )}

                    {isPlayer && !isFull && unassignedDivisions.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const divId = Number(e.target.value);
                          if (!divId) return;
                          sendCommand(
                            {
                              type: 'assignDivisionToGeneral',
                              country: countryIndex,
                              divisionId: divId,
                              generalId: gen.id,
                            },
                            `تم إسناد الفرقة إلى ${gen.nameAr}`,
                          );
                          e.target.value = '';
                        }}
                        className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-bold text-sky-200 outline-none focus:border-sky-400"
                      >
                        <option value="">+ إسناد فرقة غير معينة...</option>
                        {unassignedDivisions.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nameAr}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legacy Theater Commanders Quick Selector */}
          <section className="space-y-1.5 border-t border-slate-800 pt-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
              <Star size={12} className="text-amber-300" />
              <span>قادة المسرح الاستراتيجي</span>
            </div>
            <div className="space-y-1.5">
              {profile.militaryCommanders.map((cmd) => {
                const active = (detail?.activeCommander ?? profile.militaryCommanders[0]?.id) === cmd.id;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    disabled={!isPlayer}
                    onClick={() => handleCommander(cmd.id, cmd.nameAr)}
                    className={`flex w-full items-center gap-2 rounded-lg border p-2 text-right transition ${
                      active
                        ? 'border-amber-400/70 bg-amber-500/12'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                    }`}
                  >
                    <LeaderPortrait
                      portraitId={cmd.portraitId ?? cmd.id}
                      nameAr={cmd.nameAr}
                      fallbackStyle={cmd.fallbackStyle ?? 'military_uniform'}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-bold text-slate-100">{cmd.nameAr}</span>
                        {active && (
                          <span className="shrink-0 rounded-full bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                            نشط
                          </span>
                        )}
                      </div>
                      <div className="text-[9px] text-slate-400">
                        قتال +{Math.round(cmd.combatBonus * 100)}% · إمداد +{Math.round(cmd.supplyBonus * 100)}%
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {subTab === 'mercenaries' && (() => {
        const activeMercs = mercenaryContracts.filter((mc) => mc.active && mc.countryIndex === countryIndex);
        const totalUpkeep = activeMercs.reduce((acc, mc) => acc + mc.monthlyUpkeepB, 0);
        const treasury = fields.treasury[countryIndex] ?? 0;
        return (
          <div className="space-y-3">
            {/* Warning Banner */}
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-2.5 text-[11px] text-amber-200">
              <div className="flex items-center justify-between font-extrabold">
                <span>عقود الشركات العسكرية الخاصة (PMC)</span>
                <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px]">
                  {activeMercs.length}/{MAX_ACTIVE_MERCENARY_CONTRACTS}
                </span>
              </div>
              <div className="mt-1 text-[10px] leading-relaxed text-amber-100/90">
                لا تستهلك المرتزقة <strong>القوة البشرية</strong> الوطنية، لكنها تنسحب وتُسرّح تلقائياً وفوراً إذا نفد رصيد الخزينة.
              </div>
              {activeMercs.length > 0 && (
                <div className="mt-1.5 flex items-center justify-between rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-[10px]">
                  <span className="text-slate-300">إجمالي الصيانة الشهرية</span>
                  <strong className="text-rose-300">{totalUpkeep.toFixed(1)} مليار $/شهر</strong>
                </div>
              )}
            </div>

            {/* Active Contracts */}
            {activeMercs.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-emerald-300">العقود النشطة حالياً</div>
                {activeMercs.map((mc) => (
                  <div
                    key={mc.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/20 p-2.5 text-[11px]"
                  >
                    <div>
                      <div className="font-bold text-slate-100">{mc.nameAr}</div>
                      <div className="text-[10px] text-emerald-300">صيانة: {mc.monthlyUpkeepB} مليار $/شهر</div>
                    </div>
                    {isPlayer && (
                      <button
                        type="button"
                        onClick={() => {
                          sendCommand(
                            { type: 'dismissMercenary', country: playerCountry, contractId: mc.id },
                            `تم إنهاء عقد ${mc.nameAr}`,
                          );
                        }}
                        className="rounded-md border border-rose-500/50 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25"
                      >
                        إنهاء العقد
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Available PMC Pool */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-slate-200">العقود المتاحة للتعاقد</div>
              {MERCENARY_CONTRACT_TYPES.map((type: MercenaryContractType) => {
                const def = MERCENARY_POOL[type];
                const isAlreadyHired = activeMercs.some((mc) => mc.type === type);
                const capReached = activeMercs.length >= MAX_ACTIVE_MERCENARY_CONTRACTS;
                const canAfford = treasury >= def.upfrontCostB;
                const canHire = isPlayer && !isAlreadyHired && !capReached && canAfford;
                const stats = computeDivisionStats(
                  { id: `pmc_${type}`, nameAr: def.nameAr, battalions: def.battalions, supportCompanies: def.supportCompanies },
                  null,
                  Math.max(2, detail?.industryLevel ?? 2),
                );
                return (
                  <div
                    key={type}
                    onMouseEnter={() =>
                      setHoverInfo({
                        title: def.nameAr,
                        subtitle: `خبرة قتالية ${def.experience}% · ${def.battalions.length} كتائب`,
                        costLabel: `${def.upfrontCostB} مليار $ مقدماً · ${def.monthlyUpkeepB}/شهر`,
                        pros: [
                          'صفر استنزاف من القوة البشرية الوطنية والمخزون',
                          `هجوم ${stats.softAttack.toFixed(0)} · دفاع ${stats.defense.toFixed(0)} · تنظيم ${stats.organization.toFixed(0)}`,
                        ],
                        cons: [
                          `صيانة شهرية عالية (${def.monthlyUpkeepB} مليار $)`,
                          `ترفع التوتر العالمي +${def.tensionDelta}%`,
                          'تنسحب تلقائياً إذا نفدت الخزينة',
                        ],
                      })
                    }
                    onMouseLeave={() => setHoverInfo(null)}
                    className="rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 text-[11px]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-100">{def.nameAr}</div>
                        <div className="mt-0.5 text-[10px] text-slate-400">{def.descAr}</div>
                      </div>
                      <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                        {def.upfrontCostB}B$
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px]">
                      <div className="rounded bg-slate-950/70 py-1">
                        <span className="text-slate-400">هجوم </span>
                        <strong className="text-sky-300">{stats.softAttack.toFixed(0)}</strong>
                      </div>
                      <div className="rounded bg-slate-950/70 py-1">
                        <span className="text-slate-400">دفاع </span>
                        <strong className="text-emerald-300">{stats.defense.toFixed(0)}</strong>
                      </div>
                      <div className="rounded bg-slate-950/70 py-1">
                        <span className="text-slate-400">شهرياً </span>
                        <strong className="text-rose-300">{def.monthlyUpkeepB}B$</strong>
                      </div>
                    </div>
                    {isPlayer && (
                      <button
                        type="button"
                        disabled={!canHire}
                        onClick={() => {
                          sendCommand(
                            { type: 'hireMercenary', country: playerCountry, contractType: type },
                            `تم التعاقد مع ${def.nameAr}`,
                          );
                        }}
                        className="mt-2 w-full rounded-lg border border-sky-400/45 bg-sky-500/15 py-1.5 text-[11px] font-bold text-sky-100 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {isAlreadyHired
                          ? 'العقد نشط حالياً'
                          : capReached
                            ? `تم بلوغ الحد الأقصى (${MAX_ACTIVE_MERCENARY_CONTRACTS})`
                            : !canAfford
                              ? `الرصيد غير كافٍ (${def.upfrontCostB}B$)`
                              : `تعاقد (${def.upfrontCostB} مليار $)`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {!isPlayer && (
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
          <ShieldAlert size={12} />
          <span>يمكنك تجنيد القوات وتعديل القوالب وتعيين الجنرالات من لوحة دولتك فقط.</span>
        </div>
      )}

      {/* Bottom-Right Instant Hover Tooltip (Arabic RTL) */}
      {hoverInfo && (
        <div
          dir="rtl"
          className="pointer-events-none fixed right-4 bottom-4 z-50 w-80 rounded-xl border border-sky-400/50 bg-[#0b1120]/96 p-3.5 text-right shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div>
              <div className="text-xs font-extrabold text-slate-100">{hoverInfo.title}</div>
              <div className="text-[10px] font-bold text-sky-300">{hoverInfo.subtitle}</div>
            </div>
            {hoverInfo.ppCost !== undefined && (
              <span className="flex shrink-0 items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                <Crown size={10} />
                {hoverInfo.ppCost} ن.س
              </span>
            )}
          </div>

          {hoverInfo.costLabel && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-300">الكلفة</span>
              <strong className="text-amber-300">{hoverInfo.costLabel}</strong>
            </div>
          )}

          <div className="mt-2 space-y-1">
            <div className="text-[10px] font-extrabold text-emerald-400">الميزات</div>
            {hoverInfo.pros.map((item, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-300">
                <span>•</span>
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-2 space-y-1">
            <div className="text-[10px] font-extrabold text-rose-400">الكلفة / السلبيات</div>
            {hoverInfo.cons.map((item, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-[11px] text-rose-300">
                <span>•</span>
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
