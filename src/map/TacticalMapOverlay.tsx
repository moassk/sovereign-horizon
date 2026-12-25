import { getSeaBorders, getSeaTile, getSeaTiles } from '../data/tiles';
import { fleetTileId } from '../sim-core/naval';
import { useUnitLens } from '../ui/LensBar';
import { getTile } from '../data/tiles';
import { divisionTileId } from '../sim-core/theater';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { AlertTriangle, Crosshair, Layers, Plane, Ship, Swords, X } from 'lucide-react';
import { COUNTRIES } from '../data';
import {
  AIRDROP_UI_AR,
  countryNameAr,
  divisionCounterTitleAr,
  formatSoldiersApproxAr,
  formatSoldiersAr,
  FRONT_PLAN_AR,
  MAP_CONTROLS_AR,
  PLAIN_LABEL_AR,
  MAP_UI_AR,
} from '../i18n/ar';
import {
  computeZoneDistanceKm,
  evaluateAirdropConditions,
  getCountryStrategicZones,
  getStrategicZoneById,
  isParatrooperDivision,
  SEA_ZONE_DEFS,
  type ActiveBattle,
  type AirMissionType,
  type CountryDetailView,
  type DivisionUnit,
  type NavalFleet,
  type NavalMissionType,
  type SeaZoneId,
  type StrategicZoneDef,
} from '../sim-core';
import { useSimStore } from '../ui/store';
import { registerKey } from '../ui/keyboard';
import { SelectionPanel } from '../ui/SelectionPanel';
import { BattleWindow } from '../ui/BattleWindow';
import { findTileAt } from './tileGeoJson';
import { boxBetween, classifyPointerGesture, divisionsInBox, isDragGesture, type SelectionBox } from './boxSelect';
import { buildToothedFrontPath, frontPlanStyle, lineToTileIds, type LngLatPoint } from './frontPlanDraw';
import {
  AirRoleIconSvg,
  CasBomberSvg,
  ContainerShipSvg,
  CountryMiniFlag,
  DIVISION_ICON_TONE,
  DivisionIconSvg,
  FighterJetSvg,
  getDivisionIconKind,
  getGroundUnitSpriteSrc,
  NavalRoleIconSvg,
  OilTankerSvg,
  TransportShipSvg,
  UnitSprite,
  WarshipSvg,
} from './unitSprites';
import { zoomBand } from './MapLabelsCanvas';
import { cameraKey, passGesturesToMap, publishMarkerBoxes, viewSize } from './markerLayout';
import { buildScene, fleetSeaNameAr, type AirGroup, type DivisionStack, type MoveTarget, type SceneMarker } from './markerScene';
import { Bidi, isolateNumbers } from '../i18n/numberFormat';

interface TacticalMapOverlayProps {
  map: MapLibreMap | null;
  /** The player's country name, placed clear of the markers. */
  playerName?: { lon: number; lat: number; nameAr: string } | null;
}

const NAVAL_MISSION_AR: Record<NavalMissionType, string> = {
  supremacy: 'سيادة بحرية',
  escortConvoys: 'مرافقة قوافل',
  raidConvoys: 'إغارة',
  amphibiousSupport: 'إنزال',
};


function resolveZoneCoords(zoneId: string): { lng: number; lat: number; nameAr: string } | null {
  const land = getStrategicZoneById(zoneId);
  if (land) return { lng: land.lng, lat: land.lat, nameAr: land.nameAr };
  const sea = SEA_ZONE_DEFS[zoneId as SeaZoneId];
  if (sea) return { lng: sea.lng, lat: sea.lat, nameAr: sea.nameAr };
  return null;
}

function headingDeg(x1: number, y1: number, x2: number, y2: number): number {
  return (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
}

function project(map: MapLibreMap | null, lng: number, lat: number): { x: number; y: number } | null {
  if (!map) return null;
  const pt = map.project([lng, lat]);
  return { x: pt.x, y: pt.y };
}

/** The player's divisions, those of enemies at war (always), then the inspected country's. */
export function visibleDivisionList(
  playerDetail: CountryDetailView | null,
  selectedDetail: CountryDetailView | null,
  selectedCountry: number | null,
  playerCountry: number,
): DivisionUnit[] {
  const list: DivisionUnit[] = [...(playerDetail?.divisions ?? [])];
  const enemies = playerDetail?.enemyForces ?? [];
  for (const force of enemies) list.push(...force.divisions);
  if (
    selectedDetail &&
    selectedCountry !== null &&
    selectedCountry !== playerCountry &&
    !enemies.some((f) => f.countryIndex === selectedCountry)
  ) {
    list.push(...(selectedDetail.divisions ?? []));
  }
  return list;
}

/** Men under arms in a stack: each division's manpower at its current strength. Mercenaries are not counted. */
export function stackSoldiers(divs: readonly DivisionUnit[]): number {
  return Math.round(
    divs.reduce((sum, d) => sum + (d.isMercenary ? 0 : (d.stats.manpowerCost * d.strength) / 100), 0),
  );
}

/** Own fleets are solid pills, allied ones soft green boxes; friendly foreign fleets are neutral slate, only hostile fleets are red. */
export function fleetBadgeShape(isPlayer: boolean, isAllied = false, isHostile = false): string {
  if (isPlayer) return 'rounded-full border-solid px-2 border-ocean hover:border-gold/70';
  if (isAllied) return 'rounded-md border-double px-1.5 border-air-green';
  return isHostile
    ? 'rounded-none border-dashed px-1.5 border-contested-red'
    : 'rounded-none border-dashed px-1.5 border-slate-400/80';
}

/** The sea tile under a click, when the click is not far from any. */
export function nearestSeaTile(lng: number, lat: number) {
  let best: ReturnType<typeof getSeaTiles>[number] | undefined;
  let bestD = 12 ** 2; // degrees squared: ignore clicks nowhere near a sea anchor
  for (const tile of getSeaTiles()) {
    const d = (tile.center[0] - lng) ** 2 + (tile.center[1] - lat) ** 2;
    if (d < bestD) [bestD, best] = [d, tile];
  }
  return best;
}

function markerKey(d: SceneMarker['data']): string {
  switch (d.kind) {
    case 'battle':
      return `btl-${d.battle.id}`;
    case 'counter':
      return `div-${d.stack.ownerIndex}-${d.stack.zone.id}`;
    case 'name':
      return 'name';
    case 'target':
      return `dst-${d.target.zone.id}`;
    case 'eta':
      return `eta-${d.id}`;
    case 'air':
      return `air-${d.entry.zoneId}`;
    case 'fleet':
      return `flt-${d.fleet.id}`;
    case 'convoy':
      return `cnv-${d.route.id}`;
  }
}

export function TacticalMapOverlay({ map, playerName = null }: TacticalMapOverlayProps) {
  const [, setTick] = useState(0);
  const lastCamSigRef = useRef<string>('');
  const [hoveredBattleId, setHoveredBattleId] = useState<number | null>(null);
  const [activeFleetPopoverId, setActiveFleetPopoverId] = useState<number | null>(null);
  const [airPopoverZoneId, setAirPopoverZoneId] = useState<string | null>(null);
  const [airdropTargetZoneId, setAirdropTargetZoneId] = useState<string>('');

  const phase = useSimStore((s) => s.phase);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const selectedCountry = useSimStore((s) => s.selectedCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const activeBattles = useSimStore((s) => s.activeBattles);
  const fleets = useSimStore((s) => s.fleets);
  const convoyRoutes = useSimStore((s) => s.convoyRoutes);
  const day = useSimStore((s) => s.day);
  const airAssignments = useSimStore((s) => s.airAssignments);
  const wars = useSimStore((s) => s.wars);
  const zoneControl = useSimStore((s) => s.zoneControl);
  const selectedDivisionIds = useSimStore((s) => s.selectedDivisionIds);
  const selectedBattleId = useSimStore((s) => s.selectedBattleId);
  const selectDivisions = useSimStore((s) => s.selectDivisions);
  const clearDivisionSelection = useSimStore((s) => s.clearDivisionSelection);
  const selectBattle = useSimStore((s) => s.selectBattle);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const legacyMapControls = useSimStore((s) => s.legacyMapControls);
  const frontDrawMode = useSimStore((s) => s.frontDrawMode);
  const setFrontDrawMode = useSimStore((s) => s.setFrontDrawMode);
  const selectedGeneralId = useSimStore((s) => s.selectedGeneralId);
  const lastCommandError = useSimStore((s) => s.lastCommandError);
  const [drawnPoints, setDrawnPoints] = useState<LngLatPoint[]>([]);
  const [pointerRefusal, setPointerRefusal] = useState<{ x: number; y: number; text: string } | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 320, y: 240 });
  const lastShownErrKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useEffect(() => {
    if (!lastCommandError || lastCommandError.countryIndex !== playerCountry) return;
    const errKey = `${lastCommandError.day}:${lastCommandError.code}:${lastCommandError.messageAr}`;
    if (lastShownErrKeyRef.current === errKey) return;
    lastShownErrKeyRef.current = errKey;
    setPointerRefusal({
      x: lastPointerRef.current.x,
      y: lastPointerRef.current.y,
      text: lastCommandError.messageAr,
    });
    const timer = setTimeout(() => setPointerRefusal(null), 2400);
    return () => clearTimeout(timer);
  }, [lastCommandError, playerCountry]);

  // Interactive front-line / attack-arrow drawing on the map when frontDrawMode is active.
  useEffect(() => {
    if (!map || !frontDrawMode) return;
    const canvas = map.getCanvas();
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const bounds = canvas.getBoundingClientRect();
      const toLngLat = (m: MouseEvent): LngLatPoint => {
        const ll = map.unproject([m.clientX - bounds.left, m.clientY - bounds.top]);
        return { lng: ll.lng, lat: ll.lat };
      };
      const pts: LngLatPoint[] = [toLngLat(e)];
      setDrawnPoints(pts);
      const onMove = (m: MouseEvent) => {
        pts.push(toLngLat(m));
        setDrawnPoints([...pts]);
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        setDrawnPoints([]);
        const tiles = lineToTileIds(pts);
        const targetTile = tiles[tiles.length - 1];
        const targetZone = targetTile ? getStrategicZoneById(getTile(targetTile)?.zoneId ?? '') : undefined;
        const targetCountry =
          targetZone && targetZone.countryIndex !== playerCountry
            ? targetZone.countryIndex
            : (wars.find((w) => w.attacker === playerCountry || w.defender === playerCountry)?.defender ??
                playerCountry);
        const genIds = selectedGeneralId !== null ? [selectedGeneralId] : (playerDetail?.generals.map((g) => g.id) ?? []);
        sendCommand({
          type: 'setFrontPlan',
          country: playerCountry,
          targetCountry,
          generalIds: genIds,
          ...(frontDrawMode === 'front' ? { frontTiles: tiles } : { goalTiles: tiles }),
        });
        setFrontDrawMode(null);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp, { once: true });
    };
    canvas.addEventListener('mousedown', onDown, { capture: true });
    return () => {
      canvas.removeEventListener('mousedown', onDown, { capture: true });
      setDrawnPoints([]);
    };
  }, [map, frontDrawMode, playerCountry, selectedGeneralId, playerDetail, wars, sendCommand, setFrontDrawMode]);

  // Sync overlay coordinates synchronously with MapLibre camera movement (pan, wheel zoom, inertia, resize)
  useEffect(() => {
    if (!map) return;

    const syncCamera = (force = false) => {
      const sig = cameraKey(map);
      if (!force && sig === lastCamSigRef.current) return;
      lastCamSigRef.current = sig;
      setTick((t) => t + 1);
    };

    const onCameraEvent = () => syncCamera(false);
    const onResizeEvent = () => syncCamera(true);

    syncCamera(true);
    map.on('move', onCameraEvent);
    map.on('render', onCameraEvent);
    map.on('resize', onResizeEvent);
    map.on('load', onResizeEvent);
    window.addEventListener('resize', onResizeEvent);

    return () => {
      map.off('move', onCameraEvent);
      map.off('render', onCameraEvent);
      map.off('resize', onResizeEvent);
      map.off('load', onResizeEvent);
      window.removeEventListener('resize', onResizeEvent);
    };
  }, [map]);

  // Navy lens: a click on open water sends the selected fleet to that tile.
  const lens = useUnitLens((s) => s.lens);
  useEffect(() => {
    if (!map || activeFleetPopoverId === null) return;
    const onClick = (e: { point: { x: number; y: number }; lngLat: { lng: number; lat: number } }) => {
      const fleet = useSimStore.getState().fleets.find((f) => f.id === activeFleetPopoverId);
      if (!fleet || map.queryRenderedFeatures([e.point.x, e.point.y], { layers: ['country-fill'] }).length > 0) return;
      const tile = nearestSeaTile(e.lngLat.lng, e.lngLat.lat);
      if (!tile) return;
      sendCommand(
        {
          type: 'setFleetMission',
          country: playerCountry,
          fleetId: fleet.id,
          mission: fleet.mission,
          seaZoneId: tile.zoneId,
          seaTileId: tile.id,
        },
        MAP_UI_AR.marchOrdered(SEA_ZONE_DEFS[tile.zoneId].nameAr),
      );
    };
    map.on('click', onClick);
    return () => {
      map.off('click', onClick);
    };
  }, [map, activeFleetPopoverId, playerCountry, sendCommand]);

  // Divisions shown on map: player, every nation at war with the player, and the inspected country.
  const visibleDivisions = useMemo(
    () => visibleDivisionList(playerDetail, selectedDetail, selectedCountry, playerCountry),
    [playerDetail, selectedDetail, selectedCountry, playerCountry],
  );

  // Group divisions by current zoneId to prevent visual stacking overlap
  const divisionStacks = useMemo(() => {
    const map = new Map<string, DivisionStack>();
    for (const d of visibleDivisions) {
      const z = getStrategicZoneById(d.zoneId);
      if (!z) continue;
      const key = `${d.countryIndex}:${d.zoneId}`;
      const existing = map.get(key);
      if (existing) {
        existing.divs.push(d);
      } else {
        map.set(key, { zone: z, divs: [d], ownerIndex: d.countryIndex });
      }
    }
    return Array.from(map.values());
  }, [visibleDivisions]);

  // Active movement arrows for visible divisions
  const movementArrows = useMemo(() => {
    const arrows: Array<{
      id: number;
      way: Array<[number, number]>;
      etaDays?: number;
      isSea: boolean;
      isAttack: boolean;
      progress: number;
      isPlayer: boolean;
    }> = [];
    for (const d of visibleDivisions) {
      if (!d.targetZoneId) continue;
      // The way still to walk: the tile it stands on, then every tile of the path.
      const way = [divisionTileId(d), ...(d.path ?? [d.targetZoneId])]
        .map((id) => getTile(id)?.center)
        .filter((c): c is [number, number] => c !== undefined);
      if (way.length < 2) continue;
      arrows.push({
        id: d.id,
        way,
        etaDays: playerDetail?.marchEta?.[d.id],
        isSea: d.moveSeaZoneId !== null,
        isAttack: Boolean(d.targetZoneId && playerDetail?.hostileZones?.includes(d.targetZoneId)),
        progress: d.moveProgress,
        isPlayer: d.countryIndex === playerCountry,
      });
    }
    return arrows;
  }, [visibleDivisions, playerCountry, playerDetail]);

  // Valid destination zones when player selects one or more divisions
  const moveTargets = useMemo(() => {
    if (selectedDivisionIds.length === 0 || !playerDetail) return [];
    const selDivs = playerDetail.divisions.filter((d) => selectedDivisionIds.includes(d.id));
    if (selDivs.length === 0) return [];
    const fromIds = new Set(selDivs.map((d) => d.zoneId));
    const targetMap = new Map<string, MoveTarget>();

    for (const d of selDivs) {
      const from = getStrategicZoneById(d.zoneId);
      if (!from) continue;
      for (const nid of from.landNeighbors) {
        if (fromIds.has(nid)) continue;
        const z = getStrategicZoneById(nid);
        if (z && !targetMap.has(nid)) {
          targetMap.set(nid, { zone: z, isSea: false });
        }
      }
      for (const sl of from.seaLinks) {
        if (fromIds.has(sl.targetZoneId)) continue;
        const z = getStrategicZoneById(sl.targetZoneId);
        if (z && !targetMap.has(sl.targetZoneId)) {
          targetMap.set(sl.targetZoneId, { zone: z, isSea: true, seaZoneId: sl.seaZoneId });
        }
      }
    }
    // The engine refuses neutral ground, so only our own, friendly and enemy zones are offered.
    const open = new Set([playerCountry, ...(playerDetail.allies ?? []), ...(playerDetail.accessTo ?? [])]);
    return Array.from(targetMap.values()).filter(
      ({ zone }) =>
        open.has(zoneControl[zone.id] ?? zone.countryIndex) || (playerDetail.hostileZones?.includes(zone.id) ?? false),
    );
  }, [selectedDivisionIds, playerDetail, playerCountry, zoneControl]);

  // Rail mode (B): destinations are any of our own zones joined to us by rail.
  const [railMode, setRailMode] = useState(false);
  useEffect(
    () =>
      registerKey('b', () => {
        if (useSimStore.getState().selectedDivisionIds.length === 0) return false;
        setRailMode((on) => !on);
        return true;
      }),
    [],
  );
  useEffect(() => {
    if (selectedDivisionIds.length === 0) setRailMode(false);
  }, [selectedDivisionIds]);

  // Box select & map pan controls:
  // New mode (default): left-drag box-selects own divisions; right-drag / middle-drag / arrow keys / screen edge pan; short right-click marches.
  // Legacy mode: MapLibre default left-drag pans; Shift+left-drag box-selects; right-click marches.
  const [box, setBox] = useState<SelectionBox | null>(null);
  const ownDivisionsRef = useRef<DivisionUnit[]>([]);
  ownDivisionsRef.current = playerDetail?.divisions ?? [];

  useEffect(() => {
    if (!map) return;
    map.boxZoom?.disable();
    const canvas = map.getCanvas();

    if (legacyMapControls) {
      map.dragPan?.enable();
    } else {
      map.dragPan?.disable();
    }

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onMouseDown = (e: MouseEvent) => {
      const bounds = canvas.getBoundingClientRect();
      const at = (m: MouseEvent) => ({ x: m.clientX - bounds.left, y: m.clientY - bounds.top });
      const start = at(e);

      // Left-button box selection (always in new mode, or with Shift in legacy mode)
      if (e.button === 0 && (!legacyMapControls || e.shiftKey)) {
        if (legacyMapControls) e.preventDefault();
        let dragging = false;
        const onMove = (m: MouseEvent) => {
          const cur = at(m);
          if (!dragging && isDragGesture(start, cur)) dragging = true;
          if (dragging) setBox(boxBetween(start, cur));
        };
        const onUp = (u: MouseEvent) => {
          window.removeEventListener('mousemove', onMove);
          setBox(null);
          if (!dragging) return;
          const ids = divisionsInBox(
            ownDivisionsRef.current,
            boxBetween(start, at(u)),
            (lng, lat) => project(map, lng, lat),
          );
          if (ids.length > 0) selectDivisions(ids);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp, { once: true });
        return;
      }

      // Right-button or middle-button: pan on drag; short right-click marches selected divisions
      if (e.button === 2 || e.button === 1) {
        e.preventDefault();
        let prev = { x: e.clientX, y: e.clientY };
        const onMove = (m: MouseEvent) => {
          const dx = m.clientX - prev.x;
          const dy = m.clientY - prev.y;
          prev = { x: m.clientX, y: m.clientY };
          if (dx !== 0 || dy !== 0) {
            map.panBy([-dx, -dy], { animate: false });
          }
        };
        const onUp = (u: MouseEvent) => {
          window.removeEventListener('mousemove', onMove);
          if (e.button === 2 && classifyPointerGesture(start, at(u)) === 'click') {
            const st = useSimStore.getState();
            const ids = st.selectedDivisionIds;
            if (ids.length === 0) return;
            const lngLat = map.unproject([at(u).x, at(u).y]);
            const tile = findTileAt(lngLat.lng, lngLat.lat);
            if (!tile) return;
            const tz = getStrategicZoneById(tile.zoneId);
            const zoneOwner = st.annexedZones[tile.zoneId]?.owner ?? tz?.countryIndex;
            const isEnemyZone =
              zoneOwner !== undefined &&
              zoneOwner !== playerCountry &&
              st.wars.some(
                (w) =>
                  (w.attacker === playerCountry && w.defender === zoneOwner) ||
                  (w.defender === playerCountry && w.attacker === zoneOwner),
              );
            if (isEnemyZone) {
              sendCommand(
                { type: 'occupyZone', country: playerCountry, divisionIds: ids, zoneId: tile.zoneId },
                MAP_UI_AR.marchOrdered(tz?.nameAr ?? ''),
              );
            } else {
              for (const divisionId of ids) {
                sendCommand(
                  { type: 'moveDivision', country: playerCountry, divisionId, targetZoneId: tile.zoneId, targetTileId: tile.id },
                  MAP_UI_AR.marchOrdered(tz?.nameAr ?? ''),
                );
              }
            }
          }
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp, { once: true });
      }
    };

    // Arrow keys pan the map when not typing in an input
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      const step = 90;
      if (e.key === 'ArrowUp') { e.preventDefault(); map.panBy([0, -step], { duration: 120 }); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); map.panBy([0, step], { duration: 120 }); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); map.panBy([-step, 0], { duration: 120 }); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); map.panBy([step, 0], { duration: 120 }); }
    };

    // Gentle screen-edge panning in new mode
    let edgeRaf = 0;
    const pointer = { x: -1, y: -1, active: false };
    const onWinMove = (e: MouseEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = e.target === canvas;
    };
    const onWinLeave = () => { pointer.active = false; };
    const tickEdge = () => {
      if (!legacyMapControls && pointer.active) {
        const margin = 16;
        const speed = 10;
        let dx = 0;
        let dy = 0;
        if (pointer.x >= 0 && pointer.x < margin) dx = -speed;
        else if (pointer.x > window.innerWidth - margin) dx = speed;
        if (pointer.y > 96 && pointer.y < 96 + margin) dy = -speed;
        else if (pointer.y > window.innerHeight - margin) dy = speed;
        if (dx !== 0 || dy !== 0) map.panBy([dx, dy], { animate: false });
      }
      edgeRaf = requestAnimationFrame(tickEdge);
    };
    edgeRaf = requestAnimationFrame(tickEdge);

    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousemove', onWinMove, { passive: true });
    window.addEventListener('mouseleave', onWinLeave);

    return () => {
      cancelAnimationFrame(edgeRaf);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousemove', onWinMove);
      window.removeEventListener('mouseleave', onWinLeave);
      map.dragPan?.enable();
    };
  }, [map, legacyMapControls, playerCountry, selectDivisions, sendCommand]);

  const railTargets = useMemo(
    () => getCountryStrategicZones(playerCountry).map((zone) => ({ zone, isSea: false })),
    [playerCountry],
  );

  // Frontline highlight segments for active wars involving the player
  const frontlineSegments = useMemo(() => {
    const segs: Array<{ a: StrategicZoneDef; b: StrategicZoneDef }> = [];
    if (wars.length === 0) return segs;
    const seen = new Set<string>();
    for (const w of wars) {
      if (w.attacker !== playerCountry && w.defender !== playerCountry) continue;
      const enemy = w.attacker === playerCountry ? w.defender : w.attacker;
      const myDivZones = new Set(
        (playerDetail?.divisions ?? []).map((d) => d.zoneId),
      );
      for (const zId of myDivZones) {
        const z = getStrategicZoneById(zId);
        if (!z) continue;
        for (const nid of z.landNeighbors) {
          const nz = getStrategicZoneById(nid);
          if (nz && nz.countryIndex === enemy) {
            const key = [z.id, nz.id].sort().join('|');
            if (!seen.has(key)) {
              seen.add(key);
              segs.push({ a: z, b: nz });
            }
          }
        }
      }
    }
    return segs;
  }, [wars, playerCountry, playerDetail]);

  // Group air assignments per zoneId
  const airByZone = useMemo(() => {
    const map = new Map<string, AirGroup>();
    for (const a of airAssignments) {
      const coords = resolveZoneCoords(a.targetZoneId);
      if (!coords) continue;
      const cur = map.get(a.targetZoneId) ?? {
        zoneId: a.targetZoneId,
        coords,
        fighters: 0,
        cas: 0,
        playerHas: false,
      };
      cur.fighters += a.fighters;
      cur.cas += a.casBombers;
      if (a.countryIndex === playerCountry) cur.playerHas = true;
      map.set(a.targetZoneId, cur);
    }
    return Array.from(map.values());
  }, [airAssignments, playerCountry]);

  const activeBattle: ActiveBattle | null = useMemo(() => {
    const id = selectedBattleId ?? hoveredBattleId;
    if (id === null) return null;
    return activeBattles.find((b) => b.id === id) ?? null;
  }, [activeBattles, selectedBattleId, hoveredBattleId]);

  const activeFleet: NavalFleet | null = useMemo(() => {
    if (activeFleetPopoverId === null) return null;
    return fleets.find((f) => f.id === activeFleetPopoverId) ?? null;
  }, [fleets, activeFleetPopoverId]);

  // Selected paratrooper divisions & airdrop condition evaluation (P3.3)
  const selectedParatroopers = useMemo(() => {
    if (selectedDivisionIds.length === 0 || !playerDetail) return [];
    return playerDetail.divisions.filter(
      (d) =>
        selectedDivisionIds.includes(d.id) &&
        isParatrooperDivision(d, playerDetail.divisionTemplates),
    );
  }, [selectedDivisionIds, playerDetail]);

  const airdropCandidates = useMemo(() => {
    if (selectedParatroopers.length === 0) return [];
    const originZone = getStrategicZoneById(selectedParatroopers[0].zoneId);
    if (!originZone) return [];

    const enemySet = new Set<number>();
    for (const w of wars) {
      if (w.attacker === playerCountry) enemySet.add(w.defender);
      else if (w.defender === playerCountry) enemySet.add(w.attacker);
    }

    const list: Array<{ zone: StrategicZoneDef; labelAr: string; distanceKm: number; isEnemy: boolean }> = [];
    for (const enemyIdx of enemySet) {
      const cName = countryNameAr(enemyIdx);
      for (const z of getCountryStrategicZones(enemyIdx)) {
        if (z.id === originZone.id) continue;
        list.push({
          zone: z,
          labelAr: `${z.nameAr} (${cName})`,
          distanceKm: computeZoneDistanceKm(originZone, z),
          isEnemy: true,
        });
      }
    }
    for (const z of getCountryStrategicZones(playerCountry)) {
      if (z.id === originZone.id) continue;
      list.push({
        zone: z,
        labelAr: z.nameAr,
        distanceKm: computeZoneDistanceKm(originZone, z),
        isEnemy: false,
      });
    }
    list.sort((a, b) => {
      if (a.isEnemy !== b.isEnemy) return a.isEnemy ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    });
    return list;
  }, [selectedParatroopers, wars, playerCountry]);

  useEffect(() => {
    if (airdropCandidates.length === 0) {
      if (airdropTargetZoneId !== '') setAirdropTargetZoneId('');
      return;
    }
    if (!airdropCandidates.some((c) => c.zone.id === airdropTargetZoneId)) {
      setAirdropTargetZoneId(airdropCandidates[0].zone.id);
    }
  }, [airdropCandidates, airdropTargetZoneId]);

  const airdropEvaluation = useMemo(() => {
    if (selectedParatroopers.length === 0 || !playerDetail || !airdropTargetZoneId) return null;
    const primaryPara = selectedParatroopers[0];
    const fromZone = getStrategicZoneById(primaryPara.zoneId);
    const toZone = getStrategicZoneById(airdropTargetZoneId);
    if (!fromZone || !toZone) return null;

    const enemySet = new Set<number>();
    for (const w of wars) {
      if (w.attacker === playerCountry) enemySet.add(w.defender);
      else if (w.defender === playerCountry) enemySet.add(w.attacker);
    }
    let friendlyFighters = 0;
    let hostileFighters = 0;
    for (const a of airAssignments) {
      if (a.targetZoneId !== airdropTargetZoneId || a.fighters <= 0) continue;
      if (a.countryIndex === playerCountry) friendlyFighters += a.fighters;
      else if (enemySet.has(a.countryIndex)) hostileFighters += a.fighters;
    }
    const airSuperiority =
      friendlyFighters <= 0
        ? 0
        : hostileFighters <= 0
          ? 1
          : Math.round((friendlyFighters / (friendlyFighters + hostileFighters)) * 100) / 100;

    return evaluateAirdropConditions({
      hasParatroopers: true,
      transportPlanes: playerDetail.equipmentStockpile.transportPlanes ?? 0,
      airSuperiority,
      fromZone,
      toZone,
      organization: primaryPara.organization,
      maxOrganization: primaryPara.stats.organization,
    });
  }, [selectedParatroopers, playerDetail, airdropTargetZoneId, wars, playerCountry, airAssignments]);

  const handleLaunchAirdrop = () => {
    if (!airdropEvaluation?.ok || !airdropTargetZoneId || selectedParatroopers.length === 0) return;
    const tz = getStrategicZoneById(airdropTargetZoneId);
    const toast = tz ? AIRDROP_UI_AR.launchedToast(tz.nameAr) : undefined;
    for (const div of selectedParatroopers) {
      sendCommand(
        {
          type: 'moveDivision',
          country: playerCountry,
          divisionId: div.id,
          targetZoneId: airdropTargetZoneId,
          airdrop: true,
        },
        toast,
      );
    }
  };

  // Every marker on the map, placed so that none covers another. Computed once per camera position.
  const scene = useMemo(() => {
    // Marches to one place share a label: «يصل خلال 5–17 يومًا».
    const etas = new Map<string, { id: string; lng: number; lat: number; first: number; last: number }>();
    for (const a of movementArrows) {
      if (a.etaDays === undefined) continue;
      const [lng, lat] = a.way[a.way.length - 1]!;
      const id = `${lng}|${lat}`;
      const seen = etas.get(id);
      etas.set(id, {
        id,
        lng,
        lat,
        first: Math.min(a.etaDays, seen?.first ?? a.etaDays),
        last: Math.max(a.etaDays, seen?.last ?? a.etaDays),
      });
    }
    const input = {
      playerCountry,
      battles: activeBattles,
      stacks: divisionStacks,
      selectedDivisionIds,
      playerName,
      targets: selectedDivisionIds.length === 0 ? [] : railMode ? railTargets : moveTargets,
      etas: [...etas.values()].map((e) => ({ ...e, text: MAP_UI_AR.arrivesBetween(e.first, e.last) })),
      air: airByZone,
      fleets,
      convoys: convoyRoutes,
      day,
      navyLens: lens === 'navy',
      unitLens: lens,
    };
    let cached: { sig: string; markers: SceneMarker[] } | null = null;
    return (): SceneMarker[] => {
      if (!map) return [];
      const sig = cameraKey(map);
      if (cached?.sig !== sig) {
        cached = { sig, markers: buildScene(input, map.getZoom(), (lng, lat) => project(map, lng, lat)) };
      }
      return cached.markers;
    };
  }, [
    map, playerCountry, activeBattles, divisionStacks, selectedDivisionIds, playerName, railMode, railTargets,
    moveTargets, movementArrows, airByZone, fleets, convoyRoutes, day, lens,
  ]);

  // Country names on the canvas keep clear of these markers.
  const playing = phase === 'playing';
  useEffect(() => {
    if (!playing) return;
    publishMarkerBoxes(() => scene().map((m) => m.box));
    return () => publishMarkerBoxes(null);
  }, [scene, playing]);

  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!map || !root) return;
    return passGesturesToMap(root, map.getCanvas());
  }, [map, root]);

  if (phase !== 'playing') return null;

  if (!map) return null;

  const handleIssueMove = (targetZoneId: string) => {
    const tz = getStrategicZoneById(targetZoneId);
    if (railMode) {
      for (const divId of selectedDivisionIds) {
        sendCommand(
          { type: 'railRedeploy', country: playerCountry, divisionId: divId, targetZoneId },
          tz ? MAP_UI_AR.railOrdered(tz.nameAr) : undefined,
        );
      }
      setRailMode(false);
      return;
    }
    const st = useSimStore.getState();
    const zoneOwner = st.annexedZones[targetZoneId]?.owner ?? tz?.countryIndex;
    const isEnemyZone =
      zoneOwner !== undefined &&
      zoneOwner !== playerCountry &&
      st.wars.some(
        (w) =>
          (w.attacker === playerCountry && w.defender === zoneOwner) ||
          (w.defender === playerCountry && w.attacker === zoneOwner),
      );
    const toast = tz ? `تم إصدار أمر تحريك إلى ${tz.nameAr}` : undefined;
    if (isEnemyZone && selectedDivisionIds.length > 0) {
      sendCommand(
        {
          type: 'occupyZone',
          country: playerCountry,
          divisionIds: selectedDivisionIds,
          zoneId: targetZoneId,
        },
        toast,
      );
      return;
    }
    for (const divId of selectedDivisionIds) {
      sendCommand(
        {
          type: 'moveDivision',
          country: playerCountry,
          divisionId: divId,
          targetZoneId,
        },
        toast,
      );
    }
  };

  const handleQuickAirAssign = (zoneId: string, mission: AirMissionType) => {
    const fighters = mission === 'airSuperiority' ? 20 : 0;
    const casBombers = mission === 'cas' ? 15 : 0;
    sendCommand(
      {
        type: 'assignAirMission',
        country: playerCountry,
        targetZoneId: zoneId,
        mission,
        fighters,
        casBombers,
      },
      mission === 'cas' ? 'تم إرسال سرب دعم جوي قريب' : 'تم إرسال سرب سيادة جوية',
    );
    setAirPopoverZoneId(null);
  };

  const selectedDivSet = new Set(selectedDivisionIds);
  const band = zoomBand(map.getZoom());
  const showUnits = band !== 'far';
  const nearZoom = band === 'near';
  const { width: viewWidth, height: viewHeight } = viewSize(map);
  const markers = scene().filter(
    ({ box: b }) => b[2] > -40 && b[0] < viewWidth + 40 && b[3] > -40 && b[1] < viewHeight + 40,
  );
  const allySet = new Set(playerDetail?.allies ?? []);
  const enemySet = new Set<number>();
  for (const w of wars) {
    if (w.attacker === playerCountry) enemySet.add(w.defender);
    else if (w.defender === playerCountry) enemySet.add(w.attacker);
  }

  return (
    <div ref={setRoot} className="pointer-events-none absolute inset-0 z-15 overflow-hidden">
      {/* SVG Layer: Frontlines & Dashed Movement Arrows */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full">
        {/* Fog of war over enemy ground that nothing of ours is watching */}
        {(playerDetail?.foggedTiles ?? []).map((id) => {
          const tile = getTile(id);
          if (!tile) return null;
          const rings = (tile.polygon ?? []).map((poly) => poly[0]);
          if (rings.length === 0) {
            const pt = project(map, tile.center[0], tile.center[1]);
            return pt ? <circle key={`fog-${id}`} data-fog="tile" cx={pt.x} cy={pt.y} r={16} fill="#0b1120" fillOpacity={0.4} /> : null;
          }
          return rings.map((ring, i) => {
            const points = ring.map(([lng, lat]) => project(map, lng, lat));
            if (points.some((p) => !p)) return null;
            return (
              <polygon
                key={`fog-${id}-${i}`}
                data-fog="tile"
                points={points.map((p) => `${p!.x},${p!.y}`).join(' ')}
                fill="#0b1120"
                fillOpacity={0.4}
              />
            );
          });
        })}
        {nearZoom &&
          (playerDetail?.railLinks ?? []).map(([a, b]) => {
            const from = getTile(a);
            const to = getTile(b);
            const p1 = from && project(map, from.center[0], from.center[1]);
            const p2 = to && project(map, to.center[0], to.center[1]);
            if (!p1 || !p2) return null;
            return (
              <line
                key={`rail-${a}-${b}`}
                data-rail="link"
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="#cbd5e1"
                strokeOpacity={railMode ? 0.85 : 0.4}
                strokeWidth={2}
                strokeDasharray="6 4"
              />
            );
          })}
        {nearZoom &&
          (playerDetail?.hubTiles ?? []).map((id) => {
            const tile = getTile(id);
            const pt = tile && project(map, tile.center[0], tile.center[1]);
            if (!pt) return null;
            return (
              <rect key={`hub-${id}`} data-rail="hub" x={pt.x - 5} y={pt.y + 10} width={10} height={10} rx={2} fill="#38bdf8" stroke="#0b1120" />
            );
          })}
        {box && (
          <rect x={box.left} y={box.top} width={box.width} height={box.height} fill="#D4A13E" fillOpacity={0.12} stroke="#D4A13E" strokeDasharray="4 3" />
        )}
        <defs>
          <marker
            id="sh-arrow-land"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0,1 L7,4 L0,7 Z" fill="#22c55e" />
          </marker>
          <marker
            id="sh-arrow-attack"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0,1 L7,4 L0,7 Z" fill="#ef4444" />
          </marker>
          <marker
            id="sh-arrow-sea"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0,1 L7,4 L0,7 Z" fill="#38bdf8" />
          </marker>
        </defs>

        {/* Active frontline border highlights */}
        {frontlineSegments.map((seg) => {
          const p1 = project(map, seg.a.lng, seg.a.lat);
          const p2 = project(map, seg.b.lng, seg.b.lat);
          if (!p1 || !p2) return null;
          const mx = (p1.x + p2.x) * 0.5;
          const my = (p1.y + p2.y) * 0.5;
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          const nx = (-dy / len) * 26;
          const ny = (dx / len) * 26;
          return (
            <line
              key={`fl-${seg.a.id}-${seg.b.id}`}
              x1={mx - nx}
              y1={my - ny}
              x2={mx + nx}
              y2={my + ny}
              stroke="#ef4444"
              strokeWidth="3.5"
              strokeDasharray="6 4"
              strokeOpacity="0.85"
            />
          );
        })}

        {/* Navy lens: sea tile borders, convoy routes and fleets under way */}
        {lens === 'navy' &&
          getSeaBorders().map(([a, b], i) => {
            const p1 = project(map, a[0], a[1]);
            const p2 = project(map, b[0], b[1]);
            if (!p1 || !p2) return null;
            return <line key={`sb-${i}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#7dd3fc" strokeWidth="1" strokeOpacity="0.55" />;
          })}
        {lens === 'navy' &&
          [
            ...convoyRoutes.map((r) => ({ key: `cr-${r.id}`, ids: r.path ?? [], color: '#2dd4bf', dash: '2 5' })),
            ...fleets
              .filter((f) => f.path?.length)
              .map((f) => ({ key: `fp-${f.id}`, ids: [fleetTileId(f), ...f.path!], color: '#fbbf24', dash: '6 4' })),
          ].map(({ key, ids, color, dash }) => {
            const points = ids.map((id) => getSeaTile(id)?.center).map((c) => (c ? project(map, c[0], c[1]) : null));
            if (points.length < 2 || points.some((p) => !p)) return null;
            return (
              <polyline
                key={key}
                points={points.map((p) => `${p!.x},${p!.y}`).join(' ')}
                fill="none"
                stroke={color}
                strokeWidth="2"
                strokeDasharray={dash}
              />
            );
          })}

        {/* U5 Front Plans: toothed front line + wide striped attack arrow */}
        {(playerDetail?.frontPlans ?? []).map((plan, idx) => {
          const style = frontPlanStyle(plan.state);
          const fPts = plan.frontTiles
            .map((tid) => getTile(tid)?.center)
            .map((c) => (c ? project(map, c[0], c[1]) : null))
            .filter((p): p is { x: number; y: number } => p !== null);
          const toothed = buildToothedFrontPath(fPts);
          const startC = getTile(plan.arrowStart)?.center;
          const endC = getTile(plan.arrowEnd)?.center;
          const pStart = startC ? project(map, startC[0], startC[1]) : null;
          const pEnd = endC ? project(map, endC[0], endC[1]) : null;
          const mid = fPts[Math.floor(fPts.length / 2)];
          const divCount = playerDetail?.divisions.filter((d) =>
            d.generalId !== null && plan.generalIds.includes(d.generalId),
          ).length ?? 0;
          return (
            <g key={`plan-${plan.id}`}>
              {toothed && (
                <path
                  d={toothed}
                  fill="none"
                  stroke={style.stroke}
                  strokeWidth={style.width}
                  strokeDasharray={style.dasharray === 'none' ? undefined : style.dasharray}
                  strokeOpacity={0.9}
                />
              )}
              {pStart && pEnd && (
                <line
                  x1={pStart.x}
                  y1={pStart.y}
                  x2={pEnd.x}
                  y2={pEnd.y}
                  stroke={style.stroke}
                  strokeWidth={9}
                  strokeDasharray={plan.state === 'attacking' ? '10 4' : '6 6'}
                  strokeOpacity={0.75}
                  markerEnd="url(#sh-arrow-attack)"
                />
              )}
              {mid && (
                <text
                  x={mid.x}
                  y={mid.y - 10}
                  textAnchor="middle"
                  fill="#fde68a"
                  stroke="#0b1120"
                  strokeWidth="3"
                  paintOrder="stroke"
                  fontSize="11"
                  fontWeight="700"
                >
                  {FRONT_PLAN_AR.armyLabel(divCount, idx + 1)}
                </text>
              )}
            </g>
          );
        })}

        {/* Live drawn front/arrow preview */}
        {drawnPoints.length >= 2 && (() => {
          const screenPts = drawnPoints
            .map((p) => project(map, p.lng, p.lat))
            .filter((p): p is { x: number; y: number } => p !== null);
          if (screenPts.length < 2) return null;
          return (
            <path
              d={buildToothedFrontPath(screenPts)}
              fill="none"
              stroke={frontDrawMode === 'arrow' ? '#ef4444' : '#D4A13E'}
              strokeWidth={4}
              strokeDasharray="6 4"
            />
          );
        })()}

        {/* Dashed Movement Arrows: green for move, red for attack, sky for sea */}
        {showUnits && movementArrows.map((arr, idx) => {
          const points = arr.way.map(([lng, lat]) => project(map, lng, lat));
          if (points.some((p) => !p)) return null;
          const way = points as Array<{ x: number; y: number }>;
          const line = way.map((p) => `${p.x},${p.y}`).join(' ');
          const done = Math.min(1, arr.progress / 100);
          const strokeColor = arr.isSea ? '#38bdf8' : arr.isAttack ? '#ef4444' : arr.isPlayer ? '#22c55e' : '#94a3b8';
          return (
            <g key={`mv-${arr.id}-${idx}`}>
              <polyline points={line} fill="none" stroke="#0f172a" strokeWidth="4.2" strokeOpacity="0.65" />
              <polyline
                points={line}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.4"
                strokeDasharray="6 4"
                markerEnd={arr.isSea ? 'url(#sh-arrow-sea)' : arr.isAttack ? 'url(#sh-arrow-attack)' : 'url(#sh-arrow-land)'}
              />
              <circle
                cx={way[0].x + (way[1].x - way[0].x) * done}
                cy={way[0].y + (way[1].y - way[0].y) * done}
                r="4"
                fill={strokeColor}
                stroke="#0f172a"
                strokeWidth="1.5"
              />
            </g>
          );
        })}

        {/* A marker that had to move aside points back to its true place */}
        {markers.map(({ data, x, y, box: b, dx, dy }) => {
          if (data.kind === 'name' || data.kind === 'eta' || Math.hypot(dx, dy) < 14) return null;
          const ex = Math.max(b[0], Math.min(b[2], x));
          const ey = Math.max(b[1], Math.min(b[3], y));
          return (
            <g key={`ln-${markerKey(data)}`} data-leader="">
              <line x1={x} y1={y} x2={ex} y2={ey} stroke="#0f172a" strokeWidth="3.5" strokeOpacity="0.7" />
              <line x1={x} y1={y} x2={ex} y2={ey} stroke="#cbd5e1" strokeWidth="1.4" />
              <circle cx={x} cy={y} r="2.6" fill="#cbd5e1" stroke="#0f172a" />
            </g>
          );
        })}
      </svg>

      {/* Valid Move Destination Rings (when player has divisions selected) */}
      {selectedDivisionIds.length > 0 && playerDetail && (
        <SelectionPanel
          divisions={playerDetail.divisions.filter((d) => selectedDivisionIds.includes(d.id))}
          railMode={railMode}
          onSelect={(ids) => selectDivisions(ids)}
          onToggleRail={() => setRailMode((on) => !on)}
          onClear={clearDivisionSelection}
        />
      )}

      {markers.map(({ data, box: b }) => {
        if (data.kind === 'name') {
          return (
            <div
              key="name"
              aria-hidden="true"
              data-player-name=""
              style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
              className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded border border-gold/70 bg-[#0b1120]/80 px-1.5 text-[13px] font-bold leading-5 text-amber-100"
            >
              {data.nameAr}
            </div>
          );
        }
        if (data.kind === 'eta') {
          return (
            <span
              key={markerKey(data)}
              data-eta={data.id}
              style={{ left: (b[0] + b[2]) / 2, top: b[1] }}
              className="absolute -translate-x-1/2 whitespace-nowrap rounded-sm bg-[#0b1120]/80 px-1 text-[11px] font-bold leading-4 text-amber-100"
            >
              <Bidi>{data.text}</Bidi>
            </span>
          );
        }
        return null;
      })}

      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'target') return null;
        const { zone, isSea } = data.target;
        // An attack looks different in shape and colour from an ordinary move.
        const isAttack = playerDetail?.hostileZones?.includes(zone.id) ?? false;
        return (
          <button
            key={`dst-${zone.id}`}
            type="button"
            onClick={() => handleIssueMove(zone.id)}
            data-target={isAttack ? 'attack' : 'move'}
            title={isAttack ? MAP_UI_AR.attackOn(zone.nameAr) : isSea ? `عبور بحري إلى ${zone.nameAr}` : `تحريك إلى ${zone.nameAr}`}
            data-march=""
            onContextMenu={() => handleIssueMove(zone.id)}
            style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
            className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 px-2 py-0.5 text-[11px] font-bold shadow-lg backdrop-blur-sm transition hover:scale-105 ${isAttack ? 'rounded-none border-2' : 'rounded-full border'} ${
              isAttack
                ? 'border-red-500 bg-red-950/90 text-red-100 hover:bg-red-800/90'
                : isSea
                ? 'border-sky-400/90 bg-sky-950/90 text-sky-200 hover:bg-sky-800/90'
                : 'border-amber-400/90 bg-amber-950/90 text-amber-200 hover:bg-amber-800/90'
            }`}
          >
            {isAttack ? <Swords size={11} /> : isSea ? <Ship size={11} /> : <Crosshair size={11} />}
            <span className="max-w-[92px] truncate">{zone.nameAr.split('(')[0].trim()}</span>
          </button>
        );
      })}

      {/* 1. HOI4-Style Rectangular Division Counter Cards */}
      {markers.map(({ data, box: b, x: homeX }) => {
          if (data.kind !== 'counter') return null;
          const { stack, zones, width } = data;
          const zoneNames = zones.map((z) => z.nameAr).join('، ');
          const primary = stack.divs[0];
          const isPlayer = stack.ownerIndex === playerCountry;
          const isAlly = !isPlayer && allySet.has(stack.ownerIndex);
          const isEnemy = !isPlayer && !isAlly && enemySet.has(stack.ownerIndex);
          const anySelected = stack.divs.some((d) => selectedDivSet.has(d.id));
          const avgOrg =
            stack.divs.reduce((s, d) => s + d.organization / Math.max(1, d.stats.organization), 0) /
            stack.divs.length;
          const avgStr = stack.divs.reduce((s, d) => s + d.strength / 100, 0) / stack.divs.length;
          const lowSupply = stack.divs.some((d) => d.supplyStatus < 50);
          const nationMeta = COUNTRIES[stack.ownerIndex];
          const owner = isPlayer
            ? playerDetail
            : (playerDetail?.enemyForces?.find((f) => f.countryIndex === stack.ownerIndex) ?? selectedDetail);
          const tpl = owner?.divisionTemplates.find((t) => t.id === primary.templateId);
          const iconKind = getDivisionIconKind(tpl);
          const spriteSrc = getGroundUnitSpriteSrc(iconKind, nationMeta?.countryId);
          const targetZone = primary.targetZoneId ? getStrategicZoneById(primary.targetZoneId) : undefined;
          const targetPt = targetZone ? project(map, targetZone.lng, targetZone.lat) : null;
          const movingLeft = targetPt !== null && targetPt.x < homeX - 1;
          const strengthPct = Math.round(Math.max(0, Math.min(100, avgStr * 100)));
          const orgPct = Math.round(Math.max(5, Math.min(100, avgOrg * 100)));
          const strBarPct = Math.round(Math.max(5, Math.min(100, avgStr * 100)));
          const soldiers = stackSoldiers(stack.divs);

          // Distinct visual framing + shape cue for player vs ally vs enemy
          const cardClass = anySelected
            ? 'z-30 border-[#D4A13E] bg-[#161B22]/96 ring-2 ring-[#D4A13E]/65'
            : isPlayer
              ? 'z-20 border-[#D4A13E]/85 bg-[#11161B]/95 hover:border-[#fde047]'
              : isAlly
                ? 'z-20 border-emerald-400/85 bg-[#0f1c18]/95 border-dashed'
                : isEnemy
                  ? 'z-20 border-[#DC2626] bg-[#211114]/95'
                  : 'z-20 border-slate-500/80 bg-[#11161B]/92';

          const accentBarColor = isPlayer
            ? '#D4A13E'
            : isAlly
              ? '#10b981'
              : isEnemy
                ? '#DC2626'
                : (nationMeta?.mapColor ?? '#64748b');

          const iconToneClass = isPlayer
            ? DIVISION_ICON_TONE[iconKind]
            : isAlly
              ? 'text-emerald-300'
              : isEnemy
                ? 'text-rose-300'
                : 'text-slate-300';

          const strengthTextClass = isPlayer
            ? 'text-amber-100'
            : isAlly
              ? 'text-emerald-200'
              : isEnemy
                ? 'text-rose-200'
                : 'text-slate-200';

          return (
            <button
              key={`div-${stack.ownerIndex}-${stack.zone.id}`}
              type="button"
              dir="ltr"
              onClick={() => {
                if (!isPlayer) {
                  selectCountry(stack.ownerIndex);
                  return;
                }
                const ids = stack.divs.map((d) => d.id);
                if (anySelected && ids.every((id) => selectedDivSet.has(id))) {
                  clearDivisionSelection();
                } else {
                  selectDivisions(ids, primary.generalId);
                }
              }}
              title={isolateNumbers(
                divisionCounterTitleAr({
                  name: primary.nameAr,
                  zones: zoneNames,
                  strengthPct,
                  divisions: stack.divs.length,
                  soldiers,
                  own: isPlayer,
                }),
              )}
              data-march=""
              onContextMenu={() => {
                if (selectedDivisionIds.length > 0) handleIssueMove(stack.zone.id);
              }}
              style={{ left: b[0], top: b[1], width, height: b[3] - b[1] }}
              className={`group pointer-events-auto absolute flex flex-col items-center justify-end transition duration-150 hover:scale-105 ${
                anySelected ? 'z-30' : 'z-20'
              }`}
            >
              {nearZoom && (
                <>
              {/* 2.5D Ground Unit Sprite anchored directly above the HOI4 counter card */}
              <div
                className="pointer-events-none -mb-1 h-10 w-10 shrink-0 drop-shadow-[0_3px_5px_rgba(0,0,0,0.85)]"
                style={movingLeft ? { transform: 'scaleX(-1)' } : undefined}
              >
                <UnitSprite
                  src={spriteSrc}
                  alt={primary.nameAr}
                  className="h-full w-full object-contain"
                  fallback={<DivisionIconSvg kind={iconKind} className="h-6 w-8" />}
                />
              </div>
              {(iconKind === 'mountaineer' || iconKind === 'marine' || iconKind === 'paratrooper') && (
                // The three special forces share one sprite, so each carries its own symbol.
                <span className={`-mt-2 mb-0.5 rounded-[2px] bg-[#11161B] ${iconToneClass}`}>
                  <DivisionIconSvg kind={iconKind} className="h-[14px] w-[21px]" />
                </span>
              )}
                </>
              )}

              {/* Compact HOI4-Style Rectangular Division Counter Card */}
              <div
                data-counter-card=""
                className={`flex w-full flex-col rounded-[4px] border shadow-[0_2px_6px_rgba(0,0,0,0.6)] ${
                  nearZoom ? 'px-1 py-0.5' : 'px-0.5 py-px'
                } ${cardClass}`}
              >
                <div className="flex w-full items-center gap-0.5">
                  {/* Left side: faction stripe + mini flag + NATO tactical symbol */}
                  <div className="flex items-center gap-0.5">
                    <span
                      className="h-3 w-[2px] shrink-0 rounded-[1px]"
                      style={{ backgroundColor: accentBarColor }}
                    />
                    <CountryMiniFlag
                      countryId={nationMeta?.countryId}
                      fallbackColor={nationMeta?.mapColor}
                    />
                    <span className={iconToneClass}>
                      <DivisionIconSvg kind={iconKind} className="h-[13px] w-[19px]" />
                    </span>
                  </div>

                  {/* Right: the number of divisions in the stack. */}
                  <div className="ml-auto flex items-center gap-0.5 leading-none">
                    <span
                      data-counter="divisions"
                      className="flex items-center gap-0.5 rounded-[2px] border border-slate-400 bg-slate-800 px-0.5 font-mono text-[11px] font-extrabold tabular-nums text-slate-100"
                    >
                      <Layers size={10} aria-hidden="true" />
                      {stack.divs.length}
                    </span>
                    {lowSupply && (
                      <AlertTriangle
                        size={10}
                        className="shrink-0 text-amber-400"
                        aria-label="نقص إمداد"
                      />
                    )}
                  </div>
                </div>

                {/* Soldiers; a stack of mercenaries shows its division count alone. */}
                {soldiers > 0 && (
                  <span
                    data-counter="soldiers"
                    dir="rtl"
                    className={`block whitespace-nowrap text-center text-[11px] font-extrabold leading-[13px] tabular-nums ${strengthTextClass}`}
                  >
                    {isPlayer ? formatSoldiersAr(soldiers) : formatSoldiersApproxAr(soldiers)}
                  </span>
                )}

                {/* Dual HOI4 Readiness Bars: Organization (amber/yellow) & Strength (bright green) */}
                <div className="mt-0.5 flex w-full flex-col gap-px">
                  <div className="h-[2px] w-full overflow-hidden rounded-[1px] bg-black/70">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${orgPct}%` }}
                    />
                  </div>
                  <div className="h-[2px] w-full overflow-hidden rounded-[1px] bg-black/70">
                    <div
                      className="h-full bg-[#22c55e]"
                      style={{ width: `${strBarPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
      })}

      {/* 2A. Top-Down Military Fleets (Warships & Transport Ships) */}
      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'fleet') return null;
        const { fleet, mergedCount, compact } = data;
        const isPlayer = fleet.countryIndex === playerCountry;
        const isAllied = !isPlayer && allySet.has(fleet.countryIndex);
        const isHostile = !isPlayer && !isAllied && enemySet.has(fleet.countryIndex);
        const isTransportHeavy = fleet.transportShips > fleet.warships;
        const sz = SEA_ZONE_DEFS[fleet.seaZoneId];
        const nextSea = sz?.adjacentSeaZones[0] ? SEA_ZONE_DEFS[sz.adjacentSeaZones[0]] : null;
        const rot = nextSea ? headingDeg(fleet.lng, fleet.lat, nextSea.lng, nextSea.lat) : 0;
        const nationMeta = COUNTRIES[fleet.countryIndex];

        return (
          <div
            key={`flt-${fleet.id}`}
            style={{ left: b[0], top: b[1], width: b[2] - b[0], height: b[3] - b[1] }}
            className="pointer-events-auto absolute z-10"
          >
            <button
              type="button"
              onClick={() => {
                if (!isPlayer) {
                  selectCountry(fleet.countryIndex);
                  return;
                }
                setActiveFleetPopoverId(activeFleetPopoverId === fleet.id ? null : fleet.id);
              }}
              title={isolateNumbers(
                `${isPlayer ? '' : `${countryNameAr(fleet.countryIndex)} — `}${fleet.nameAr}${mergedCount > 1 ? ` (${MAP_CONTROLS_AR.mergedFleets(mergedCount)})` : ''} · حربيات ${fleet.warships} · نقل ${fleet.transportShips} · المهمة: ${NAVAL_MISSION_AR[fleet.mission]} · ${fleetSeaNameAr(fleet)}`,
              )}
              className={`flex h-full w-full items-center justify-center gap-1 whitespace-nowrap border-2 bg-surface/92 py-0.5 shadow-lg backdrop-blur-sm transition duration-150 hover:scale-105 ${fleetBadgeShape(isPlayer, isAllied, isHostile)}`}
            >
              {isHostile && (
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rotate-45 bg-contested-red" />
              )}
              <CountryMiniFlag countryId={nationMeta?.countryId} fallbackColor={nationMeta?.mapColor} />
              <div style={{ transform: `rotate(${rot}deg)` }} className="shrink-0">
                <UnitSprite
                  src={isTransportHeavy ? '/assets/units/transport_ship.webp' : '/assets/units/warship.webp'}
                  alt={fleet.nameAr}
                  className={compact ? 'h-4 w-5 object-contain' : 'h-5 w-7 object-contain'}
                  fallback={
                    isTransportHeavy ? (
                      <TransportShipSvg
                        className={compact ? 'h-4 w-5' : 'h-5 w-7'}
                        color={nationMeta?.mapColor ?? (isPlayer ? '#38bdf8' : isHostile ? '#f87171' : '#94a3b8')}
                      />
                    ) : (
                      <WarshipSvg
                        className={compact ? 'h-4 w-5' : 'h-5 w-7'}
                        color={nationMeta?.mapColor ?? (isPlayer ? '#38bdf8' : isHostile ? '#f87171' : '#94a3b8')}
                      />
                    )
                  }
                />
              </div>
              {!compact && (
                <div className="flex flex-col items-start leading-none">
                  <span className="text-[11px] font-bold leading-[14px] text-slate-100">{MAP_UI_AR.warships(fleet.warships)}</span>
                  <span className="text-[11px] font-semibold leading-[14px] text-sky-300">{MAP_UI_AR.transports(fleet.transportShips)}</span>
                </div>
              )}
            </button>
          </div>
        );
      })}

      {/* 2B. Top-Down Commercial Ships (One merged icon per sea area) */}
      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'convoy') return null;
        const { route, totalCount } = data;
        const isTrade = route.kind === 'trade';
        const statusClass =
          route.status === 'raided'
            ? 'border-rose-500/80 animate-pulse'
            : route.status === 'disrupted'
              ? 'border-amber-400/80'
              : 'border-teal-400/60';

        return (
          <div
            key={`cnv-${route.id}`}
            style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
            title={isolateNumbers(`قافلة تجارية (${isTrade ? 'نفط/تجارة' : 'إمداد'}) · ${totalCount} سفينة · كفاءة ${Math.round(route.efficiency * 100)}%`)}
            className={`pointer-events-auto absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded border bg-[#0f172a]/88 px-1 py-0.5 shadow-md ${statusClass}`}
          >
            <UnitSprite
              src={isTrade ? '/assets/units/oil_tanker.webp' : '/assets/units/container_ship.webp'}
              alt="قافلة تجارية"
              className="h-4 w-6 object-contain"
              fallback={isTrade ? <OilTankerSvg className="h-4 w-6" /> : <ContainerShipSvg className="h-4 w-6" />}
            />
            <span className="text-[11px] font-bold text-amber-200">{totalCount}</span>
          </div>
        );
      })}

      {/* Pointer refusal badge when an order is rejected */}
      {pointerRefusal && (
        <div
          dir="rtl"
          role="status"
          style={{
            left: Math.max(12, Math.min(pointerRefusal.x + 14, viewWidth - 260)),
            top: Math.max(108, Math.min(pointerRefusal.y - 16, viewHeight - 60)),
          }}
          className="pointer-events-none fixed z-50 max-w-[250px] rounded-lg border border-rose-500/70 bg-[#1c0c10]/95 px-2.5 py-1.5 text-[11px] font-bold text-rose-100 shadow-2xl"
        >
          <Bidi>{pointerRefusal.text}</Bidi>
        </div>
      )}

      {/* 3. Air / CAS Presence Indicators */}
      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'air') return null;
        const { entry } = data;
        const hasCas = entry.cas > 0;
        return (
          <button
            key={`air-${entry.zoneId}`}
            type="button"
            onClick={() => setAirPopoverZoneId(airPopoverZoneId === entry.zoneId ? null : entry.zoneId)}
            style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
            title={`قوة جوية فوق ${entry.coords.nameAr}: مقاتلات ${entry.fighters} · ${PLAIN_LABEL_AR.cas} ${entry.cas}`}
            className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border bg-surface/92 px-1.5 py-0.5 shadow-md backdrop-blur-sm transition duration-150 hover:scale-105 ${
              entry.playerHas ? 'border-air-green/70' : 'border-contested-red/65'
            }`}
          >
            <UnitSprite
              src={hasCas ? '/assets/units/cas_bomber.webp' : '/assets/units/fighter.webp'}
              alt="طيران"
              className="h-4 w-4 object-contain"
              fallback={hasCas ? <CasBomberSvg className="h-4 w-4" /> : <FighterJetSvg className="h-4 w-4" />}
            />
            <span className={`font-mono text-[11px] font-bold tabular-nums ${entry.playerHas ? 'text-emerald-300' : 'text-rose-200'}`}>
              {entry.fighters + entry.cas}
            </span>
          </button>
        );
      })}

      {/* 4. HOI4-Style Battle Bubbles */}
      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'battle') return null;
        const { battle } = data;
        const playerIsAttacker = battle.attackerIndex === playerCountry;
        const playerIsDefender = battle.defenderIndex === playerCountry;
        // Progress is attacker advantage (0..100). Flip if player is defender.
        const playerAdvantage = playerIsDefender ? 100 - battle.progress : battle.progress;
        const involved = playerIsAttacker || playerIsDefender;
        // Our own battles count toward our victory, whichever side we are on.
        const rounded = Math.round(involved ? playerAdvantage : battle.progress);

        const colorClass =
          playerIsAttacker || playerIsDefender
            ? playerAdvantage >= 55
              ? 'border-emerald-400 bg-emerald-950/90 text-emerald-200 shadow-emerald-500/30'
              : playerAdvantage <= 45
                ? 'border-rose-400 bg-rose-950/90 text-rose-200 shadow-rose-500/30'
                : 'border-amber-400 bg-amber-950/90 text-amber-200 shadow-amber-500/30'
            : 'border-slate-300 bg-slate-900/90 text-slate-100';

        return (
          <button
            key={`btl-${battle.id}`}
            type="button"
            onMouseEnter={() => setHoveredBattleId(battle.id)}
            onMouseLeave={() => setHoveredBattleId((prev) => (prev === battle.id ? null : prev))}
            onClick={() => selectBattle(selectedBattleId === battle.id ? null : battle.id)}
            title={isolateNumbers(
              MAP_UI_AR.battleTitle(countryNameAr(battle.attackerIndex), countryNameAr(battle.defenderIndex), rounded, involved),
            )}
            style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
            className={`pointer-events-auto absolute z-25 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[11px] font-extrabold shadow-xl transition hover:scale-110 ${colorClass}`}
          >
            {rounded}%
          </button>
        );
      })}

      {createPortal(
        <>
      {/* Fleet Mission Quick Popover */}
      {activeFleet && (
        <div
          className={`pointer-events-auto fixed bottom-28 z-30 w-56 rounded-xl border border-border bg-surface/96 p-3 shadow-2xl backdrop-blur-md ${selectedDivisionIds.length > 0 ? 'left-[262px]' : 'left-4'}`}
          dir="rtl"
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
              <NavalRoleIconSvg
                kind={activeFleet.transportShips > activeFleet.warships ? 'transport' : 'warship'}
                className="h-4 w-5 shrink-0 text-cyan-300"
              />
              <span className="truncate">{activeFleet.nameAr}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveFleetPopoverId(null)}
              className="text-slate-400 hover:text-slate-100"
            >
              <X size={13} />
            </button>
          </div>
          <div className="mb-2 text-[11px] text-slate-400">
            حربيات: {activeFleet.warships} · نقل: {activeFleet.transportShips}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {(['supremacy', 'escortConvoys', 'raidConvoys', 'amphibiousSupport'] as NavalMissionType[]).map(
              (m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    sendCommand({
                      type: 'setFleetMission',
                      country: playerCountry,
                      fleetId: activeFleet.id,
                      mission: m,
                    });
                    setActiveFleetPopoverId(null);
                  }}
                  className={`rounded border px-2 py-1 text-[11px] font-bold transition ${
                    activeFleet.mission === m
                      ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                      : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-sky-400/60'
                  }`}
                >
                  {NAVAL_MISSION_AR[m]}
                </button>
              ),
            )}
          </div>
        </div>
      )}

      {/* Air / CAS Quick-Assign Popover */}
      {airPopoverZoneId && (
        <div
          className={`pointer-events-auto fixed bottom-28 z-30 w-56 rounded-xl border border-gold/55 bg-surface/96 p-3 shadow-2xl backdrop-blur-md ${selectedDivisionIds.length > 0 ? 'left-[262px]' : 'left-4'}`}
          dir="rtl"
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <AirRoleIconSvg kind="fighter" className="h-3.5 w-3.5 shrink-0 text-gold" />
              <span>مهمة جوية سريعة</span>
            </div>
            <button
              type="button"
              onClick={() => setAirPopoverZoneId(null)}
              className="text-slate-400 hover:text-slate-100"
            >
              <X size={13} />
            </button>
          </div>
          <div className="mb-2 truncate text-[11px] text-slate-300">
            {resolveZoneCoords(airPopoverZoneId)?.nameAr ?? PLAIN_LABEL_AR.unknownZone}
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => handleQuickAirAssign(airPopoverZoneId, 'airSuperiority')}
              className="flex flex-1 items-center justify-center gap-1 rounded border border-air-green/60 bg-air-green/20 px-2 py-1 text-[11px] font-bold text-emerald-200 transition duration-150 hover:bg-air-green/35"
            >
              <AirRoleIconSvg kind="fighter" className="h-3 w-3 shrink-0" />
              <span>مقاتلات</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickAirAssign(airPopoverZoneId, 'cas')}
              className="flex flex-1 items-center justify-center gap-1 rounded border border-tension-amber/60 bg-tension-amber/20 px-2 py-1 text-[11px] font-bold text-amber-200 transition duration-150 hover:bg-tension-amber/35"
            >
              <AirRoleIconSvg kind="cas" className="h-3 w-3 shrink-0" />
              <span>{PLAIN_LABEL_AR.cas}</span>
            </button>
          </div>
        </div>
      )}

      {/* Paratrooper Airdrop Control Panel (P3.3) */}
      {selectedParatroopers.length > 0 && (
        <div
          className="pointer-events-auto fixed bottom-32 left-[262px] z-30 w-72 rounded-xl border border-violet-400/55 bg-surface/96 p-3 shadow-2xl backdrop-blur-md"
          dir="rtl"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-violet-200">
              <UnitSprite
                src="/assets/units/transport_plane.webp"
                alt=""
                className="h-6 w-6 object-contain"
                fallback={<Plane size={14} className="text-violet-400" />}
              />
              <span>{AIRDROP_UI_AR.panelTitle}</span>
            </div>
            <button
              type="button"
              onClick={clearDivisionSelection}
              className="text-slate-400 hover:text-slate-100"
            >
              <X size={13} />
            </button>
          </div>

          <div className="mb-2 truncate text-[11px] font-bold text-slate-300">
            {selectedParatroopers[0].nameAr}
            {selectedParatroopers.length > 1 ? ` (+${selectedParatroopers.length - 1})` : ''}
          </div>

          {airdropCandidates.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-[11px] text-slate-400">
              {AIRDROP_UI_AR.noTargets}
            </div>
          ) : (
            <div className="space-y-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">
                  {AIRDROP_UI_AR.targetLabel}
                </label>
                <select
                  value={airdropTargetZoneId}
                  onChange={(e) => setAirdropTargetZoneId(e.target.value)}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-100 outline-none focus:border-violet-400"
                >
                  {airdropCandidates.map((c) => (
                    <option key={c.zone.id} value={c.zone.id}>
                      {c.labelAr} ({c.distanceKm} كم)
                    </option>
                  ))}
                </select>
              </div>

              {airdropEvaluation && (
                <>
                  <div className="space-y-1 rounded-lg border border-slate-800 bg-slate-950/75 p-2 text-[11px]">
                    {(
                      [
                        [
                          AIRDROP_UI_AR.conditionAirSuperiority,
                          AIRDROP_UI_AR.airSupValue(
                            Math.round(airdropEvaluation.airSuperiority * 100),
                            Math.round(airdropEvaluation.requiredAirSuperiority * 100),
                          ),
                          airdropEvaluation.airSuperiorityMet,
                        ],
                        [
                          AIRDROP_UI_AR.conditionRange,
                          AIRDROP_UI_AR.rangeValue(
                            airdropEvaluation.distanceKm,
                            airdropEvaluation.maxRangeKm,
                          ),
                          airdropEvaluation.rangeMet,
                        ],
                        [
                          AIRDROP_UI_AR.conditionOrganization,
                          AIRDROP_UI_AR.orgValue(
                            Math.round(airdropEvaluation.orgRatio * 100),
                            Math.round(airdropEvaluation.requiredOrgRatio * 100),
                          ),
                          airdropEvaluation.organizationMet,
                        ],
                        [
                          AIRDROP_UI_AR.conditionTransportPlanes,
                          AIRDROP_UI_AR.planesValue(
                            airdropEvaluation.transportPlanes,
                            airdropEvaluation.requiredTransportPlanes,
                          ),
                          airdropEvaluation.transportPlanesMet,
                        ],
                      ] as const
                    ).map(([label, val, met]) => (
                      <div key={label} className="flex items-center justify-between gap-2">
                        <span className="text-slate-300"><Bidi>{label}</Bidi></span>
                        <span
                          className={`font-mono text-[11px] font-bold ${
                            met ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {val} · {met ? AIRDROP_UI_AR.statusMet : AIRDROP_UI_AR.statusUnmet}
                        </span>
                      </div>
                    ))}
                  </div>

                  {!airdropEvaluation.ok && airdropEvaluation.reasonAr && (
                    <div className="flex items-start gap-1.5 rounded-lg border border-rose-500/45 bg-rose-500/12 px-2 py-1.5 text-[11px] font-bold text-rose-200">
                      <AlertTriangle size={12} className="mt-0.5 shrink-0 text-rose-400" />
                      <span><Bidi>{airdropEvaluation.reasonAr}</Bidi></span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!airdropEvaluation.ok}
                    onClick={handleLaunchAirdrop}
                    title={airdropEvaluation.ok ? AIRDROP_UI_AR.launchButton : airdropEvaluation.reasonAr}
                    className="w-full rounded-md border border-violet-400/60 bg-violet-500/20 py-1.5 text-[11px] font-bold text-violet-100 transition hover:bg-violet-500/35 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {AIRDROP_UI_AR.launchButton}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {activeBattle && (
        <BattleWindow battle={activeBattle} detailed={selectedBattleId === activeBattle.id} onClose={() => selectBattle(null)} />
      )}
        </>,
        document.body,
      )}
    </div>
  );
}
