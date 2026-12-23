import { AbilityEffectRing, AbilityProjectile, BedBreakEvent, BedState, GameMode, GameSettings, GameStats, HeartPickup, KillNotification, LobbyRoomPlayer, LocalPlayerConfig, LocalPlayerResult, MatchPodiumPlayer, MoneyPickup, Player, Point, RemotePlayer, SafeZone, TeamId } from '../types/game';
import { sound } from '../utils/audio';
import { FFA_COLORS, getRandomBotName, getRandomColorTheme, getSkinDefinition, getTeamVariation, SKINS, SkinAbilityKind, TEAMS } from '../utils/colors';
import { CountryCityTheme, getBotCountryIdentity, getCityThemeById } from '../utils/countries';
import {
  ExtraUpgradeId,
  getAbilityCooldownMultiplier,
  getAbilityPowerMultiplier,
  getBlastScaleMultiplier,
  getCoinValueMultiplier,
  getKillBountyBonus,
  getMagnetRadiusBonus,
  getMoveSpeedMultiplier,
  getShieldDurationBonusMs,
  getStartTerritoryMultiplier,
  getTurnAgilityMultiplier
} from '../utils/playerProgress';
import {
  BotCaptureEvent,
  CompactBotTuple,
  FullSyncSnapshotPayload,
  onlineClient,
  RemoteAbilityEvent,
  RemoteBedBrokenEvent,
  RemoteBotEliminatedEvent,
  RemoteBotHitEvent,
  RemoteBotRespawnedEvent,
  RemoteCaptureEvent,
  RemoteEliminatedEvent,
  RemoteHitEvent,
  RemotePickupCollectEvent,
  RemotePickupSpawnEvent,
  RemotePosUpdate,
  RemoteRoundEndedEvent
} from './onlineClient';

function createSeededRng(seed: number): () => number {
  let t = seed >>> 0 || 1;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Massive World Map (12,000 x 12,000 px)
export const WORLD_SIZE = 12000;
export const GRID_SIZE = 600;
export const CELL_SIZE = WORLD_SIZE / GRID_SIZE; // 20px per cell for crisp collision & flood-fill
export const HEAD_SIZE = 26; // Clean square dimension

// High-resolution tiled vector paint canvas for smooth line-following territory (NO squares!)
export const TILE_GRID = 4;
export const TILE_WORLD_SIZE = WORLD_SIZE / TILE_GRID; // 3000px per tile
export const TILE_PX = 1200; // 1200x1200 px per tile (4800x4800 total crisp anti-aliased canvas)
export const TILE_SCALE = TILE_PX / TILE_WORLD_SIZE; // 0.4 px per world unit

// Car-Roads City Network Geometry ("شكل المنطقة حق الطرق")
export const ROAD_PERIOD = 800;
export const ROAD_HALF_WIDTH = 140; // 280px wide 2-way streets
export const ROAD_INTERSECTION_RADIUS = 205;
export const ROAD_MIN_CENTER = 800;
export const ROAD_MAX_CENTER = 11200;

export interface SafeZoneStage {
  durationSec: number;
  radiusFrac: number;
  minRadius: number;
}

export const MAX_SAFE_ZONE_PHASE = 20;

// 20 timed shrinking zones (Zone 1 -> Zone 20)
export const SAFE_ZONE_SCHEDULE: SafeZoneStage[] = [
  { durationSec: 12, radiusFrac: 0.93, minRadius: 1200 },  // Zone 1
  { durationSec: 12, radiusFrac: 0.86, minRadius: 1100 },  // Zone 2
  { durationSec: 12, radiusFrac: 0.79, minRadius: 1000 },  // Zone 3
  { durationSec: 11, radiusFrac: 0.72, minRadius: 920 },   // Zone 4
  { durationSec: 11, radiusFrac: 0.65, minRadius: 840 },   // Zone 5
  { durationSec: 10, radiusFrac: 0.58, minRadius: 760 },   // Zone 6
  { durationSec: 10, radiusFrac: 0.52, minRadius: 680 },   // Zone 7
  { durationSec: 10, radiusFrac: 0.46, minRadius: 620 },   // Zone 8
  { durationSec: 9, radiusFrac: 0.40, minRadius: 560 },    // Zone 9
  { durationSec: 9, radiusFrac: 0.35, minRadius: 500 },    // Zone 10
  { durationSec: 9, radiusFrac: 0.30, minRadius: 450 },    // Zone 11
  { durationSec: 8, radiusFrac: 0.26, minRadius: 400 },    // Zone 12
  { durationSec: 8, radiusFrac: 0.22, minRadius: 360 },    // Zone 13
  { durationSec: 8, radiusFrac: 0.18, minRadius: 320 },    // Zone 14
  { durationSec: 7, radiusFrac: 0.15, minRadius: 280 },    // Zone 15
  { durationSec: 7, radiusFrac: 0.12, minRadius: 250 },    // Zone 16
  { durationSec: 7, radiusFrac: 0.095, minRadius: 220 },   // Zone 17
  { durationSec: 6, radiusFrac: 0.07, minRadius: 190 },    // Zone 18
  { durationSec: 6, radiusFrac: 0.048, minRadius: 165 },   // Zone 19
  { durationSec: 15, radiusFrac: 0.03, minRadius: 140 },   // Zone 20 (Final)
];

export interface TerritoryTile {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  wx: number;
  wy: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
}

interface FloatingText {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  alpha: number;
  vy: number;
}

export class GameEngine {
  public settings: GameSettings;
  public players: Player[] = [];
  public localPlayers: Player[] = [];
  public humanPlayer!: Player;
  public masterBot?: Player; // For 1v1 duel mode
  public grid: Uint16Array; // Cell ownership (0 = neutral, 1..4 in teams, or playerId in FFA)
  public cellOwners: Uint16Array;
  public teamCellCounts: Record<TeamId, number> = { blue: 0, red: 0, yellow: 0, green: 0 };
  public beds: Record<TeamId, BedState> = {
    blue: { team: 'blue', x: 3000, y: 3000, gx: 150, gy: 150, alive: false },
    red: { team: 'red', x: 9000, y: 3000, gx: 450, gy: 150, alive: false },
    yellow: { team: 'yellow', x: 3000, y: 9000, gx: 150, gy: 450, alive: false },
    green: { team: 'green', x: 9000, y: 9000, gx: 450, gy: 450, alive: false }
  };
  public activeBedTeams: Set<TeamId> = new Set(['blue', 'red', 'yellow', 'green']);
  public latestBedBreakEvent: BedBreakEvent | null = null;
  private teamBounds: Record<TeamId, { minGX: number; maxGX: number; minGY: number; maxGY: number }> = {
    blue: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 },
    red: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 },
    yellow: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 },
    green: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 }
  };
  public totalCells = GRID_SIZE * GRID_SIZE;
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public killFeed: KillNotification[] = [];
  public isRunning = false;
  public isPaused = false;
  public isGameOver = false;
  public isVictory = false;
  public gameStartTime = 0;
  public survivalTime = 0;
  public maxPercentage = 0;

  // Real-Time Online Multiplayer state
  public remotePlayers: Map<string, RemotePlayer> = new Map();
  public remotePlayerEntities: Map<string, Player> = new Map();
  private nextRemoteNumericId = 90001;
  public socket: WebSocket | null = null;
  public onlinePing: number = 24;
  public isOnlineConnected: boolean = false;
  public myOnlineId: string = '';
  public onlineHostId: string = '';
  private serverTimeOffsetMs: number = 0;
  private matchRng: () => number = Math.random;
  private isInitializingMatch: boolean = false;
  private botCaptureOutbox: BotCaptureEvent[] = [];
  private forceOnlinePosFlush: boolean = false;
  private lastSentAngle: number = 0;
  private lastSentBoosting: boolean = false;
  private appliedFullSync: boolean = false;
  public spectatingTargetId: number | null = null;

  // Selected World City/Country Arena Theme & Real Geographic / Road-Network Shape Mask
  public currentCity: CountryCityTheme | null = null;
  public isRoadMap = false;
  public cityMask: Uint8Array;
  public cityPolygonWorld: Point[] = [];
  public cityCenter: Point = { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
  public cityBounds: { minX: number; minY: number; maxX: number; maxY: number } = {
    minX: 0,
    minY: 0,
    maxX: WORLD_SIZE,
    maxY: WORLD_SIZE
  };
  public playableCells = GRID_SIZE * GRID_SIZE;
  private validSpawnCells: number[] = [];
  private safeZoneOuterRadius = Math.ceil(Math.hypot(WORLD_SIZE / 2, WORLD_SIZE / 2));
  private safeZoneMaxRadius = (WORLD_SIZE / 2) * 0.9;

  // Battle Royale Shrinking Safe Zone
  public safeZone?: SafeZone;
  public isHumanInStorm = false;
  public stormDamageTimer = 0;

  // Survival Mode Wave Progression
  public survivalWave: number = 1;
  public nextSurvivalWaveAt: number = 0;

  // Offscreen Canvas for minimap + High-Res Vector Tiles for smooth arena rendering
  public territoryCanvas: HTMLCanvasElement;
  public territoryCtx: CanvasRenderingContext2D;
  public territoryTiles: TerritoryTile[] = [];
  private territoryImageData: ImageData;
  private territoryPixels: Uint32Array;
  public dirtyTerritory: boolean = false;
  private dirtyMinGX: number = 0;
  private dirtyMaxGX: number = GRID_SIZE - 1;
  private dirtyMinGY: number = 0;
  private dirtyMaxGY: number = GRID_SIZE - 1;

  // Reusable fast buffers for BFS flood fill & return path (zero GC allocation)
  private visitedBuffer: Uint8Array;
  private visitedToken: number = 1;
  private trailMarkBuffer: Uint32Array;
  private trailMarkToken: number = 1;
  private bfsQueueX: Int32Array;
  private bfsQueueY: Int32Array;
  private returnVisited: Uint32Array;
  private returnParent: Int32Array;
  private returnQueue: Int32Array;
  private returnToken: number = 1;
  private captureInteriorX: Int32Array;
  private captureInteriorY: Int32Array;
  private spanStartX: Int32Array;
  private spanEndX: Int32Array;
  private spanY: Int32Array;
  private edgeCellX: Int32Array;
  private edgeCellY: Int32Array;

  // O(1) lookup & per-frame nearby players list for active zone
  private playerById: Map<number, Player> = new Map();
  private nearbyPlayers: Player[] = [];

  // Cached stats updated periodically (avoids 1000-item sorts every frame!)
  public cachedLeaderId: number = 1;
  public cachedLeaderboard: Player[] = [];
  public cachedHumanRank: number = 1;
  public cachedAliveCount: number = 0;

  // Spatial hash buckets + object pool for active trail collision detection (zero GC)
  private bucketSize = 160;
  private bucketCols = Math.ceil(WORLD_SIZE / 160);
  private bucketRows = Math.ceil(WORLD_SIZE / 160);
  private spatialBuckets: Map<number, { playerId: number; p1: Point; p2: Point }[]> = new Map();
  private spatialActiveKeys: number[] = [];
  private spatialSegPool: { playerId: number; p1: Point; p2: Point }[] = [];
  private spatialSegCount = 0;

  // In-arena money & heart collection points
  public coins: MoneyPickup[] = [];
  public hearts: HeartPickup[] = [];
  public sessionCoins: number = 0;
  public localSessionCoins: number[] = [0, 0, 0, 0];
  private nextCoinId: number = 1;
  private nextHeartId: number = 1;

  // Character ability projectiles & visual shockwave rings
  public projectiles: AbilityProjectile[] = [];
  public abilityRings: AbilityEffectRing[] = [];
  private nextProjectileId: number = 1;

  // Performance batching for 1000 bots
  private tickCounter = 0;
  private notifiedEnemiesCleared = false;

  // Listeners
  public onGameOver?: (stats: GameStats) => void;
  public onStateUpdate?: () => void;
  public onHumanKill?: (victimName: string, victimColor: string, currentKills: number) => void;
  public onCoinCollect?: (amount: number, totalSessionCoins: number, playerSlot: number) => void;
  public onBedBroken?: (evt: BedBreakEvent) => void;

  constructor(settings: GameSettings) {
    this.settings = settings;
    this.grid = new Uint16Array(this.totalCells);
    this.cellOwners = new Uint16Array(this.totalCells);
    this.cityMask = new Uint8Array(this.totalCells);
    this.cityMask.fill(1);
    this.visitedBuffer = new Uint8Array(this.totalCells);
    this.trailMarkBuffer = new Uint32Array(this.totalCells);
    this.bfsQueueX = new Int32Array(this.totalCells);
    this.bfsQueueY = new Int32Array(this.totalCells);
    this.returnVisited = new Uint32Array(this.totalCells);
    this.returnParent = new Int32Array(this.totalCells);
    this.returnQueue = new Int32Array(this.totalCells);
    this.captureInteriorX = new Int32Array(this.totalCells);
    this.captureInteriorY = new Int32Array(this.totalCells);
    this.spanStartX = new Int32Array(this.totalCells);
    this.spanEndX = new Int32Array(this.totalCells);
    this.spanY = new Int32Array(this.totalCells);
    this.edgeCellX = new Int32Array(this.totalCells);
    this.edgeCellY = new Int32Array(this.totalCells);

    // Initialize offscreen minimap canvas
    this.territoryCanvas = document.createElement('canvas');
    this.territoryCanvas.width = GRID_SIZE;
    this.territoryCanvas.height = GRID_SIZE;
    this.territoryCtx = this.territoryCanvas.getContext('2d', { willReadFrequently: true })!;
    this.territoryImageData = this.territoryCtx.createImageData(GRID_SIZE, GRID_SIZE);
    this.territoryPixels = new Uint32Array(this.territoryImageData.data.buffer);

    // Initialize 4x4 smooth vector territory tiles
    this.territoryTiles = [];
    for (let ty = 0; ty < TILE_GRID; ty++) {
      for (let tx = 0; tx < TILE_GRID; tx++) {
        const c = document.createElement('canvas');
        c.width = TILE_PX;
        c.height = TILE_PX;
        const tCtx = c.getContext('2d')!;
        this.territoryTiles.push({
          canvas: c,
          ctx: tCtx,
          wx: tx * TILE_WORLD_SIZE,
          wy: ty * TILE_WORLD_SIZE
        });
      }
    }

    this.reset(settings);
  }

  public reset(settings?: GameSettings) {
    if (settings) {
      this.settings = settings;
    }
    this.isRunning = true;
    this.isPaused = false;
    this.isGameOver = false;
    this.isVictory = false;
    this.gameStartTime = Date.now();
    this.survivalTime = 0;
    this.maxPercentage = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.killFeed = [];
    this.players = [];
    this.localPlayers = [];
    this.remotePlayers.clear();
    this.remotePlayerEntities.clear();
    this.nextRemoteNumericId = 90001;
    this.playerById.clear();
    this.nearbyPlayers = [];
    this.grid.fill(0);
    this.cellOwners.fill(0);
    this.visitedBuffer.fill(0);
    this.visitedToken = 1;
    this.trailMarkBuffer.fill(0);
    this.trailMarkToken = 1;
    this.returnVisited.fill(0);
    this.returnToken = 1;
    this.teamCellCounts = { blue: 0, red: 0, yellow: 0, green: 0 };
    this.teamBounds = {
      blue: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 },
      red: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 },
      yellow: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 },
      green: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 }
    };
    this.territoryPixels.fill(0x00000000); // Transparent (white paper arena shows through)
    for (let i = 0; i < this.territoryTiles.length; i++) {
      this.territoryTiles[i].ctx.clearRect(0, 0, TILE_PX, TILE_PX);
    }
    this.markTerritoryDirty(0, GRID_SIZE - 1, 0, GRID_SIZE - 1);
    this.isHumanInStorm = false;
    this.stormDamageTimer = 0;
    this.notifiedEnemiesCleared = false;
    this.latestBedBreakEvent = null;
    this.activeBedTeams = new Set(['blue', 'red', 'yellow', 'green']);
    this.coins = [];
    this.hearts = [];
    this.sessionCoins = 0;
    this.localSessionCoins = [0, 0, 0, 0];
    this.nextCoinId = 1;
    this.nextHeartId = 1;
    this.projectiles = [];
    this.abilityRings = [];
    this.nextProjectileId = 1;

    this.onlineHostId = this.settings.onlineHostId || onlineClient.hostId || '';
    this.myOnlineId = onlineClient.myId;
    this.serverTimeOffsetMs = this.settings.serverTimeOffsetMs ?? onlineClient.serverTimeOffsetMs ?? 0;
    this.matchRng = typeof this.settings.matchSeed === 'number' && this.settings.matchSeed > 0
      ? createSeededRng(this.settings.matchSeed)
      : Math.random;
    this.isInitializingMatch = true;
    this.botCaptureOutbox = [];
    this.forceOnlinePosFlush = false;
    this.appliedFullSync = false;
    this.spectatingTargetId = null;

    this.currentCity = getCityThemeById(this.settings.cityId);
    this.buildCityMask();

    if (this.settings.mode === 'bed_wars') {
      this.initBedWarsBases();
    } else {
      (['blue', 'red', 'yellow', 'green'] as TeamId[]).forEach((t) => {
        this.beds[t] = { team: t, x: 0, y: 0, gx: 0, gy: 0, alive: false };
      });
    }

    const syncedNow = this.getSyncedNow();
    const matchStart = this.settings.isOnline && this.settings.matchStartTime
      ? this.settings.matchStartTime
      : syncedNow;

    // 1. Initialize Safe Zone if in Battle Royale OR Teams mode with optional Zone enabled (Zone 1 of 20)
    if (this.hasShrinkingZone()) {
      const zone1 = SAFE_ZONE_SCHEDULE[0];
      const zone1Duration = this.getZoneDurationSec(zone1.durationSec);
      const startRad = this.safeZoneOuterRadius;
      const rawTarget = Math.max(zone1.minRadius, Math.round(this.safeZoneMaxRadius * zone1.radiusFrac));
      const targetRad = Math.max(zone1.minRadius, Math.min(startRad - 60, rawTarget));
      this.safeZone = {
        x: this.cityCenter.x,
        y: this.cityCenter.y,
        radius: startRad,
        startRadius: startRad,
        targetRadius: targetRad,
        shrinkSpeed: Math.max(0.8, (startRad - targetRad) / (zone1Duration * 60)),
        phase: 1,
        maxPhase: MAX_SAFE_ZONE_PHASE,
        phaseStartTime: matchStart,
        durationSec: zone1Duration,
        nextShrinkTime: matchStart + zone1Duration * 1000
      };
      this.reconcileSafeZoneToTime(syncedNow);
    } else {
      this.safeZone = undefined;
    }

    const elapsedWaves = Math.max(0, Math.floor((syncedNow - matchStart) / 20000));
    this.survivalWave = 1 + elapsedWaves;
    this.nextSurvivalWaveAt = this.settings.mode === 'survival' ? matchStart + this.survivalWave * 20000 : 0;

    // 2. Setup 1..4 Local Human Players (Solo OR Offline Split-Screen)
    const isDuel = this.settings.mode === 'duel';
    const isLocalMulti = this.settings.playType === 'local' && (this.settings.localPlayerCount || 1) > 1;
    const desiredLocalCount = isLocalMulti
      ? Math.max(2, Math.min(4, this.settings.localPlayerCount || 2))
      : 1;

    const defaultColors = ['#3B82F6', '#EF4444', '#F59E0B', '#10B981'];
    const defaultTeams: TeamId[] = ['blue', 'red', 'yellow', 'green'];
    const customConfigs: LocalPlayerConfig[] = this.settings.localPlayers || [];

    const heartBonus = Math.max(0, this.settings.heartLevel || 0);
    let duelBotSpawn: Point | null = null;

    const sameTeamSpawnCounts: Record<TeamId, number> = { blue: 0, red: 0, yellow: 0, green: 0 };

    // Determine deterministic online peer slot so online PvP friends never spawn on top of each other
    let onlineSlotIdx = 0;
    let onlineSlotTotal = 4;
    if (this.settings.isOnline) {
      const peers = this.settings.initialOnlinePlayers || onlineClient.roomState?.players || [];
      const myId = onlineClient.myId;
      if (peers.length > 0 && myId) {
        const sortedIds = [...peers].map(p => p.id).sort();
        const found = sortedIds.indexOf(myId);
        if (found >= 0) {
          onlineSlotIdx = found;
          onlineSlotTotal = Math.max(4, sortedIds.length);
        }
      } else {
        // Fallback hash from player name + time entropy if joining mid-match dynamically
        const seedStr = `${this.settings.playerName}-${Date.now()}`;
        let h = 0;
        for (let c = 0; c < seedStr.length; c++) h = (h * 31 + seedStr.charCodeAt(c)) | 0;
        onlineSlotIdx = Math.abs(h) % 8;
        onlineSlotTotal = 8;
      }
    }

    for (let idx = 0; idx < desiredLocalCount; idx++) {
      const profileSlot = isLocalMulti
        ? idx
        : Math.max(0, Math.min(3, this.settings.activeSlot ?? 0));
      const cfg = customConfigs[profileSlot];
      const baseColor = !isLocalMulti
        ? (this.settings.playerColor || cfg?.color || defaultColors[profileSlot % defaultColors.length])
        : (cfg?.color || defaultColors[idx % defaultColors.length]);
      const baseSkin = !isLocalMulti
        ? (this.settings.playerSkin || cfg?.skin || 'classic')
        : (cfg?.skin || 'classic');
      const baseName = !isLocalMulti
        ? (this.settings.playerName.trim() || cfg?.name?.trim() || `لاعب ${profileSlot + 1}`)
        : (cfg?.name?.trim() || `لاعب ${idx + 1}`);
      const selectedTeamForPlayer = !isLocalMulti
        ? (this.settings.selectedTeam || cfg?.team || defaultTeams[profileSlot % defaultTeams.length])
        : (cfg?.team || defaultTeams[idx % defaultTeams.length]);

      let humanColor = baseColor;
      let humanLight = baseColor;
      let humanDark = '#1E293B';
      let humanTrail = baseColor;
      let humanTeam: TeamId | undefined = undefined;
      let rawHumanName = baseName;

      const paletteMatch = FFA_COLORS.find(c => c.color.toLowerCase() === baseColor.toLowerCase());
      if (paletteMatch) {
        humanLight = paletteMatch.lightColor;
        humanDark = paletteMatch.darkColor;
        humanTrail = paletteMatch.trailColor;
      }

      if (this.isTeamMode()) {
        humanTeam = selectedTeamForPlayer;
        const t = TEAMS[humanTeam];
        humanColor = t.color;
        humanLight = t.lightColor;
        humanDark = t.darkColor;
        humanTrail = t.trailColor;
      } else if (this.currentCity) {
        if (humanColor.toLowerCase() === this.currentCity.primaryColor.toLowerCase()) {
          humanLight = this.currentCity.lightColor;
          humanDark = this.currentCity.darkColor;
          humanTrail = this.currentCity.trailColor;
        }
        rawHumanName = `${this.currentCity.flag} ${rawHumanName}`;
      }

      let spawn: Point;
      let initialAngle = -Math.PI / 2;
      if (isDuel && idx === 0) {
        if (this.currentCity && this.validSpawnCells.length > 10) {
          const duelPair = this.getDuelSpawnPair();
          spawn = duelPair.human;
          duelBotSpawn = duelPair.bot;
        } else {
          spawn = { x: WORLD_SIZE / 2 - 2200, y: WORLD_SIZE / 2 };
          duelBotSpawn = { x: WORLD_SIZE / 2 + 2200, y: WORLD_SIZE / 2 };
        }
      } else if (isLocalMulti) {
        const teamSlot = humanTeam ? sameTeamSpawnCounts[humanTeam]++ : idx;
        spawn = this.getMultiplayerHumanSpawn(humanTeam, idx, desiredLocalCount, teamSlot);
        initialAngle = Math.atan2(this.cityCenter.y - spawn.y, this.cityCenter.x - spawn.x);
      } else if (this.settings.isOnline) {
        spawn = this.getMultiplayerHumanSpawn(humanTeam, onlineSlotIdx, onlineSlotTotal, onlineSlotIdx);
        initialAngle = Math.atan2(this.cityCenter.y - spawn.y, this.cityCenter.x - spawn.x);
      } else if (this.settings.mode === 'bed_wars' && humanTeam && this.beds[humanTeam]) {
        spawn = { x: this.beds[humanTeam].x, y: this.beds[humanTeam].y };
        initialAngle = Math.atan2(this.cityCenter.y - spawn.y, this.cityCenter.x - spawn.x);
      } else {
        spawn = this.getSpawnPoint(humanTeam, 0, this.settings.botCount + 1, true);
      }

      const slotForUpgrades = isLocalMulti ? idx : profileSlot;
      const moveSpeedLvl = this.getSlotUpgradeLevel(slotForUpgrades, 'moveSpeed', isLocalMulti);
      const speedUpgradeMult = getMoveSpeedMultiplier(moveSpeedLvl);
      const gameSpeedMult = this.getGameSpeedMultiplier();
      const baseAbilityKind = this.getSkinAbilityKind(baseSkin);
      const baseHumanSpeed =
        (baseAbilityKind === 'car' ? 7.1 : baseAbilityKind === 'triangle' ? 6.85 : baseAbilityKind === 'ghost' ? 6.45 : 6.2) *
        speedUpgradeMult *
        gameSpeedMult;
      const playerHeartBonus = Math.max(
        0,
        !isLocalMulti ? (this.settings.heartLevel ?? cfg?.heartLevel ?? 0) : (cfg?.heartLevel ?? 0)
      );
      const baseMatchHearts = Math.max(1, Math.min(3, Math.round(this.settings.startingHearts || 1)));
      const startingLives =
        (isDuel ? Math.max(3, baseMatchHearts) : baseMatchHearts) +
        playerHeartBonus +
        (baseAbilityKind === 'hexagon' ? 1 : 0);

      const localPlayer: Player = {
        id: idx + 1,
        name: rawHumanName,
        isBot: false,
        isAlive: true,
        team: humanTeam,
        color: humanColor,
        lightColor: humanLight,
        darkColor: humanDark,
        trailColor: humanTrail,
        x: spawn.x,
        y: spawn.y,
        prevX: spawn.x,
        prevY: spawn.y,
        vx: Math.cos(initialAngle),
        vy: Math.sin(initialAngle),
        angle: initialAngle,
        targetAngle: initialAngle,
        speed: baseHumanSpeed,
        baseSpeed: baseHumanSpeed,
        isBoosting: false,
        trail: [],
        territoryCount: 0,
        percentage: 0,
        kills: 0,
        score: 0,
        skin: baseSkin,
        lives: startingLives,
        maxLives: Math.max(6, startingLives),
        invulnerableUntil: 0,
        abilityCooldownUntil: 0,
        abilityActiveUntil: 0,
        inStorm: false,
        stormTimer: 0,
        loopOrigin: { x: spawn.x, y: spawn.y }
      };

      this.localPlayers.push(localPlayer);
      this.players.push(localPlayer);
      this.playerById.set(localPlayer.id, localPlayer);
      this.initTerritory(localPlayer);
    }

    this.humanPlayer = this.localPlayers[0];

    // 3. Spawn Bots based on Mode (IDs >= 5 so IDs 1..4 are always reserved for local human players!)
    if (isDuel && desiredLocalCount === 1) {
      // 1v1 DUEL: Exactly 1 Elite Master Bot with 3 Lives (well-spaced inside city shape!)
      const botSpawn = duelBotSpawn || { x: WORLD_SIZE / 2 + 2200, y: WORLD_SIZE / 2 };
      this.masterBot = {
        id: 5,
        name: 'الماستر 👑',
        isBot: true,
        isAlive: true,
        isMasterBot: true,
        color: '#D97706',       // Gold Champion
        lightColor: '#F59E0B',
        darkColor: '#78350F',
        trailColor: '#B45309',
        x: botSpawn.x,
        y: botSpawn.y,
        prevX: botSpawn.x,
        prevY: botSpawn.y,
        vx: 0,
        vy: 1,
        angle: Math.PI / 2,
        targetAngle: Math.PI / 2,
        speed: 6.9,
        baseSpeed: 6.9,
        isBoosting: false,
        trail: [],
        territoryCount: 0,
        percentage: 0,
        kills: 0,
        score: 0,
        skin: 'crown',
        lives: 3,
        maxLives: 3,
        invulnerableUntil: 0,
        abilityCooldownUntil: Date.now() + 4500,
        abilityActiveUntil: 0,
        aiTimer: 0,
        aiMode: 'expand',
        aiColoringStyle: 'hunter',
        aiLoopDirection: 1,
        aiMaxTrailLength: 20,
        loopOrigin: { x: botSpawn.x, y: botSpawn.y }
      };
      this.players.push(this.masterBot);
      this.initTerritory(this.masterBot);
    } else {
      // FFA, Teams, or Battle Royale: Spawn bots (0 up to 1000 bots with UNIQUE random colors and smooth styles!)
      const botCount = Math.max(0, this.settings.botCount);
      const teamCycle: TeamId[] = ['blue', 'red', 'yellow', 'green'];
      const teamSpawnCounts: Record<TeamId, number> = { blue: 0, red: 0, yellow: 0, green: 0 };
      const botsPerTeam = Math.max(1, Math.ceil(botCount / 4));
      const styles: ('arc' | 'sweep' | 'triangle' | 'hook' | 'aggressive' | 'nibbler' | 'hunter')[] = [
        'arc', 'sweep', 'triangle', 'hook', 'aggressive', 'nibbler', 'hunter'
      ];

      const botShapes = SKINS.map(s => s.id);
      const nowInit = Date.now();

      for (let i = 0; i < botCount; i++) {
        const botId = i + 10;
        let botTeam: TeamId | undefined = undefined;

        let theme = getRandomColorTheme(i + 1);
        let botName = getRandomBotName(i);
        let spawnIdx = i + desiredLocalCount;
        let spawnTotal = botCount + desiredLocalCount;

        if (this.isTeamMode()) {
          botTeam = teamCycle[i % teamCycle.length];
          theme = this.settings.mode === 'bed_wars' && teamSpawnCounts[botTeam] === 0
            ? {
                color: TEAMS[botTeam].color,
                lightColor: TEAMS[botTeam].lightColor,
                darkColor: TEAMS[botTeam].darkColor,
                trailColor: TEAMS[botTeam].trailColor
              }
            : getTeamVariation(botTeam, i);
          spawnIdx = teamSpawnCounts[botTeam]++;
          spawnTotal = botsPerTeam;
        } else {
          // Every city/bot wears authentic flag colors & names of world countries (excluding Israel)
          const countryBot = getBotCountryIdentity(i);
          botName = countryBot.name;
          theme = {
            color: countryBot.color,
            lightColor: countryBot.lightColor,
            darkColor: countryBot.darkColor,
            trailColor: countryBot.trailColor
          };
        }

        const botSpawn = this.settings.mode === 'bed_wars' && botTeam && spawnIdx < 2
          ? this.getBedBaseGuardSpawn(botTeam, spawnIdx)
          : this.getSpawnPoint(botTeam, spawnIdx, spawnTotal, false);
        const botStyle = styles[i % styles.length];
        const maxLen = botStyle === 'nibbler'
          ? (9 + Math.floor(this.matchRng() * 6))
          : botStyle === 'aggressive' || botStyle === 'hunter'
          ? (26 + Math.floor(this.matchRng() * 14))
          : (15 + Math.floor(this.matchRng() * 12));
        const initAng = this.isRoadMap
          ? this.getRoadInitialAngle(botSpawn.x, botSpawn.y)
          : this.matchRng() * Math.PI * 2;
        const botShape = (this.isRoadMap || this.settings.showCarRoads) && i % 3 === 0
          ? 'car'
          : botShapes[i % botShapes.length];
        const botAbilityKind = this.getSkinAbilityKind(botShape);
        let botBaseSpeed = (6.4 + this.matchRng() * 0.7) * this.getGameSpeedMultiplier();
        if (botAbilityKind === 'car') botBaseSpeed *= 1.14;
        else if (botAbilityKind === 'triangle') botBaseSpeed *= 1.1;
        const botBaseLives = Math.max(1, Math.min(3, Math.round(this.settings.startingHearts || 1))) + (botShape === 'hexagon' ? 1 : 0);

        const bot: Player = {
          id: botId,
          name: botName,
          isBot: true,
          isAlive: true,
          team: botTeam,
          color: theme.color,
          lightColor: theme.lightColor,
          darkColor: theme.darkColor,
          trailColor: theme.trailColor,
          x: botSpawn.x,
          y: botSpawn.y,
          prevX: botSpawn.x,
          prevY: botSpawn.y,
          vx: 0,
          vy: 1,
          angle: initAng,
          targetAngle: initAng,
          speed: botBaseSpeed,
          baseSpeed: botBaseSpeed,
          isBoosting: false,
          trail: [],
          territoryCount: 0,
          percentage: 0,
          kills: 0,
          score: 0,
          skin: botShape,
          lives: botBaseLives,
          maxLives: Math.max(6, botBaseLives),
          abilityCooldownUntil: nowInit + 3000 + this.matchRng() * 11000,
          abilityActiveUntil: 0,
          aiTimer: this.matchRng() * 5,
          aiMode: 'expand',
          aiColoringStyle: botStyle,
          aiLoopDirection: this.matchRng() < 0.5 ? 1 : -1,
          aiMaxTrailLength: maxLen,
          aiSubPhase: 0,
          aiPhaseTimer: 0,
          loopOrigin: { x: botSpawn.x, y: botSpawn.y }
        };

        this.players.push(bot);
        this.initTerritory(bot);
      }
    }

    // Populate O(1) lookup map
    for (let i = 0; i < this.players.length; i++) {
      this.playerById.set(this.players[i].id, this.players[i]);
    }

    // 4. Setup Real-Time Online WebSocket Sync & Initial Remote Peers
    this.setupOnlineSync();

    if (this.settings.mode === 'bed_wars') {
      this.refreshActiveBedTeams();
    }

    this.spawnInitialCoins();
    this.spawnInitialHearts();
    this.isInitializingMatch = false;
    this.flushTerritoryCanvas(true);
    this.updateStats();
  }

  public isOnlineAuthority(): boolean {
    if (!this.settings.isOnline) return true;
    const host = this.onlineHostId || onlineClient.hostId;
    if (!host || !this.myOnlineId) return true;
    return host === this.myOnlineId;
  }

  public isOnlineGuest(): boolean {
    return Boolean(this.settings.isOnline && !this.isOnlineAuthority());
  }

  private getSyncedNow(): number {
    if (!this.settings.isOnline) return Date.now();
    const offset = onlineClient.serverTimeOffsetMs || this.serverTimeOffsetMs || 0;
    return Date.now() + offset;
  }

  private reconcileSafeZoneToTime(syncedNow: number) {
    if (!this.safeZone) return;
    const sz = this.safeZone;
    const maxPhase = sz.maxPhase || MAX_SAFE_ZONE_PHASE;
    while (sz.phase < maxPhase && syncedNow >= sz.nextShrinkTime) {
      sz.radius = sz.targetRadius;
      sz.phase++;
      const stage = SAFE_ZONE_SCHEDULE[Math.min(sz.phase - 1, SAFE_ZONE_SCHEDULE.length - 1)];
      const scaledSec = this.getZoneDurationSec(stage.durationSec);
      const rawTarget = Math.max(stage.minRadius, Math.round(this.safeZoneMaxRadius * stage.radiusFrac));
      const nextTarget = Math.max(stage.minRadius, Math.min(sz.radius - 20, rawTarget));
      sz.startRadius = sz.radius;
      sz.targetRadius = nextTarget;
      sz.durationSec = scaledSec;
      sz.phaseStartTime = sz.nextShrinkTime;
      sz.nextShrinkTime = sz.phaseStartTime + scaledSec * 1000;
      sz.shrinkSpeed = Math.max(0.5, (sz.radius - nextTarget) / (scaledSec * 60));
    }
    const startRad = sz.startRadius ?? sz.radius;
    const startMs = sz.phaseStartTime ?? (sz.nextShrinkTime - (sz.durationSec || 10) * 1000);
    const totalMs = Math.max(1, sz.nextShrinkTime - startMs);
    if (sz.radius > sz.targetRadius) {
      const progress = Math.min(1, Math.max(0, (syncedNow - startMs) / totalMs));
      sz.radius = Math.max(sz.targetRadius, startRad + (sz.targetRadius - startRad) * progress);
    }
  }

  public isTeamMode(): boolean {
    return (
      this.settings.mode === 'teams' ||
      this.settings.mode === 'bed_wars' ||
      (this.settings.mode === 'battle_royale' && Boolean(this.settings.zoneTeams))
    );
  }

  public hasShrinkingZone(): boolean {
    return (
      this.settings.mode === 'battle_royale' ||
      (this.settings.mode === 'teams' && Boolean(this.settings.teamsZone))
    );
  }

  private getZoneDurationSec(baseSec: number): number {
    const speed = this.settings.zoneSpeed || 'normal';
    const mult = speed === 'relaxed' ? 1.45 : speed === 'fast' ? 0.7 : speed === 'turbo' ? 0.45 : 1.0;
    return Math.max(3, Math.round(baseSec * mult));
  }

  private getGameSpeedMultiplier(): number {
    const spd = this.settings.gameSpeed || 'normal';
    return spd === 'fast' ? 1.18 : spd === 'turbo' ? 1.35 : 1.0;
  }

  public isBedAlive(team?: TeamId): boolean {
    if (!team || this.settings.mode !== 'bed_wars') return false;
    return Boolean(this.beds[team]?.alive);
  }

  public isLocalHuman(player: Player): boolean {
    return !player.isBot && !player.isRemote && player.id >= 1 && player.id <= 4;
  }

  public getSkinAbilityKind(skinId: string): SkinAbilityKind {
    return getSkinDefinition(skinId).abilityKind;
  }

  private getSlotUpgradeLevel(slotIdx: number, key: ExtraUpgradeId, isLocalMulti: boolean): number {
    const safeSlot = Math.max(0, Math.min(3, slotIdx));
    const cfgVal = this.settings.localPlayers?.[safeSlot]?.upgrades?.[key];
    if (typeof cfgVal === 'number') return Math.max(0, Math.min(6, cfgVal));
    if (!isLocalMulti) {
      const sVal = this.settings.upgrades?.[key];
      if (typeof sVal === 'number') return Math.max(0, Math.min(6, sVal));
    }
    return 0;
  }

  public getHumanUpgradeLevel(player: Player | undefined, key: ExtraUpgradeId): number {
    if (!player || !this.isLocalHuman(player)) return 0;
    const isSingleHuman = this.localPlayers.length <= 1;
    const slotIdx = isSingleHuman
      ? Math.max(0, Math.min(3, this.settings.activeSlot ?? 0))
      : Math.max(0, Math.min(3, player.id - 1));
    return this.getSlotUpgradeLevel(slotIdx, key, !isSingleHuman);
  }

  public getHumanAbilityLevel(player?: Player): number {
    if (!player || !this.isLocalHuman(player)) return 0;
    const isSingleHuman = this.localPlayers.length <= 1;
    const slotIdx = isSingleHuman
      ? Math.max(0, Math.min(3, this.settings.activeSlot ?? 0))
      : Math.max(0, Math.min(3, player.id - 1));
    const cfgLvl = this.settings.localPlayers?.[slotIdx]?.abilityLevel;
    if (typeof cfgLvl === 'number') return Math.max(0, cfgLvl);
    return isSingleHuman ? Math.max(0, this.settings.abilityLevel || 0) : 0;
  }

  private getNearestLocalHumanDistSq(x: number, y: number): number {
    let minSq = Infinity;
    for (let i = 0; i < this.localPlayers.length; i++) {
      const lp = this.localPlayers[i];
      if (!lp.isAlive && this.localPlayers.length > 1) continue;
      if (!lp.isAlive && this.isSpectatingMode()) continue;
      const dx = x - lp.x;
      const dy = y - lp.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < minSq) minSq = dSq;
    }
    if (minSq === Infinity && this.isSpectatingMode()) {
      const spec = this.getSpectateTarget();
      if (spec) {
        minSq = (x - spec.x) ** 2 + (y - spec.y) ** 2;
      }
    }
    // On an authoritative online host, also simulate bots in full 60Hz AI/combat near ALL alive remote online friends!
    if (this.settings.isOnline && this.isOnlineAuthority()) {
      this.remotePlayerEntities.forEach((rp) => {
        if (!rp.isAlive) return;
        const dx = x - rp.x;
        const dy = y - rp.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < minSq) minSq = dSq;
      });
    }
    return minSq === Infinity && this.humanPlayer
      ? (x - this.humanPlayer.x) ** 2 + (y - this.humanPlayer.y) ** 2
      : minSq;
  }

  private setupOnlineSync() {
    if (!this.settings.isOnline) {
      this.isOnlineConnected = false;
      return;
    }

    this.myOnlineId = onlineClient.myId;
    this.onlineHostId = this.settings.onlineHostId || onlineClient.hostId || this.onlineHostId;
    this.isOnlineConnected = onlineClient.isConnected;
    this.onlinePing = onlineClient.pingMs;

    const initialPeers = this.settings.initialOnlinePlayers || onlineClient.roomState?.players || [];
    const sortedPeerIds = [...initialPeers].map(p => p.id).sort();
    const peerSlotTotal = Math.max(4, sortedPeerIds.length || 4);

    for (const peer of initialPeers) {
      if (peer.id && peer.id !== this.myOnlineId) {
        const peerSlotIdx = Math.max(0, sortedPeerIds.indexOf(peer.id));
        const hasValidPos = typeof peer.x === 'number' && typeof peer.y === 'number' && (peer.x !== 6000 || peer.y !== 6000);
        const detSpawn = hasValidPos
          ? { x: peer.x!, y: peer.y! }
          : this.getMultiplayerHumanSpawn(peer.team, peerSlotIdx, peerSlotTotal, peerSlotIdx);
        const peerEntity = this.upsertRemoteLobbyPeer({
          ...peer,
          x: detSpawn.x,
          y: detSpawn.y,
          angle: typeof peer.angle === 'number' ? peer.angle : Math.atan2(this.cityCenter.y - detSpawn.y, this.cityCenter.x - detSpawn.x)
        });
        if (peer.isAlive !== false && peerEntity.territoryCount === 0) {
          this.initTerritory(peerEntity);
        }
      }
    }

    onlineClient.patchHandlers({
      onRoomState: (state) => {
        if (state.hostId) {
          this.onlineHostId = state.hostId;
        }
      },
      onMatchStarted: undefined,
      onHostChanged: (newHostId) => {
        this.onlineHostId = newHostId;
      },
      onConnectionChange: (connected) => {
        this.isOnlineConnected = connected;
      },
      onPong: (pingMs) => {
        this.onlinePing = pingMs;
        this.serverTimeOffsetMs = onlineClient.serverTimeOffsetMs;
      },
      onPlayerJoined: (peer) => {
        if (peer.id !== onlineClient.myId) {
          const entity = this.upsertRemoteLobbyPeer(peer);
          if (peer.isAlive !== false && entity.territoryCount === 0) {
            this.initTerritory(entity);
          }
        }
      },
      onPlayerLeft: (id) => {
        const entity = this.remotePlayerEntities.get(id);
        if (entity) {
          entity.isAlive = false;
          entity.trail = [];
          if (!this.isTeamMode()) {
            this.clearPlayerTerritory(entity);
          }
          const idx = this.players.indexOf(entity);
          if (idx >= 0) this.players.splice(idx, 1);
          this.playerById.delete(entity.id);
          this.remotePlayerEntities.delete(id);
        }
        this.remotePlayers.delete(id);
      },
      onRemoteUpdate: (upd: RemotePosUpdate) => {
        this.handleRemoteUpdate(upd);
      },
      onRemoteCapture: (cap: RemoteCaptureEvent) => {
        this.handleRemoteCapture(cap);
      },
      onRemoteHit: (hit: RemoteHitEvent) => {
        this.handleIncomingRemoteHit(hit);
      },
      onRemoteEliminated: (elim: RemoteEliminatedEvent) => {
        this.handleRemoteEliminated(elim);
      },
      onRemoteBedBroken: (evt: RemoteBedBrokenEvent) => {
        this.handleRemoteBedBroken(evt);
      },
      onRemoteRoundEnded: (evt: RemoteRoundEndedEvent) => {
        this.handleRemoteRoundEnded(evt);
      },
      onRemoteBotsSync: (bots: CompactBotTuple[]) => {
        this.handleRemoteBotsSync(bots);
      },
      onRemoteBotCaptures: (captures: BotCaptureEvent[]) => {
        this.handleRemoteBotCaptures(captures);
      },
      onRemoteBotHit: (evt: RemoteBotHitEvent) => {
        this.handleRemoteBotHit(evt);
      },
      onRemoteBotEliminated: (evt: RemoteBotEliminatedEvent) => {
        this.handleRemoteBotEliminated(evt);
      },
      onRemoteBotRespawned: (evt: RemoteBotRespawnedEvent) => {
        this.handleRemoteBotRespawned(evt);
      },
      onRemotePickupSpawn: (evt: RemotePickupSpawnEvent) => {
        this.handleRemotePickupSpawn(evt);
      },
      onRemotePickupCollect: (evt: RemotePickupCollectEvent) => {
        this.handleRemotePickupCollect(evt);
      },
      onRemoteAbility: (evt: RemoteAbilityEvent) => {
        this.handleRemoteAbility(evt);
      },
      onRequestFullSync: (targetId: string) => {
        if (this.isOnlineAuthority()) {
          const snapshot = this.buildFullSyncSnapshot(targetId);
          onlineClient.sendFullSyncSnapshot(snapshot);
        }
      },
      onFullSyncSnapshot: (snap: FullSyncSnapshotPayload) => {
        this.applyFullSyncSnapshot(snap);
      }
    });

    const targetRoomCode = (this.settings.roomCode || 'SAUDI-1').trim().toUpperCase() || 'SAUDI-1';
    if (onlineClient.isConnected && onlineClient.roomState?.roomCode === targetRoomCode) {
      // Already connected inside this room from lobby — sync spawn position and request full snapshot if Guest
      onlineClient.sendPosition({
        x: Math.round(this.humanPlayer.x),
        y: Math.round(this.humanPlayer.y),
        angle: Number(this.humanPlayer.angle.toFixed(3)),
        speed: Number(this.humanPlayer.speed.toFixed(2)),
        isBoosting: false,
        invulnerable: false,
        slowed: false,
        abilityActive: false,
        trail: [],
        percentage: this.humanPlayer.percentage,
        kills: 0,
        lives: this.humanPlayer.lives || 1,
        isAlive: true,
        name: this.humanPlayer.name,
        color: this.humanPlayer.color,
        skin: this.humanPlayer.skin,
        team: this.humanPlayer.team
      });
      if (this.isOnlineGuest()) {
        onlineClient.sendClientReady();
      }
    } else {
      onlineClient.joinRoom({
        roomCode: targetRoomCode,
        name: this.humanPlayer.name,
        color: this.humanPlayer.color,
        skin: this.humanPlayer.skin,
        team: this.humanPlayer.team,
        mode: this.settings.mode,
        cityId: this.settings.cityId || 'all',
        botCount: this.settings.botCount,
        showCarRoads: Boolean(this.settings.showCarRoads),
        region: this.settings.serverRegion || 'me',
        teamsZone: this.settings.teamsZone,
        zoneTeams: this.settings.zoneTeams,
        zoneSpeed: this.settings.zoneSpeed,
        gameSpeed: this.settings.gameSpeed,
        startingHearts: this.settings.startingHearts,
        lootDensity: this.settings.lootDensity,
        x: this.humanPlayer.x,
        y: this.humanPlayer.y,
        lives: this.humanPlayer.lives || 1
      });
    }

    // Share initial circular base territory with friends in room
    const initStartMult = getStartTerritoryMultiplier(this.getHumanUpgradeLevel(this.humanPlayer, 'startTerritory'));
    const initRad = Math.round((this.getSkinAbilityKind(this.humanPlayer.skin) === 'classic' ? 132 : 114) * initStartMult);
    onlineClient.sendCapture({
      kind: 'init',
      cx: this.humanPlayer.x,
      cy: this.humanPlayer.y,
      r: initRad,
      color: this.getTerritoryPaintColor(this.humanPlayer),
      team: this.humanPlayer.team
    });
  }

  private upsertRemoteLobbyPeer(peer: LobbyRoomPlayer): Player {
    let entity = this.remotePlayerEntities.get(peer.id);
    const theme = getRandomColorTheme(this.nextRemoteNumericId);
    const color = peer.color || theme.color;
    const teamColor = this.isTeamMode() && peer.team ? TEAMS[peer.team] : null;
    const px = typeof peer.x === 'number' ? peer.x : this.cityCenter.x;
    const py = typeof peer.y === 'number' ? peer.y : this.cityCenter.y;

    if (!entity) {
      const numericId = this.nextRemoteNumericId++;
      entity = {
        id: numericId,
        onlineId: peer.id,
        name: peer.name || 'صديق أونلاين',
        isBot: false,
        isRemote: true,
        isAlive: peer.isAlive !== false,
        team: peer.team,
        color: teamColor ? teamColor.color : color,
        lightColor: teamColor ? teamColor.lightColor : color,
        darkColor: teamColor ? teamColor.darkColor : '#1E293B',
        trailColor: teamColor ? teamColor.trailColor : color,
        x: px,
        y: py,
        prevX: px,
        prevY: py,
        vx: 0,
        vy: 0,
        angle: peer.angle || 0,
        targetAngle: peer.angle || 0,
        speed: peer.speed || 6.2,
        baseSpeed: 6.2,
        isBoosting: false,
        trail: [],
        territoryCount: 0,
        percentage: peer.percentage || 0,
        kills: peer.kills || 0,
        score: 0,
        skin: peer.skin || 'classic',
        lives: peer.lives || 1,
        maxLives: 6,
        remoteTargetX: px,
        remoteTargetY: py,
        remoteTargetAngle: peer.angle || 0,
        remoteLastUpdateAt: performance.now()
      };
      this.remotePlayerEntities.set(peer.id, entity);
      this.players.push(entity);
      this.playerById.set(entity.id, entity);
    } else {
      entity.name = peer.name || entity.name;
      entity.skin = peer.skin || entity.skin;
      entity.team = peer.team ?? entity.team;
      if (teamColor) {
        entity.color = teamColor.color;
        entity.lightColor = teamColor.lightColor;
        entity.darkColor = teamColor.darkColor;
        entity.trailColor = teamColor.trailColor;
      } else if (peer.color) {
        entity.color = peer.color;
        entity.lightColor = peer.color;
        entity.trailColor = peer.color;
      }
    }
    return entity;
  }

  private handleRemoteUpdate(upd: RemotePosUpdate) {
    if (upd.id === onlineClient.myId) return;
    const now = Date.now();
    let entity = this.remotePlayerEntities.get(upd.id);
    if (!entity) {
      entity = this.upsertRemoteLobbyPeer({
        id: upd.id,
        name: upd.name || 'لاعب أونلاين',
        color: upd.color || '#3B82F6',
        skin: upd.skin || 'classic',
        team: upd.team,
        x: upd.x,
        y: upd.y,
        angle: upd.angle
      });
    } else {
      if (upd.name) entity.name = upd.name;
      if (upd.skin) entity.skin = upd.skin;
      if (upd.team !== undefined) entity.team = upd.team;
      if (this.isTeamMode() && entity.team) {
        const tc = TEAMS[entity.team];
        entity.color = tc.color;
        entity.lightColor = tc.lightColor;
        entity.darkColor = tc.darkColor;
        entity.trailColor = tc.trailColor;
      } else if (upd.color) {
        entity.color = upd.color;
        entity.lightColor = upd.color;
        entity.trailColor = upd.color;
      }
    }

    const prevX = entity.x;
    const prevY = entity.y;
    const jumpDistSq = (upd.x - prevX) * (upd.x - prevX) + (upd.y - prevY) * (upd.y - prevY);
    if (jumpDistSq > 220 * 220) {
      entity.prevX = upd.x;
      entity.prevY = upd.y;
      entity.x = upd.x;
      entity.y = upd.y;
      entity.angle = upd.angle;
    }

    entity.remoteTargetX = upd.x;
    entity.remoteTargetY = upd.y;
    entity.remoteTargetAngle = upd.angle;
    entity.remoteLastUpdateAt = performance.now();
    entity.targetAngle = upd.angle;
    entity.isBoosting = upd.isBoosting;
    entity.speed = typeof upd.speed === 'number' && upd.speed > 0 ? upd.speed : (upd.isBoosting ? 9.6 : 6.2);
    entity.invulnerableUntil = upd.invulnerable ? now + 350 : 0;
    entity.slowedUntil = upd.slowed ? now + 350 : 0;
    entity.abilityActiveUntil = upd.abilityActive ? now + 350 : 0;
    entity.percentage = upd.percentage ?? entity.percentage;
    entity.kills = upd.kills ?? entity.kills;
    if (upd.lives !== undefined) entity.lives = upd.lives;
    if (upd.isAlive !== undefined) {
      const wasDead = !entity.isAlive;
      entity.isAlive = upd.isAlive;
      if (!entity.isAlive) {
        entity.trail = [];
        return;
      }
      if (wasDead) {
        entity.eliminatedByName = undefined;
        entity.prevX = upd.x;
        entity.prevY = upd.y;
        entity.x = upd.x;
        entity.y = upd.y;
        entity.angle = upd.angle;
      }
    }
    entity.trail = Array.isArray(upd.trail) ? upd.trail : [];
  }

  private stepRemotePlayerSmoothing(p: Player) {
    p.prevX = p.x;
    p.prevY = p.y;
    const tx = p.remoteTargetX ?? p.x;
    const ty = p.remoteTargetY ?? p.y;
    const tang = p.remoteTargetAngle ?? p.angle;
    const elapsedFrames = p.remoteLastUpdateAt
      ? Math.min(3.5, Math.max(0, (performance.now() - p.remoteLastUpdateAt) / 16.6667))
      : 0;
    const predX = tx + Math.cos(tang) * p.speed * elapsedFrames * 0.65;
    const predY = ty + Math.sin(tang) * p.speed * elapsedFrames * 0.65;

    const dx = predX - p.x;
    const dy = predY - p.y;
    if (dx * dx + dy * dy > 260 * 260) {
      p.x = tx;
      p.y = ty;
    } else {
      p.x += dx * 0.52;
      p.y += dy * 0.52;
    }
    p.vx = p.x - p.prevX;
    p.vy = p.y - p.prevY;
    this.turnTowards(p, tang, 0.5);
  }

  private handleRemoteCapture(cap: RemoteCaptureEvent) {
    if (cap.id === onlineClient.myId) return;
    const entity = this.upsertRemoteLobbyPeer({
      id: cap.id,
      name: 'صديق',
      color: cap.color || '#3B82F6',
      skin: 'classic',
      team: cap.team,
      x: cap.cx,
      y: cap.cy
    });
    if (cap.kind === 'init' || cap.kind === 'circle') {
      if (typeof cap.cx === 'number' && typeof cap.cy === 'number' && typeof cap.r === 'number') {
        this.stampTerritoryCircle(entity, cap.r, cap.cx, cap.cy, true);
      }
    } else if (cap.kind === 'poly' && Array.isArray(cap.poly) && cap.poly.length >= 2) {
      entity.trail = cap.poly;
      this.closeLoopAndCapture(entity, true, true);
    }
  }

  private handleIncomingRemoteHit(hit: RemoteHitEvent) {
    if (!this.humanPlayer.isAlive) return;
    const now = Date.now();
    if (this.humanPlayer.invulnerableUntil && now < this.humanPlayer.invulnerableUntil) return;
    const attacker = this.remotePlayerEntities.get(hit.attackerId) || ({
      id: 89999,
      onlineId: hit.attackerId !== 'bot' ? hit.attackerId : undefined,
      name: hit.attackerName || 'صديق أونلاين',
      color: hit.attackerColor || '#EF4444',
      isBot: hit.attackerId === 'bot',
      isAlive: true,
      kills: 0,
      score: 0
    } as Player);
    this.eliminatePlayer(this.humanPlayer, attacker, hit.reason === 'ability' ? 'cut' : 'cut');
  }

  private handleRemoteEliminated(elim: RemoteEliminatedEvent) {
    const entity = this.remotePlayerEntities.get(elim.id);
    if (!entity) return;
    entity.isAlive = false;
    entity.trail = [];
    this.createDeathParticles(entity.x, entity.y, entity.color);
    if (!this.isTeamMode()) {
      this.clearPlayerTerritory(entity);
    }
    if (elim.killerOnlineId && elim.killerOnlineId === this.myOnlineId && this.humanPlayer) {
      this.humanPlayer.kills++;
      this.humanPlayer.score += 300;
      sound.playKill();
      this.addFloatingText(`⚔️ أقصيت ${entity.name}! +1`, entity.x, entity.y - 28, '#F59E0B');
      const bountyUpgrade = getKillBountyBonus(this.getHumanUpgradeLevel(this.humanPlayer, 'killBounty'));
      const ninjaBounty = this.getSkinAbilityKind(this.humanPlayer.skin) === 'ninja' ? 20 : 0;
      const totalBounty = bountyUpgrade + ninjaBounty;
      if (totalBounty > 0) {
        this.awardPlayerCoins(this.humanPlayer, totalBounty, entity.x, entity.y - 32);
      }
      if (this.onHumanKill) {
        this.onHumanKill(entity.name, entity.color, this.humanPlayer.kills);
      }
    }
    if (elim.killerName) {
      this.killFeed.unshift({
        id: Math.random().toString(),
        killerName: elim.killerName,
        victimName: entity.name,
        killerColor: elim.killerColor || '#F59E0B',
        victimColor: entity.color,
        timestamp: Date.now()
      });
      if (this.killFeed.length > 5) this.killFeed.pop();
    }
  }

  private handleRemoteBedBroken(evt: RemoteBedBrokenEvent) {
    if (this.settings.mode !== 'bed_wars') return;
    const bed = this.beds[evt.team];
    if (!bed || !bed.alive) return;
    this.breakBed(evt.team, evt.killerName || 'منافس', evt.killerTeam, undefined, true);
  }

  public shouldContinueRoundAfterDeath(): boolean {
    return Boolean(this.settings.isOnline && (this.settings.onlineContinueAfterDeath ?? true));
  }

  public isSpectatingMode(): boolean {
    if (!this.settings.isOnline || !this.shouldContinueRoundAfterDeath() || this.isGameOver || !this.humanPlayer) return false;
    if (this.humanPlayer.isAlive || this.humanPlayer.respawnTime) return false;
    if (this.settings.mode === 'ffa') return false;
    if (this.settings.mode === 'bed_wars' && this.isBedAlive(this.humanPlayer.team)) return false;
    return true;
  }

  public hasAliveRemoteHuman(): boolean {
    let alive = false;
    this.remotePlayerEntities.forEach((rp) => {
      if (rp.isAlive) alive = true;
    });
    return alive;
  }

  private hasOnlineHumanCanContinue(): boolean {
    if (!this.settings.isOnline) return false;
    let remoteCan = false;
    this.remotePlayerEntities.forEach((rp) => {
      if (this.settings.mode === 'bed_wars') {
        if (rp.isAlive || this.isBedAlive(rp.team)) remoteCan = true;
      } else if (rp.isAlive) {
        remoteCan = true;
      }
    });
    return remoteCan;
  }

  public getSpectateCandidates(): Player[] {
    const myTeam = this.humanPlayer?.team;
    const teamMode = this.isTeamMode();
    const teammates: Player[] = [];
    const remotes: Player[] = [];
    const bots: Player[] = [];

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.isAlive || this.isLocalHuman(p)) continue;
      if (teamMode && myTeam && p.team === myTeam) {
        teammates.push(p);
      } else if (p.isRemote) {
        remotes.push(p);
      } else {
        bots.push(p);
      }
    }

    teammates.sort((a, b) => (a.isRemote !== b.isRemote ? (a.isRemote ? -1 : 1) : b.territoryCount - a.territoryCount));
    remotes.sort((a, b) => b.territoryCount - a.territoryCount);
    bots.sort((a, b) => b.territoryCount - a.territoryCount);

    return [...teammates, ...remotes, ...bots.slice(0, 12)];
  }

  public getSpectateTarget(): Player | null {
    if (this.spectatingTargetId !== null) {
      const existing = this.playerById.get(this.spectatingTargetId);
      if (existing && existing.isAlive && !this.isLocalHuman(existing)) {
        return existing;
      }
    }
    const candidates = this.getSpectateCandidates();
    const next = candidates[0] || null;
    this.spectatingTargetId = next ? next.id : null;
    return next;
  }

  public cycleSpectateTarget(dir: 1 | -1 = 1): Player | null {
    const candidates = this.getSpectateCandidates();
    if (candidates.length === 0) {
      this.spectatingTargetId = null;
      return null;
    }
    const curIdx = candidates.findIndex(c => c.id === this.spectatingTargetId);
    const nextIdx = curIdx < 0
      ? 0
      : (curIdx + dir + candidates.length) % candidates.length;
    const picked = candidates[nextIdx];
    this.spectatingTargetId = picked.id;
    if (this.onStateUpdate) {
      this.onStateUpdate();
    }
    return picked;
  }

  private broadcastOnlineRoundEnded(evt: RemoteRoundEndedEvent) {
    if (this.settings.isOnline && this.isOnlineAuthority() && onlineClient.isConnected) {
      onlineClient.sendRoundEnded(evt);
    }
  }

  private handleRemoteRoundEnded(evt: RemoteRoundEndedEvent) {
    if (this.isGameOver || !this.settings.isOnline) return;
    if (typeof evt.survivalWave === 'number') {
      this.survivalWave = evt.survivalWave;
    }
    const teamMode = this.isTeamMode();
    const winningTeam = evt.winningTeam;
    let isWinner = false;
    if (!evt.allHumansOut) {
      if (teamMode && winningTeam) {
        isWinner = this.humanPlayer?.team === winningTeam;
      } else if (evt.winnerOnlineId && evt.winnerOnlineId === this.myOnlineId) {
        isWinner = true;
      } else if (this.settings.mode === 'ffa' && this.getPlayerRank(this.humanPlayer) === 1 && !evt.winnerName) {
        isWinner = true;
      }
    }

    this.isVictory = isWinner;
    this.isGameOver = true;
    if (isWinner && this.humanPlayer) {
      this.awardPlayerCoins(this.humanPlayer, teamMode || this.settings.mode === 'survival' ? 100 : 80, this.humanPlayer.x, this.humanPlayer.y - 40);
    }
    sound.playVictory();
    if (this.onGameOver) {
      this.onGameOver(this.buildEndMatchStats({
        rank: isWinner ? 1 : this.getPlayerRank(this.humanPlayer),
        winningTeam: winningTeam || (teamMode ? this.getLeadingTeam() : undefined),
        localWinnerName: evt.winnerName || (winningTeam ? TEAMS[winningTeam].nameAr : undefined),
        isVictoryRoyale: this.settings.mode === 'battle_royale' && isWinner,
        isTeamVictory: teamMode && isWinner,
        isBedWarsVictory: this.settings.mode === 'bed_wars' && isWinner,
        isSurvivalVictory: this.settings.mode === 'survival' && isWinner,
        isFfaVictory: this.settings.mode === 'ffa' && isWinner,
        isZoneTeams: Boolean(evt.isZoneTeams || (this.hasShrinkingZone() && teamMode))
      }));
    }
  }

  private handleRemoteBotsSync(bots: CompactBotTuple[]) {
    if (!this.isOnlineGuest()) return;
    const now = Date.now();
    const perfNow = performance.now();
    for (let i = 0; i < bots.length; i++) {
      const tuple = bots[i];
      const botId = tuple[0];
      const bx = tuple[1];
      const by = tuple[2];
      const bAng = tuple[3] / 1000;
      const bSpd = tuple[4] / 10;
      const flags = tuple[5];
      const bLives = tuple[6];
      const bPct = tuple[7] / 100;
      const flatTrail = tuple[8];

      const bot = this.playerById.get(botId);
      if (!bot || !bot.isBot) continue;

      const alive = (flags & 1) !== 0;
      bot.isAlive = alive;
      bot.isBoosting = (flags & 2) !== 0;
      bot.invulnerableUntil = (flags & 4) !== 0 ? now + 350 : 0;
      bot.slowedUntil = (flags & 8) !== 0 ? now + 350 : 0;
      bot.abilityActiveUntil = (flags & 16) !== 0 ? now + 350 : 0;
      bot.lives = bLives;
      bot.percentage = bPct;

      if (!alive) {
        bot.trail = [];
        continue;
      }

      const jumpSq = (bx - bot.x) * (bx - bot.x) + (by - bot.y) * (by - bot.y);
      if (jumpSq > 260 * 260) {
        bot.prevX = bx;
        bot.prevY = by;
        bot.x = bx;
        bot.y = by;
        bot.angle = bAng;
      }
      bot.remoteTargetX = bx;
      bot.remoteTargetY = by;
      bot.remoteTargetAngle = bAng;
      bot.remoteLastUpdateAt = perfNow;
      bot.targetAngle = bAng;
      bot.speed = bSpd > 0 ? bSpd : bot.baseSpeed;

      if (Array.isArray(flatTrail)) {
        const nextTrail: Point[] = [];
        for (let k = 0; k + 1 < flatTrail.length; k += 2) {
          nextTrail.push({ x: flatTrail[k], y: flatTrail[k + 1] });
        }
        bot.trail = nextTrail;
      }
    }
  }

  private handleRemoteBotCaptures(captures: BotCaptureEvent[]) {
    if (!this.isOnlineGuest()) return;
    for (let i = 0; i < captures.length; i++) {
      const cap = captures[i];
      const bot = this.playerById.get(cap.botId);
      if (!bot) continue;
      if ((cap.kind === 'circle' || cap.kind === 'init') && typeof cap.cx === 'number' && typeof cap.cy === 'number' && typeof cap.r === 'number') {
        this.stampTerritoryCircle(bot, cap.r, cap.cx, cap.cy, true);
      } else if (cap.kind === 'poly' && Array.isArray(cap.poly) && cap.poly.length >= 2) {
        bot.trail = cap.poly;
        this.closeLoopAndCapture(bot, true, true);
      }
    }
  }

  private handleRemoteBotHit(evt: RemoteBotHitEvent) {
    if (!this.isOnlineAuthority()) return;
    const bot = this.playerById.get(evt.botId);
    if (!bot || !bot.isBot || !bot.isAlive) return;
    if (bot.invulnerableUntil && Date.now() < bot.invulnerableUntil) return;
    const killer = this.remotePlayerEntities.get(evt.attackerOnlineId) || ({
      id: 89999,
      onlineId: evt.attackerOnlineId,
      name: evt.attackerName || 'لاعب',
      color: evt.attackerColor || '#EF4444',
      isBot: false,
      isAlive: true,
      kills: 0,
      score: 0
    } as Player);
    this.eliminatePlayer(bot, killer, 'cut');
  }

  private handleRemoteBotEliminated(evt: RemoteBotEliminatedEvent) {
    if (!this.isOnlineGuest()) return;
    const bot = this.playerById.get(evt.botId);
    if (!bot) return;
    bot.isAlive = false;
    bot.trail = [];
    bot.eliminatedByName = evt.killerName || 'منافس';
    if (this.getNearestLocalHumanDistSq(bot.x, bot.y) < 1600 * 1600) {
      this.createDeathParticles(bot.x, bot.y, bot.color);
    }
    if (!this.isTeamMode() && (this.settings.mode === 'ffa' || this.settings.mode === 'battle_royale' || this.settings.mode === 'duel' || this.settings.mode === 'survival')) {
      this.clearPlayerTerritory(bot);
    }
    if (evt.reason === 'cut' && evt.killerName) {
      this.killFeed.unshift({
        id: Math.random().toString(),
        killerName: evt.killerName,
        victimName: bot.name,
        killerColor: evt.killerColor || '#F59E0B',
        victimColor: bot.color,
        timestamp: Date.now()
      });
      if (this.killFeed.length > 5) this.killFeed.pop();
    }
    if (evt.killerOnlineId && evt.killerOnlineId === this.myOnlineId && this.humanPlayer) {
      this.humanPlayer.kills++;
      this.humanPlayer.score += 300;
      sound.playKill();
      this.addFloatingText(`⚔️ إقصاء! +1`, bot.x, bot.y, '#F59E0B');
      const bountyUpgrade = getKillBountyBonus(this.getHumanUpgradeLevel(this.humanPlayer, 'killBounty'));
      const ninjaBounty = this.getSkinAbilityKind(this.humanPlayer.skin) === 'ninja' ? 20 : 0;
      const totalBounty = bountyUpgrade + ninjaBounty;
      if (totalBounty > 0) {
        this.awardPlayerCoins(this.humanPlayer, totalBounty, bot.x, bot.y - 32);
      }
      if (this.onHumanKill) {
        this.onHumanKill(bot.name, bot.color, this.humanPlayer.kills);
      }
    }
  }

  private handleRemoteBotRespawned(evt: RemoteBotRespawnedEvent) {
    if (!this.isOnlineGuest()) return;
    const b = evt.bot;
    const bot = this.playerById.get(b.id);
    if (!bot) return;
    bot.name = b.name;
    bot.x = b.x;
    bot.y = b.y;
    bot.prevX = b.x;
    bot.prevY = b.y;
    bot.remoteTargetX = b.x;
    bot.remoteTargetY = b.y;
    bot.angle = b.angle;
    bot.remoteTargetAngle = b.angle;
    bot.isAlive = true;
    bot.lives = b.lives;
    bot.skin = b.skin;
    bot.color = b.color;
    bot.lightColor = b.lightColor;
    bot.darkColor = b.darkColor;
    bot.trailColor = b.trailColor;
    bot.team = b.team;
    bot.trail = [];
    bot.minGX = undefined;
    bot.maxGX = undefined;
    bot.minGY = undefined;
    bot.maxGY = undefined;
    if (this.settings.mode !== 'bed_wars') {
      this.initTerritory(bot);
    }
  }

  private handleRemotePickupSpawn(evt: RemotePickupSpawnEvent) {
    if (evt.kind === 'coin') {
      const items = evt.items as MoneyPickup[];
      for (let i = 0; i < items.length; i++) {
        const c = items[i];
        if (!this.coins.some(existing => existing.id === c.id)) {
          this.coins.push(c);
          if (c.id >= this.nextCoinId) this.nextCoinId = c.id + 1;
        }
      }
    } else if (evt.kind === 'heart') {
      const items = evt.items as HeartPickup[];
      for (let i = 0; i < items.length; i++) {
        const h = items[i];
        if (!this.hearts.some(existing => existing.id === h.id)) {
          this.hearts.push(h);
          if (h.id >= this.nextHeartId) this.nextHeartId = h.id + 1;
        }
      }
    }
  }

  private handleRemotePickupCollect(evt: RemotePickupCollectEvent) {
    if (evt.kind === 'coin') {
      const idx = this.coins.findIndex(c => c.id === evt.id);
      if (idx >= 0) this.coins.splice(idx, 1);
    } else if (evt.kind === 'heart') {
      const idx = this.hearts.findIndex(h => h.id === evt.id);
      if (idx >= 0) this.hearts.splice(idx, 1);
    }
  }

  private handleRemoteAbility(evt: RemoteAbilityEvent) {
    if (evt.id === onlineClient.myId) return;
    const owner = this.remotePlayerEntities.get(evt.id);
    if (!owner || !owner.isAlive) return;
    const now = Date.now();
    const px = evt.x;
    const py = evt.y;
    const ang = evt.angle;
    const powerMult = evt.powerMult || 1;
    const blastMult = evt.blastMult || 1;
    const abilityLevel = evt.abilityLevel || 0;
    const isNearHuman = this.getNearestLocalHumanDistSq(px, py) < 1150 * 1150;
    const kind = evt.abilityKind;

    if (kind === 'classic') {
      if (isNearHuman) sound.playAbility('magic');
      this.abilityRings.push({ x: px, y: py, radius: 22, maxRadius: Math.round(130 * powerMult * blastMult), color: evt.color, alpha: 0.95, lineWidth: 6 });
    } else if (kind === 'circle') {
      if (isNearHuman) sound.playAbility('magic');
      this.abilityRings.push({ x: px, y: py, radius: 30, maxRadius: Math.round(340 * powerMult), color: evt.color, alpha: 0.9, lineWidth: 5 });
    } else if (kind === 'triangle' || kind === 'hexagon' || kind === 'ghost') {
      if (isNearHuman) sound.playAbility(kind === 'triangle' ? 'dash' : 'shield');
      owner.invulnerableUntil = now + 2600;
      this.abilityRings.push({ x: px, y: py, radius: 22, maxRadius: 155, color: evt.color, alpha: 0.95, lineWidth: 6 });
    } else if (kind === 'car') {
      if (isNearHuman) sound.playAbility('dash');
      this.abilityRings.push({ x: px, y: py, radius: 22, maxRadius: 150, color: evt.color, alpha: 0.95, lineWidth: 6 });
    } else if (kind === 'diamond') {
      if (isNearHuman) sound.playAbility('magic');
      this.abilityRings.push({ x: px, y: py, radius: 25, maxRadius: Math.round(190 * powerMult), color: evt.color, alpha: 0.95, lineWidth: 5 });
    } else if (kind === 'crown') {
      if (isNearHuman) sound.playAbility('magic');
      this.abilityRings.push({ x: px, y: py, radius: 30, maxRadius: Math.round(240 * powerMult * blastMult), color: evt.color, alpha: 1, lineWidth: 8 });
    } else if (kind === 'star_shape') {
      if (isNearHuman) sound.playAbility('blast');
      const blastRad = Math.round(290 * powerMult * blastMult);
      const blastRadSq = blastRad * blastRad;
      this.abilityRings.push({ x: px, y: py, radius: 25, maxRadius: blastRad, color: evt.color, alpha: 1, lineWidth: 8 });
      if (this.humanPlayer.isAlive && (!this.isTeamMode() || this.humanPlayer.team !== owner.team)) {
        const invuln = Boolean(this.humanPlayer.invulnerableUntil && now < this.humanPlayer.invulnerableUntil);
        let trailHit = false;
        if (!invuln && this.humanPlayer.trail.length >= 2) {
          for (let t = 0; t < this.humanPlayer.trail.length; t++) {
            const dxT = this.humanPlayer.trail[t].x - px;
            const dyT = this.humanPlayer.trail[t].y - py;
            if (dxT * dxT + dyT * dyT <= blastRadSq) {
              trailHit = true;
              break;
            }
          }
        }
        if (trailHit) {
          this.eliminatePlayer(this.humanPlayer, owner, 'cut');
        } else {
          const dxE = this.humanPlayer.x - px;
          const dyE = this.humanPlayer.y - py;
          const dSq = dxE * dxE + dyE * dyE;
          if (dSq > 1 && dSq <= blastRadSq) {
            const pushAng = Math.atan2(dyE, dxE);
            this.humanPlayer.x += Math.cos(pushAng) * 110;
            this.humanPlayer.y += Math.sin(pushAng) * 110;
            this.humanPlayer.targetAngle = pushAng;
          }
        }
      }
    } else if (kind === 'visor') {
      if (isNearHuman) sound.playAbility('magic');
      const empRad = Math.round(380 * powerMult * blastMult);
      const empRadSq = empRad * empRad;
      const freezeMs = Math.round(3500 * powerMult);
      this.abilityRings.push({ x: px, y: py, radius: 28, maxRadius: empRad, color: evt.color, alpha: 1, lineWidth: 7 });
      if (this.humanPlayer.isAlive && (!this.isTeamMode() || this.humanPlayer.team !== owner.team)) {
        const dxE = this.humanPlayer.x - px;
        const dyE = this.humanPlayer.y - py;
        if (dxE * dxE + dyE * dyE <= empRadSq) {
          this.humanPlayer.slowedUntil = now + freezeMs;
          this.addFloatingText('❄️ تجميد!', this.humanPlayer.x, this.humanPlayer.y - 24, '#22D3EE');
        }
      }
    } else if (kind === 'rocket') {
      if (isNearHuman) sound.playAbility('blast');
      this.projectiles.push({
        id: this.nextProjectileId++,
        ownerId: owner.id,
        kind: 'rocket',
        x: px + Math.cos(ang) * 20,
        y: py + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 22,
        vy: Math.sin(ang) * 22,
        angle: ang,
        spin: 0,
        ttl: Math.round(34 * powerMult * blastMult),
        color: evt.color
      });
    } else if (kind === 'ninja') {
      if (isNearHuman) sound.playAbility('dash');
      const offsets =
        abilityLevel >= 4
          ? [-0.42, -0.21, 0, 0.21, 0.42]
          : abilityLevel >= 2
          ? [-0.34, -0.11, 0.11, 0.34]
          : [-0.26, 0, 0.26];
      for (const off of offsets) {
        const a = ang + off;
        this.projectiles.push({
          id: this.nextProjectileId++,
          ownerId: owner.id,
          kind: 'shuriken',
          x: px + Math.cos(a) * 18,
          y: py + Math.sin(a) * 18,
          vx: Math.cos(a) * 24,
          vy: Math.sin(a) * 24,
          angle: a,
          spin: 0.45,
          ttl: Math.round(28 * powerMult * blastMult),
          color: evt.color
        });
      }
    }
  }

  private buildFullSyncSnapshot(targetId: string): FullSyncSnapshotPayload {
    // Run-length encode 600x600 grid ([ownerId, count, ...]) — typically compresses to ~2-8 KB!
    const gridRle: number[] = [];
    const g = this.grid;
    let curVal = g[0];
    let curCount = 1;
    for (let i = 1; i < g.length; i++) {
      const v = g[i];
      if (v === curVal) {
        curCount++;
      } else {
        gridRle.push(curVal, curCount);
        curVal = v;
        curCount = 1;
      }
    }
    gridRle.push(curVal, curCount);

    const bots: FullSyncSnapshotPayload['bots'] = [];
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.isBot) continue;
      bots.push({
        id: p.id,
        x: Math.round(p.x),
        y: Math.round(p.y),
        angle: Number(p.angle.toFixed(3)),
        speed: Number(p.speed.toFixed(2)),
        isAlive: p.isAlive,
        isBoosting: p.isBoosting,
        lives: p.lives || 1,
        percentage: p.percentage,
        kills: p.kills,
        trail: p.trail.slice(0, 24).map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) })),
        color: p.color,
        lightColor: p.lightColor,
        darkColor: p.darkColor,
        trailColor: p.trailColor,
        skin: p.skin,
        name: p.name,
        team: p.team
      });
    }

    const peers: NonNullable<FullSyncSnapshotPayload['peers']> = [];
    if (this.humanPlayer) {
      peers.push({
        onlineId: this.myOnlineId,
        localId: this.humanPlayer.id,
        x: Math.round(this.humanPlayer.x),
        y: Math.round(this.humanPlayer.y),
        angle: Number(this.humanPlayer.angle.toFixed(3)),
        isAlive: this.humanPlayer.isAlive,
        lives: this.humanPlayer.lives || 1,
        kills: this.humanPlayer.kills,
        percentage: this.humanPlayer.percentage,
        trail: this.humanPlayer.trail.slice(0, 28).map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) }))
      });
    }
    this.remotePlayerEntities.forEach((rp, onlineId) => {
      peers.push({
        onlineId,
        localId: rp.id,
        x: Math.round(rp.x),
        y: Math.round(rp.y),
        angle: Number(rp.angle.toFixed(3)),
        isAlive: rp.isAlive,
        lives: rp.lives || 1,
        kills: rp.kills,
        percentage: rp.percentage,
        trail: rp.trail.slice(0, 28).map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) }))
      });
    });

    return {
      targetId,
      gridRle,
      beds: this.settings.mode === 'bed_wars'
        ? {
            blue: { alive: this.beds.blue.alive, brokenByName: this.beds.blue.brokenByName, brokenByTeam: this.beds.blue.brokenByTeam },
            red: { alive: this.beds.red.alive, brokenByName: this.beds.red.brokenByName, brokenByTeam: this.beds.red.brokenByTeam },
            yellow: { alive: this.beds.yellow.alive, brokenByName: this.beds.yellow.brokenByName, brokenByTeam: this.beds.yellow.brokenByTeam },
            green: { alive: this.beds.green.alive, brokenByName: this.beds.green.brokenByName, brokenByTeam: this.beds.green.brokenByTeam }
          }
        : undefined,
      safeZone: this.safeZone ? { ...this.safeZone } : undefined,
      survivalWave: this.settings.mode === 'survival' ? this.survivalWave : undefined,
      nextSurvivalWaveAt: this.settings.mode === 'survival' ? this.nextSurvivalWaveAt : undefined,
      coins: this.coins.slice(),
      hearts: this.hearts.slice(),
      bots,
      peers
    };
  }

  private applyFullSyncSnapshot(snap: FullSyncSnapshotPayload) {
    if (!this.isOnlineGuest()) return;
    this.appliedFullSync = true;
    const perfNow = performance.now();

    // 1. Decode RLE grid into this.grid + remap Host peer IDs to Guest local entity IDs in non-team modes
    const isTeam = this.isTeamMode();
    const ownerRemap = new Map<number, number>();
    if (!isTeam && Array.isArray(snap.peers)) {
      for (let i = 0; i < snap.peers.length; i++) {
        const p = snap.peers[i];
        if (!p.onlineId || typeof p.localId !== 'number') continue;
        if (p.onlineId === this.myOnlineId && this.humanPlayer) {
          ownerRemap.set(p.localId, this.humanPlayer.id);
        } else {
          const rp = this.remotePlayerEntities.get(p.onlineId);
          if (rp) {
            ownerRemap.set(p.localId, rp.id);
          }
        }
      }
    }

    if (Array.isArray(snap.gridRle) && snap.gridRle.length >= 2) {
      this.grid.fill(0);
      this.cellOwners.fill(0);
      this.territoryPixels.fill(0x00000000);
      this.teamCellCounts = { blue: 0, red: 0, yellow: 0, green: 0 };
      this.teamBounds = {
        blue: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 },
        red: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 },
        yellow: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 },
        green: { minGX: GRID_SIZE - 1, maxGX: 0, minGY: GRID_SIZE - 1, maxGY: 0 }
      };
      for (let i = 0; i < this.players.length; i++) {
        this.players[i].territoryCount = 0;
        this.players[i].minGX = undefined;
        this.players[i].maxGX = undefined;
        this.players[i].minGY = undefined;
        this.players[i].maxGY = undefined;
      }

      let cursor = 0;
      for (let i = 0; i + 1 < snap.gridRle.length && cursor < this.totalCells; i += 2) {
        const rawVal = snap.gridRle[i];
        const count = snap.gridRle[i + 1];
        const end = Math.min(this.totalCells, cursor + count);
        if (rawVal > 0) {
          const mappedVal = !isTeam ? (ownerRemap.get(rawVal) ?? rawVal) : rawVal;
          this.grid.fill(mappedVal, cursor, end);
        }
        cursor = end;
      }

      // Build lookup for owner colors & players
      const colorHexByOwner = new Map<number, string>();
      const color32ByOwner = new Map<number, number>();
      if (isTeam) {
        (['blue', 'red', 'yellow', 'green'] as TeamId[]).forEach(t => {
          const code = this.teamToId(t);
          colorHexByOwner.set(code, TEAMS[t].color);
          color32ByOwner.set(code, this.hexToABGR(TEAMS[t].color, 1.0));
        });
      } else {
        for (let i = 0; i < this.players.length; i++) {
          const p = this.players[i];
          colorHexByOwner.set(p.id, p.color);
          color32ByOwner.set(p.id, this.hexToABGR(p.color, 1.0));
        }
      }

      // Repaint 4x4 territoryTiles + minimap pixels in clean horizontal spans
      for (let i = 0; i < this.territoryTiles.length; i++) {
        this.territoryTiles[i].ctx.clearRect(0, 0, TILE_PX, TILE_PX);
      }

      for (let gy = 0; gy < GRID_SIZE; gy++) {
        let runOwner = 0;
        let runStartX = 0;
        const rowBase = gy * GRID_SIZE;

        const flushSpan = (endX: number) => {
          if (runOwner <= 0) return;
          const hex = colorHexByOwner.get(runOwner) || '#3B82F6';
          const rx = runStartX * CELL_SIZE;
          const ry = gy * CELL_SIZE;
          const rw = (endX - runStartX) * CELL_SIZE;
          this.withTilesInBounds(rx, ry, rx + rw, ry + CELL_SIZE, (ctx) => {
            ctx.fillStyle = hex;
            ctx.fillRect(rx - 0.5, ry - 0.5, rw + 1, CELL_SIZE + 1);
          });
        };

        for (let gx = 0; gx < GRID_SIZE; gx++) {
          const idx = rowBase + gx;
          const ownerCode = this.grid[idx];
          if (ownerCode > 0 && this.cityMask[idx] === 1) {
            const c32 = color32ByOwner.get(ownerCode) ?? 0xffF6823B;
            this.territoryPixels[idx] = c32;
            if (isTeam) {
              const t = this.idToTeam(ownerCode);
              if (t) {
                this.teamCellCounts[t]++;
                const tb = this.teamBounds[t];
                if (gx < tb.minGX) tb.minGX = gx;
                if (gx > tb.maxGX) tb.maxGX = gx;
                if (gy < tb.minGY) tb.minGY = gy;
                if (gy > tb.maxGY) tb.maxGY = gy;
              }
            } else {
              this.cellOwners[idx] = ownerCode;
              const ownerPlayer = this.playerById.get(ownerCode);
              if (ownerPlayer) {
                ownerPlayer.territoryCount++;
                this.expandPlayerBounds(ownerPlayer, gx, gy);
              }
            }
          }

          if (ownerCode !== runOwner) {
            flushSpan(gx);
            runOwner = ownerCode;
            runStartX = gx;
          }
        }
        flushSpan(GRID_SIZE);
      }

      // Restore own base territory around humanPlayer if human joined mid-match after Host captured
      if (this.humanPlayer && this.humanPlayer.isAlive && !isTeam && this.humanPlayer.territoryCount === 0) {
        this.initTerritory(this.humanPlayer);
        const h = this.humanPlayer;
        const isClassicLarge = this.getSkinAbilityKind(h.skin) === 'classic';
        const startMult = getStartTerritoryMultiplier(this.getHumanUpgradeLevel(h, 'startTerritory'));
        const circleRad = Math.round((isClassicLarge ? 132 : 114) * startMult);
        const centerX = Math.floor(h.x / CELL_SIZE) * CELL_SIZE + CELL_SIZE / 2;
        const centerY = Math.floor(h.y / CELL_SIZE) * CELL_SIZE + CELL_SIZE / 2;
        onlineClient.sendCapture({
          kind: 'init',
          cx: centerX,
          cy: centerY,
          r: circleRad,
          color: this.getTerritoryPaintColor(h),
          team: h.team
        });
      }

      this.markTerritoryDirty(0, GRID_SIZE - 1, 0, GRID_SIZE - 1);
      this.flushTerritoryCanvas(true);
    }

    // 2. Sync Bed states
    if (snap.beds && this.settings.mode === 'bed_wars') {
      (['blue', 'red', 'yellow', 'green'] as TeamId[]).forEach((t) => {
        const bSnap = snap.beds![t];
        if (bSnap && this.beds[t]) {
          this.beds[t].alive = bSnap.alive;
          this.beds[t].brokenByName = bSnap.brokenByName;
          this.beds[t].brokenByTeam = bSnap.brokenByTeam;
        }
      });
      this.refreshActiveBedTeams();
    }

    // 3. Sync SafeZone & Survival Wave
    if (snap.safeZone && this.hasShrinkingZone()) {
      this.safeZone = { ...snap.safeZone };
      this.reconcileSafeZoneToTime(this.getSyncedNow());
    }
    if (typeof snap.survivalWave === 'number') {
      this.survivalWave = snap.survivalWave;
    }
    if (typeof snap.nextSurvivalWaveAt === 'number') {
      this.nextSurvivalWaveAt = snap.nextSurvivalWaveAt;
    }

    // 4. Sync Coins & Hearts
    if (Array.isArray(snap.coins)) {
      this.coins = snap.coins.slice();
      this.nextCoinId = this.coins.reduce((m, c) => Math.max(m, c.id + 1), this.nextCoinId);
    }
    if (Array.isArray(snap.hearts)) {
      this.hearts = snap.hearts.slice();
      this.nextHeartId = this.hearts.reduce((m, h) => Math.max(m, h.id + 1), this.nextHeartId);
    }

    // 5. Sync Bots
    if (Array.isArray(snap.bots)) {
      for (let i = 0; i < snap.bots.length; i++) {
        const b = snap.bots[i];
        const bot = this.playerById.get(b.id);
        if (!bot || !bot.isBot) continue;
        bot.x = b.x;
        bot.y = b.y;
        bot.prevX = b.x;
        bot.prevY = b.y;
        bot.remoteTargetX = b.x;
        bot.remoteTargetY = b.y;
        bot.angle = b.angle;
        bot.remoteTargetAngle = b.angle;
        bot.remoteLastUpdateAt = perfNow;
        bot.speed = b.speed || bot.baseSpeed;
        bot.isAlive = b.isAlive;
        bot.isBoosting = b.isBoosting;
        bot.lives = b.lives;
        bot.percentage = b.percentage;
        bot.kills = b.kills;
        bot.trail = b.trail || [];
        bot.color = b.color;
        bot.lightColor = b.lightColor;
        bot.darkColor = b.darkColor;
        bot.trailColor = b.trailColor;
        bot.skin = b.skin;
        bot.name = b.name;
        bot.team = b.team;
      }
    }

    // 6. Sync remote peer positions & kills
    if (Array.isArray(snap.peers)) {
      for (let i = 0; i < snap.peers.length; i++) {
        const p = snap.peers[i];
        if (!p.onlineId || p.onlineId === this.myOnlineId) continue;
        const entity = this.remotePlayerEntities.get(p.onlineId);
        if (!entity) continue;
        entity.x = p.x;
        entity.y = p.y;
        entity.prevX = p.x;
        entity.prevY = p.y;
        entity.remoteTargetX = p.x;
        entity.remoteTargetY = p.y;
        entity.angle = p.angle;
        entity.remoteTargetAngle = p.angle;
        entity.remoteLastUpdateAt = perfNow;
        entity.isAlive = p.isAlive;
        entity.lives = p.lives;
        entity.kills = p.kills;
        entity.percentage = p.percentage;
        entity.trail = p.trail || [];
      }
    }

    this.updateStats();
  }

  public disconnectOnline() {
    onlineClient.patchHandlers({
      onRoomState: undefined,
      onHostChanged: undefined,
      onPlayerJoined: undefined,
      onPlayerLeft: undefined,
      onRemoteUpdate: undefined,
      onRemoteCapture: undefined,
      onRemoteHit: undefined,
      onRemoteEliminated: undefined,
      onRemoteBedBroken: undefined,
      onRemoteBotsSync: undefined,
      onRemoteBotCaptures: undefined,
      onRemoteBotHit: undefined,
      onRemoteBotEliminated: undefined,
      onRemoteBotRespawned: undefined,
      onRemotePickupSpawn: undefined,
      onRemotePickupCollect: undefined,
      onRemoteAbility: undefined,
      onRequestFullSync: undefined,
      onFullSyncSnapshot: undefined
    });
  }

  // Build rasterized interior mask from selected country/city silhouette OR car-road street network
  private buildCityMask() {
    if (this.currentCity?.isRoadNetwork) {
      this.isRoadMap = true;
      this.cityPolygonWorld = [];
      const outerMin = ROAD_MIN_CENTER - ROAD_HALF_WIDTH;
      const outerMax = ROAD_MAX_CENTER + ROAD_HALF_WIDTH;
      this.cityBounds = { minX: outerMin, minY: outerMin, maxX: outerMax, maxY: outerMax };
      this.cityMask.fill(0);

      const gMin = Math.max(0, Math.floor(outerMin / CELL_SIZE));
      const gMax = Math.min(GRID_SIZE - 1, Math.ceil(outerMax / CELL_SIZE));
      let roadCells = 0;

      for (let gy = gMin; gy <= gMax; gy++) {
        const py = gy * CELL_SIZE + CELL_SIZE * 0.5;
        const ry = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(py / ROAD_PERIOD) * ROAD_PERIOD));
        const dy = Math.abs(py - ry);
        for (let gx = gMin; gx <= gMax; gx++) {
          const px = gx * CELL_SIZE + CELL_SIZE * 0.5;
          const rx = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(px / ROAD_PERIOD) * ROAD_PERIOD));
          const dx = Math.abs(px - rx);
          if (
            dx <= ROAD_HALF_WIDTH ||
            dy <= ROAD_HALF_WIDTH ||
            dx * dx + dy * dy <= ROAD_INTERSECTION_RADIUS * ROAD_INTERSECTION_RADIUS
          ) {
            this.cityMask[gy * GRID_SIZE + gx] = 1;
            roadCells++;
          }
        }
      }

      this.playableCells = roadCells;
      this.cityCenter = { x: 6400, y: 6400 };
      const roadCorners = [
        Math.hypot(outerMin - this.cityCenter.x, outerMin - this.cityCenter.y),
        Math.hypot(outerMax - this.cityCenter.x, outerMin - this.cityCenter.y),
        Math.hypot(outerMin - this.cityCenter.x, outerMax - this.cityCenter.y),
        Math.hypot(outerMax - this.cityCenter.x, outerMax - this.cityCenter.y)
      ];
      this.safeZoneOuterRadius = Math.round(Math.max(...roadCorners) * 1.01);
      this.safeZoneMaxRadius = Math.round(Math.max(Math.abs(outerMax - this.cityCenter.x), Math.abs(this.cityCenter.y - outerMin)) * 0.98);

      const deepCells: number[] = [];
      for (let gy = gMin + 2; gy <= gMax - 2; gy++) {
        for (let gx = gMin + 2; gx <= gMax - 2; gx++) {
          const idx = gy * GRID_SIZE + gx;
          if (this.cityMask[idx] !== 1) continue;
          let allClear = true;
          for (let ddy = -2; ddy <= 2 && allClear; ddy++) {
            const row = (gy + ddy) * GRID_SIZE;
            for (let ddx = -2; ddx <= 2; ddx++) {
              if (this.cityMask[row + gx + ddx] !== 1) {
                allClear = false;
                break;
              }
            }
          }
          if (allClear) deepCells.push(idx);
        }
      }
      this.validSpawnCells = deepCells;
      return;
    }

    this.isRoadMap = false;

    if (!this.currentCity || !this.currentCity.polygon || this.currentCity.polygon.length < 3) {
      this.cityPolygonWorld = [];
      this.cityMask.fill(1);
      this.playableCells = this.totalCells;
      this.cityCenter = { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
      this.cityBounds = { minX: 0, minY: 0, maxX: WORLD_SIZE, maxY: WORLD_SIZE };
      this.validSpawnCells = [];
      this.safeZoneOuterRadius = Math.round(Math.hypot(WORLD_SIZE / 2, WORLD_SIZE / 2));
      this.safeZoneMaxRadius = WORLD_SIZE / 2;
      return;
    }

    const pad = 500;
    const fullSpan = WORLD_SIZE - pad * 2;
    const sizeScale = Math.max(0.24, Math.min(1, this.currentCity.sizeScale ?? 1));
    const span = fullSpan * sizeScale;
    const offset = (WORLD_SIZE - span) / 2;
    const poly = this.currentCity.polygon.map(([nx, ny]) => ({
      x: offset + nx * span,
      y: offset + ny * span
    }));
    this.cityPolygonWorld = poly;

    let minX = WORLD_SIZE;
    let minY = WORLD_SIZE;
    let maxX = 0;
    let maxY = 0;
    for (let i = 0; i < poly.length; i++) {
      const pt = poly[i];
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
    this.cityBounds = { minX, minY, maxX, maxY };

    const gMinX = Math.max(0, Math.floor(minX / CELL_SIZE));
    const gMaxX = Math.min(GRID_SIZE - 1, Math.ceil(maxX / CELL_SIZE));
    const gMinY = Math.max(0, Math.floor(minY / CELL_SIZE));
    const gMaxY = Math.min(GRID_SIZE - 1, Math.ceil(maxY / CELL_SIZE));

    this.cityMask.fill(0);
    let insideCount = 0;
    let sumX = 0;
    let sumY = 0;
    const nPoly = poly.length;

    for (let gy = gMinY; gy <= gMaxY; gy++) {
      const py = gy * CELL_SIZE + CELL_SIZE * 0.5;
      for (let gx = gMinX; gx <= gMaxX; gx++) {
        const px = gx * CELL_SIZE + CELL_SIZE * 0.5;
        let inside = false;
        for (let i = 0, j = nPoly - 1; i < nPoly; j = i++) {
          const xi = poly[i].x, yi = poly[i].y;
          const xj = poly[j].x, yj = poly[j].y;
          const intersect = ((yi > py) !== (yj > py)) &&
            (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
          if (intersect) inside = !inside;
        }
        if (inside) {
          this.cityMask[gy * GRID_SIZE + gx] = 1;
          insideCount++;
          sumX += px;
          sumY += py;
        }
      }
    }

    if (insideCount < 80) {
      this.cityMask.fill(1);
      this.playableCells = this.totalCells;
      this.cityCenter = { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
      this.validSpawnCells = [];
      return;
    }

    this.playableCells = insideCount;
    const avgX = sumX / insideCount;
    const avgY = sumY / insideCount;

    // Collect deep interior spawn cells (2-cell margin from coastline so bases fit cleanly)
    const deepCells: number[] = [];
    const shallowCells: number[] = [];
    for (let gy = gMinY; gy <= gMaxY; gy++) {
      for (let gx = gMinX; gx <= gMaxX; gx++) {
        const idx = gy * GRID_SIZE + gx;
        if (this.cityMask[idx] !== 1) continue;
        shallowCells.push(idx);

        if (gx >= 2 && gx < GRID_SIZE - 2 && gy >= 2 && gy < GRID_SIZE - 2) {
          let allClear = true;
          for (let dy = -2; dy <= 2 && allClear; dy++) {
            const row = (gy + dy) * GRID_SIZE;
            for (let dx = -2; dx <= 2; dx++) {
              if (this.cityMask[row + gx + dx] !== 1) {
                allClear = false;
                break;
              }
            }
          }
          if (allClear) deepCells.push(idx);
        }
      }
    }

    this.validSpawnCells = deepCells.length >= Math.min(250, Math.floor(shallowCells.length * 0.45)) ? deepCells : shallowCells;

    // Snap cityCenter to nearest valid interior cell to centroid (handles crescent countries!)
    let bestCenterIdx = this.validSpawnCells[0];
    let bestDistSq = Infinity;
    for (let i = 0; i < this.validSpawnCells.length; i++) {
      const idx = this.validSpawnCells[i];
      const cx = (idx % GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5;
      const cy = Math.floor(idx / GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5;
      const dSq = (cx - avgX) * (cx - avgX) + (cy - avgY) * (cy - avgY);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestCenterIdx = idx;
      }
    }
    this.cityCenter = {
      x: (bestCenterIdx % GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5,
      y: Math.floor(bestCenterIdx / GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5
    };

    // Safe Zone radii tailored strictly to the selected country/stage silhouette from the start
    let maxRad = Math.round(2200 * sizeScale);
    let sumDist = 0;
    for (let i = 0; i < poly.length; i++) {
      const d = Math.hypot(poly[i].x - this.cityCenter.x, poly[i].y - this.cityCenter.y);
      sumDist += d;
      if (d > maxRad) maxRad = d;
    }
    const avgPolyDist = poly.length > 0 ? sumDist / poly.length : maxRad * 0.85;
    this.safeZoneOuterRadius = Math.round(maxRad * 1.02);
    this.safeZoneMaxRadius = Math.round(Math.max(700, Math.min(maxRad * 0.95, avgPolyDist * 1.15)));
  }

  public isPointInCity(x: number, y: number): boolean {
    const gx = Math.floor(x / CELL_SIZE);
    const gy = Math.floor(y / CELL_SIZE);
    if (gx < 0 || gx >= GRID_SIZE || gy < 0 || gy >= GRID_SIZE) return false;
    return this.cityMask[gy * GRID_SIZE + gx] === 1;
  }

  private cellIndexToWorld(idx: number, jitterFrac: number = 0.2): Point {
    const gx = idx % GRID_SIZE;
    const gy = Math.floor(idx / GRID_SIZE);
    const jx = jitterFrac > 0 ? (this.matchRng() - 0.5) * CELL_SIZE * jitterFrac : 0;
    const jy = jitterFrac > 0 ? (this.matchRng() - 0.5) * CELL_SIZE * jitterFrac : 0;
    return {
      x: gx * CELL_SIZE + CELL_SIZE * 0.5 + jx,
      y: gy * CELL_SIZE + CELL_SIZE * 0.5 + jy
    };
  }

  private findClosestValidCell(targetX: number, targetY: number, pool: number[] = this.validSpawnCells): Point {
    if (pool.length === 0) return { x: this.cityCenter.x, y: this.cityCenter.y };
    let bestIdx = pool[0];
    let bestDistSq = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const idx = pool[i];
      const px = (idx % GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5;
      const py = Math.floor(idx / GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5;
      const dSq = (px - targetX) * (px - targetX) + (py - targetY) * (py - targetY);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    return this.cellIndexToWorld(bestIdx, 0);
  }

  private getDuelSpawnPair(): { human: Point; bot: Point } {
    const w = this.cityBounds.maxX - this.cityBounds.minX;
    const h = this.cityBounds.maxY - this.cityBounds.minY;
    if (w >= h * 0.85) {
      const leftPt = this.findClosestValidCell(this.cityBounds.minX + w * 0.28, this.cityCenter.y);
      const rightPt = this.findClosestValidCell(this.cityBounds.minX + w * 0.72, this.cityCenter.y);
      return { human: leftPt, bot: rightPt };
    }
    const topPt = this.findClosestValidCell(this.cityCenter.x, this.cityBounds.minY + h * 0.28);
    const botPt = this.findClosestValidCell(this.cityCenter.x, this.cityBounds.minY + h * 0.72);
    return { human: topPt, bot: botPt };
  }

  // Well-separated PvP spawn ring for 2-4 local split-screen players & online multiplayer peers
  private getMultiplayerHumanSpawn(
    team: TeamId | undefined,
    slotIndex: number,
    totalSlots: number,
    sameTeamSlot: number
  ): Point {
    const safeTotal = Math.max(2, totalSlots);

    if (this.isTeamMode() && team) {
      const stageScale = Math.max(0.28, Math.min(1, this.currentCity?.sizeScale ?? 1));
      const basePt = this.settings.mode === 'bed_wars' && this.beds[team]
        ? { x: this.beds[team].x, y: this.beds[team].y }
        : this.getSpawnPoint(team, 0, 1, true);
      if (sameTeamSlot === 0) return basePt;
      const offsetAng = (sameTeamSlot - 1) * ((Math.PI * 2) / 3) + 0.6;
      const dist = this.settings.mode === 'bed_wars' ? Math.round(140 * Math.max(0.6, stageScale)) : Math.round(760 * stageScale);
      const tx = Math.max(450, Math.min(WORLD_SIZE - 450, basePt.x + Math.cos(offsetAng) * dist));
      const ty = Math.max(450, Math.min(WORLD_SIZE - 450, basePt.y + Math.sin(offsetAng) * dist));
      if (this.currentCity && this.validSpawnCells.length > 0) {
        return this.findClosestValidCell(tx, ty);
      }
      return { x: tx, y: ty };
    }

    if (this.currentCity && this.validSpawnCells.length > 0) {
      const spanW = Math.max(700, this.cityBounds.maxX - this.cityBounds.minX);
      const spanH = Math.max(700, this.cityBounds.maxY - this.cityBounds.minY);
      const ringRx = Math.min(2100, spanW * 0.27);
      const ringRy = Math.min(2100, spanH * 0.27);
      const ang = (slotIndex / safeTotal) * Math.PI * 2 + Math.PI * 0.15;
      const tx = this.cityCenter.x + Math.cos(ang) * ringRx;
      const ty = this.cityCenter.y + Math.sin(ang) * ringRy;
      return this.findClosestValidCell(tx, ty);
    }

    const radius = this.settings.mode === 'battle_royale' ? 1900 : 2100;
    const ang = (slotIndex / safeTotal) * Math.PI * 2 + Math.PI * 0.15;
    return {
      x: Math.max(700, Math.min(WORLD_SIZE - 700, WORLD_SIZE / 2 + Math.cos(ang) * radius)),
      y: Math.max(700, Math.min(WORLD_SIZE - 700, WORLD_SIZE / 2 + Math.sin(ang) * radius))
    };
  }

  // Ensures large distances between players AND stays strictly inside the selected country/city shape
  private getSpawnPoint(team: TeamId | undefined, index: number, total: number, isHuman: boolean): Point {
    // Country/City Polygon-Constrained Spawning
    if (this.currentCity && this.validSpawnCells.length > 0) {
      const cells = this.validSpawnCells;

      if (this.isTeamMode() && team) {
        const cx = this.cityCenter.x;
        const cy = this.cityCenter.y;
        const pool: number[] = [];
        for (let i = 0; i < cells.length; i++) {
          const idx = cells[i];
          const px = (idx % GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5;
          const py = Math.floor(idx / GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5;
          if (
            (team === 'blue' && px <= cx && py <= cy) ||
            (team === 'red' && px > cx && py <= cy) ||
            (team === 'yellow' && px <= cx && py > cy) ||
            (team === 'green' && px > cx && py > cy)
          ) {
            pool.push(idx);
          }
        }
        const activePool = pool.length >= 25 ? pool : cells;
        if (isHuman) {
          let sx = 0, sy = 0;
          for (let i = 0; i < activePool.length; i++) {
            const idx = activePool[i];
            sx += (idx % GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5;
            sy += Math.floor(idx / GRID_SIZE) * CELL_SIZE + CELL_SIZE * 0.5;
          }
          return this.findClosestValidCell(sx / activePool.length, sy / activePool.length, activePool);
        }
        const safeTotal = Math.max(1, total);
        const safeIdx = ((index % safeTotal) + safeTotal) % safeTotal;
        const cellSlot = Math.floor(((safeIdx + 0.5) / safeTotal) * activePool.length);
        return this.cellIndexToWorld(activePool[Math.min(activePool.length - 1, cellSlot)], 0.35);
      }

      if (isHuman) {
        return { x: this.cityCenter.x, y: this.cityCenter.y };
      }

      const safeTotal = Math.max(1, total);
      const safeIdx = ((index % safeTotal) + safeTotal) % safeTotal;
      // Golden-ratio permutation across validSpawnCells gives even 2D spread inside arbitrary country shapes
      const perm = (safeIdx * 0.61803398875) % 1;
      const picked = cells[Math.min(cells.length - 1, Math.floor(perm * cells.length))];
      const pt = this.cellIndexToWorld(picked, 0.35);
      if (Math.hypot(pt.x - this.cityCenter.x, pt.y - this.cityCenter.y) < 520) {
        const alt = cells[(Math.floor(perm * cells.length) + Math.floor(cells.length * 0.37)) % cells.length];
        return this.cellIndexToWorld(alt, 0.25);
      }
      return pt;
    }

    const margin = this.hasShrinkingZone() ? 1550 : 500;
    const half = WORLD_SIZE / 2;

    if (this.isTeamMode() && team) {
      let qX = margin;
      let qY = margin;
      let qW = half - margin * 2;
      let qH = half - margin * 2;

      if (team === 'red') {
        qX = half + margin;
        qY = margin;
      } else if (team === 'yellow') {
        qX = margin;
        qY = half + margin;
      } else if (team === 'green') {
        qX = half + margin;
        qY = half + margin;
      }

      if (isHuman) {
        return {
          x: qX + qW * 0.5,
          y: qY + qH * 0.5
        };
      }

      const botsPerTeam = Math.max(1, total);
      const cols = Math.ceil(Math.sqrt(botsPerTeam));
      const rows = Math.max(1, Math.ceil(botsPerTeam / cols));
      const safeIndex = ((index % botsPerTeam) + botsPerTeam) % botsPerTeam;
      const r = Math.floor(safeIndex / cols);
      const c = safeIndex % cols;
      const stepX = qW / Math.max(1, cols);
      const stepY = qH / Math.max(1, rows);

      const jx = (this.matchRng() - 0.5) * stepX * 0.28;
      const jy = (this.matchRng() - 0.5) * stepY * 0.28;

      let x = qX + c * stepX + stepX / 2 + jx;
      let y = qY + r * stepY + stepY / 2 + jy;

      const hx = qX + qW * 0.5;
      const hy = qY + qH * 0.5;
      const distFromHuman = Math.hypot(x - hx, y - hy);
      if (distFromHuman < 280) {
        const pushAng = distFromHuman > 1 ? Math.atan2(y - hy, x - hx) : (safeIndex * 1.7);
        x = hx + Math.cos(pushAng) * 320;
        y = hy + Math.sin(pushAng) * 320;
      }

      return {
        x: Math.max(qX + 120, Math.min(qX + qW - 120, x)),
        y: Math.max(qY + 120, Math.min(qY + qH - 120, y))
      };
    }

    // Battle Royale Mode: Ensure ALL players & bots spawn strictly inside the safe zone
    if (this.settings.mode === 'battle_royale') {
      if (isHuman) {
        return { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
      }
      const maxSpawnRad = (WORLD_SIZE / 2) * 0.75; // Stay well inside safe zone
      const phi = (index / Math.max(1, total)) * Math.PI * 2 * 19.618; // Uniform phyllotaxis
      const radFrac = Math.sqrt((index + 1) / (total + 1));
      const rad = 650 + radFrac * (maxSpawnRad - 650);
      const x = WORLD_SIZE / 2 + Math.cos(phi) * rad;
      const y = WORLD_SIZE / 2 + Math.sin(phi) * rad;
      return {
        x: Math.max(margin, Math.min(WORLD_SIZE - margin, x)),
        y: Math.max(margin, Math.min(WORLD_SIZE - margin, y))
      };
    }

    // FFA Mode
    if (isHuman) {
      return { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
    }

    const cols = Math.ceil(Math.sqrt(total));
    const r = Math.floor(index / cols);
    const c = index % cols;
    const step = (WORLD_SIZE - margin * 2) / Math.max(1, cols);

    let x = margin + c * step + step / 2 + (this.matchRng() - 0.5) * step * 0.6;
    let y = margin + r * step + step / 2 + (this.matchRng() - 0.5) * step * 0.6;

    if (Math.hypot(x - WORLD_SIZE / 2, y - WORLD_SIZE / 2) < 700) {
      x += (x > WORLD_SIZE / 2 ? 650 : -650);
      y += (y > WORLD_SIZE / 2 ? 650 : -650);
    }

    return {
      x: Math.max(margin, Math.min(WORLD_SIZE - margin, x)),
      y: Math.max(margin, Math.min(WORLD_SIZE - margin, y))
    };
  }

  // Helper to run vector draw ops across all intersecting 4x4 territory tiles
  private withTilesInBounds(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    fn: (ctx: CanvasRenderingContext2D) => void
  ) {
    const txMin = Math.max(0, Math.floor(minX / TILE_WORLD_SIZE));
    const txMax = Math.min(TILE_GRID - 1, Math.floor(maxX / TILE_WORLD_SIZE));
    const tyMin = Math.max(0, Math.floor(minY / TILE_WORLD_SIZE));
    const tyMax = Math.min(TILE_GRID - 1, Math.floor(maxY / TILE_WORLD_SIZE));

    for (let ty = tyMin; ty <= tyMax; ty++) {
      for (let tx = txMin; tx <= txMax; tx++) {
        const tile = this.territoryTiles[ty * TILE_GRID + tx];
        if (!tile) continue;
        const ctx = tile.ctx;
        ctx.save();
        ctx.scale(TILE_SCALE, TILE_SCALE);
        ctx.translate(-tile.wx, -tile.wy);
        fn(ctx);
        ctx.restore();
      }
    }
  }

  private expandPlayerBounds(player: Player, gx: number, gy: number) {
    if (player.minGX === undefined || gx < player.minGX) player.minGX = gx;
    if (player.maxGX === undefined || gx > player.maxGX) player.maxGX = gx;
    if (player.minGY === undefined || gy < player.minGY) player.minGY = gy;
    if (player.maxGY === undefined || gy > player.maxGY) player.maxGY = gy;
    if (this.isTeamMode() && player.team) {
      const tb = this.teamBounds[player.team];
      if (gx < tb.minGX) tb.minGX = gx;
      if (gx > tb.maxGX) tb.maxGX = gx;
      if (gy < tb.minGY) tb.minGY = gy;
      if (gy > tb.maxGY) tb.maxGY = gy;
    }
  }

  private getTerritoryPaintColor(player: Player): string {
    if (this.isTeamMode() && player.team) {
      return TEAMS[player.team].color;
    }
    return player.color;
  }

  // Initialize 4 Main Headquarters Bases & Matching-Color Beds for Bed Wars
  private initBedWarsBases() {
    const stageScale = Math.max(0.28, Math.min(1, this.currentCity?.sizeScale ?? 1));
    const baseRadius = Math.round(195 * Math.max(0.55, stageScale));
    const teams: TeamId[] = ['blue', 'red', 'yellow', 'green'];
    for (const t of teams) {
      const basePt = this.getSpawnPoint(t, 0, 1, true);
      const gx = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(basePt.x / CELL_SIZE)));
      const gy = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(basePt.y / CELL_SIZE)));
      const bx = gx * CELL_SIZE + CELL_SIZE * 0.5;
      const by = gy * CELL_SIZE + CELL_SIZE * 0.5;

      this.beds[t] = {
        team: t,
        x: bx,
        y: by,
        gx,
        gy,
        alive: true
      };

      this.paintBedBaseCircle(t, bx, by, baseRadius);
    }
  }

  private getBedBaseGuardSpawn(team: TeamId, guardSlot: number): Point {
    const bed = this.beds[team];
    if (!bed) return this.getSpawnPoint(team, guardSlot, 4, false);
    const stageScale = Math.max(0.28, Math.min(1, this.currentCity?.sizeScale ?? 1));
    const ang = guardSlot === 0 ? 0.45 : -2.2;
    const dist = Math.round(145 * Math.max(0.6, stageScale));
    const tx = Math.max(400, Math.min(WORLD_SIZE - 400, bed.x + Math.cos(ang) * dist));
    const ty = Math.max(400, Math.min(WORLD_SIZE - 400, bed.y + Math.sin(ang) * dist));
    if (this.currentCity && this.validSpawnCells.length > 0) {
      return this.findClosestValidCell(tx, ty);
    }
    return { x: tx, y: ty };
  }

  private refreshActiveBedTeams() {
    if (this.settings.mode !== 'bed_wars') return;
    if (this.settings.botCount >= 4) {
      this.activeBedTeams = new Set(['blue', 'red', 'yellow', 'green']);
      return;
    }
    const active = new Set<TeamId>();
    for (const p of this.players) {
      if (p.team) active.add(p.team);
    }
    if (active.size < 2) {
      (['blue', 'red', 'yellow', 'green'] as TeamId[]).forEach(t => active.add(t));
    }
    this.activeBedTeams = active;
    (['blue', 'red', 'yellow', 'green'] as TeamId[]).forEach((t) => {
      if (!active.has(t) && this.beds[t]) {
        this.beds[t].alive = false;
      }
    });
  }

  private paintBedBaseCircle(team: TeamId, centerX: number, centerY: number, worldRadius: number) {
    const radCells = Math.ceil(worldRadius / CELL_SIZE);
    const rSq = worldRadius * worldRadius;
    const cx = Math.floor(centerX / CELL_SIZE);
    const cy = Math.floor(centerY / CELL_SIZE);
    const ownerCode = this.teamToId(team);
    const paintColor = TEAMS[team].color;
    const color32 = this.hexToABGR(paintColor, 1.0);
    const tb = this.teamBounds[team];

    for (let dy = -radCells; dy <= radCells; dy++) {
      for (let dx = -radCells; dx <= radCells; dx++) {
        const gx = cx + dx;
        const gy = cy + dy;
        if (gx < 0 || gx >= GRID_SIZE || gy < 0 || gy >= GRID_SIZE) continue;
        const cellX = gx * CELL_SIZE + CELL_SIZE * 0.5;
        const cellY = gy * CELL_SIZE + CELL_SIZE * 0.5;
        const ddx = cellX - centerX;
        const ddy = cellY - centerY;
        if (ddx * ddx + ddy * ddy > rSq) continue;
        const idx = gy * GRID_SIZE + gx;
        if (this.cityMask[idx] !== 1) continue;
        const prevOwner = this.grid[idx];
        if (prevOwner !== ownerCode) {
          const prevTeam = this.idToTeam(prevOwner);
          if (prevTeam && this.teamCellCounts[prevTeam] > 0) {
            this.teamCellCounts[prevTeam]--;
          }
          this.teamCellCounts[team]++;
          this.grid[idx] = ownerCode;
          this.territoryPixels[idx] = color32;
        }
        if (gx < tb.minGX) tb.minGX = gx;
        if (gx > tb.maxGX) tb.maxGX = gx;
        if (gy < tb.minGY) tb.minGY = gy;
        if (gy > tb.maxGY) tb.maxGY = gy;
      }
    }

    this.withTilesInBounds(
      centerX - worldRadius - 8,
      centerY - worldRadius - 8,
      centerX + worldRadius + 8,
      centerY + worldRadius + 8,
      (ctx) => {
        ctx.fillStyle = paintColor;
        ctx.beginPath();
        ctx.arc(centerX, centerY, worldRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    );
    this.markTerritoryDirty(cx - radCells, cx + radCells, cy - radCells, cy + radCells);
  }

  private checkBedDestruction(capturer?: Player, fromRemote: boolean = false) {
    if (this.settings.mode !== 'bed_wars') return;
    const teams: TeamId[] = ['blue', 'red', 'yellow', 'green'];
    for (const t of teams) {
      const bed = this.beds[t];
      if (!bed || !bed.alive) continue;
      const myTeamCode = this.teamToId(t);
      const centerIdx = bed.gy * GRID_SIZE + bed.gx;
      const centerOwner = this.grid[centerIdx];

      let enemyTeamId = 0;
      let enemyHits = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const gx = bed.gx + dx;
          const gy = bed.gy + dy;
          if (gx < 0 || gx >= GRID_SIZE || gy < 0 || gy >= GRID_SIZE) continue;
          const nIdx = gy * GRID_SIZE + gx;
          if (this.cityMask[nIdx] !== 1) continue;
          const own = this.grid[nIdx];
          if (own !== 0 && own !== myTeamCode) {
            enemyHits++;
            enemyTeamId = own;
          }
        }
      }

      const centerCaptured = centerOwner !== 0 && centerOwner !== myTeamCode;
      if (centerCaptured || enemyHits >= 2) {
        const attackerTeam = (capturer && capturer.team !== t ? capturer.team : undefined)
          || this.idToTeam(centerCaptured ? centerOwner : enemyTeamId);
        const killerName = capturer && capturer.team !== t
          ? capturer.name
          : attackerTeam
          ? TEAMS[attackerTeam].nameAr
          : 'منافس';
        this.breakBed(t, killerName, attackerTeam, capturer && capturer.team !== t ? capturer : undefined, fromRemote);
      }
    }
  }

  private breakBed(
    team: TeamId,
    killerName: string,
    killerTeam?: TeamId,
    capturer?: Player,
    fromRemote: boolean = false
  ) {
    const bed = this.beds[team];
    if (!bed || !bed.alive) return;

    bed.alive = false;
    bed.brokenByName = killerName;
    bed.brokenByTeam = killerTeam;
    bed.brokenAt = Date.now();

    sound.playShieldBreak();
    this.createDeathParticles(bed.x, bed.y, TEAMS[team].color);
    this.createDeathParticles(bed.x, bed.y, '#FFFFFF');
    this.abilityRings.push({
      x: bed.x,
      y: bed.y,
      radius: 20,
      maxRadius: 240,
      color: TEAMS[team].color,
      alpha: 1,
      lineWidth: 9
    });

    this.addFloatingText(`💔💥 انكسر سرير ${TEAMS[team].nameAr}! لا عودة بعد الآن!`, bed.x, bed.y - 44, '#EF4444');
    if (this.humanPlayer && Math.hypot(this.humanPlayer.x - bed.x, this.humanPlayer.y - bed.y) > 450) {
      const isOwnBed = this.humanPlayer.team === team;
      this.addFloatingText(
        isOwnBed
          ? `⚠️ انكسر سريرك (${TEAMS[team].nameAr})! لا عودة إذا خسرت!`
          : `💥 انكسر سرير ${TEAMS[team].nameAr}!`,
        this.humanPlayer.x,
        this.humanPlayer.y - 54,
        isOwnBed ? '#EF4444' : '#F59E0B'
      );
    }

    const evt: BedBreakEvent = {
      team,
      killerName,
      killerTeam,
      timestamp: Date.now()
    };
    this.latestBedBreakEvent = evt;
    if (this.onBedBroken) {
      this.onBedBroken(evt);
    }

    if (capturer && this.isLocalHuman(capturer)) {
      capturer.score += 500;
      this.awardPlayerCoins(capturer, 75, bed.x, bed.y - 22);
    }

    if (this.settings.isOnline && !fromRemote) {
      onlineClient.sendBedBroken(team, killerName, killerTeam);
    }

    // Cancel any pending respawns for players whose bed just broke ("ما في رجعة")
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.isAlive && p.team === team) {
        p.respawnTime = undefined;
      }
    }

    // If all local humans are dead and none have an alive bed left:
    // Offline/single -> end immediately; Online -> continue spectating if any remote player can continue!
    const anyLocalCanContinue = this.localPlayers.some(lp => lp.isAlive || this.isBedAlive(lp.team));
    if (!anyLocalCanContinue && !this.isGameOver) {
      if (this.settings.isOnline && this.shouldContinueRoundAfterDeath() && this.hasOnlineHumanCanContinue()) {
        this.spectatingTargetId = null;
        this.getSpectateTarget();
        this.addFloatingText('👁️ انكسر سريرك — تتابع الآن بقية الأصدقاء حتى نهاية الجولة!', this.humanPlayer.x, this.humanPlayer.y - 36, '#38BDF8');
      } else {
        this.isGameOver = true;
        if (this.settings.isOnline && !this.hasOnlineHumanCanContinue()) {
          this.broadcastOnlineRoundEnded({
            reason: 'bed_wars',
            winningTeam: this.getLeadingTeam(),
            allHumansOut: true
          });
        }
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            isVictoryRoyale: false,
            isDuelVictory: false,
            isFfaVictory: false,
            isTeamVictory: false,
            isBedWarsVictory: false
          }));
        }
        return;
      }
    }

    this.checkVictoryConditions();
    if (this.onStateUpdate) {
      this.onStateUpdate();
    }
  }

  private respawnLocalHuman(lp: Player) {
    const isBedWars = this.settings.mode === 'bed_wars';
    let spawn: Point;
    if (isBedWars) {
      if (!lp.team) return;
      const bed = this.beds[lp.team];
      spawn = bed && bed.alive
        ? { x: bed.x, y: bed.y }
        : this.getSpawnPoint(lp.team, 0, 1, true);
    } else {
      spawn = this.getSpawnPoint(lp.team, Math.floor(Math.random() * 12), Math.max(4, this.players.length), true);
    }

    lp.x = spawn.x;
    lp.y = spawn.y;
    lp.prevX = spawn.x;
    lp.prevY = spawn.y;
    lp.angle = Math.atan2(this.cityCenter.y - spawn.y, this.cityCenter.x - spawn.x);
    lp.targetAngle = lp.angle;
    lp.isAlive = true;
    lp.trail = [];
    lp.respawnTime = undefined;
    lp.eliminatedByName = undefined;
    lp.isBoosting = false;
    lp.slowedUntil = undefined;
    lp.inStorm = false;
    lp.stormTimer = 0;
    lp.minGX = undefined;
    lp.maxGX = undefined;
    lp.minGY = undefined;
    lp.maxGY = undefined;
    const shieldBonus = getShieldDurationBonusMs(this.getHumanUpgradeLevel(lp, 'shieldDuration'));
    lp.invulnerableUntil = Date.now() + 2400 + shieldBonus;

    const isLocalMulti = this.localPlayers.length > 1;
    const slotIdx = Math.max(0, Math.min(3, lp.id - 1));
    const cfg = this.settings.localPlayers?.[slotIdx];
    const heartBonus = Math.max(
      0,
      !isLocalMulti ? (this.settings.heartLevel ?? cfg?.heartLevel ?? 0) : (cfg?.heartLevel ?? 0)
    );
    const baseHearts = Math.max(1, Math.min(3, Math.round(this.settings.startingHearts || 1)));
    lp.lives = baseHearts + heartBonus + (this.getSkinAbilityKind(lp.skin) === 'hexagon' ? 1 : 0);

    if (!isBedWars) {
      this.initTerritory(lp);
      if (this.settings.isOnline && lp.id === this.humanPlayer.id && onlineClient.isConnected) {
        const startMult = getStartTerritoryMultiplier(this.getHumanUpgradeLevel(lp, 'startTerritory'));
        const initRad = Math.round((this.getSkinAbilityKind(lp.skin) === 'classic' ? 132 : 114) * startMult);
        onlineClient.sendCapture({
          kind: 'init',
          cx: lp.x,
          cy: lp.y,
          r: initRad,
          color: this.getTerritoryPaintColor(lp),
          team: lp.team
        });
      }
    }

    if (this.settings.isOnline && lp.id === this.humanPlayer.id) {
      this.forceOnlinePosFlush = true;
    }

    this.addFloatingText(
      isBedWars ? '🛏️ عدت إلى مقرّك الأساسي!' : '✨ عدت إلى الجولة! استمر بالمنافسة!',
      lp.x,
      lp.y - 38,
      '#34D399'
    );
    if (this.onStateUpdate) {
      this.onStateUpdate();
    }
  }

  // Smooth circular base territory initialization (NO blocky square base!)
  private initTerritory(player: Player) {
    const cx = Math.floor(player.x / CELL_SIZE);
    const cy = Math.floor(player.y / CELL_SIZE);
    const isClassicLarge = this.getSkinAbilityKind(player.skin) === 'classic';
    const startMult = this.isLocalHuman(player)
      ? getStartTerritoryMultiplier(this.getHumanUpgradeLevel(player, 'startTerritory'))
      : 1;
    const rad = Math.min(9, Math.round((isClassicLarge ? 6 : 5) * startMult));
    const circleRad = Math.round((isClassicLarge ? 132 : 114) * startMult);
    const radSqLimit = Math.pow(circleRad / CELL_SIZE, 2);
    const teamIdNum = player.team ? this.teamToId(player.team) : 0;
    const ownerCode = this.isTeamMode() ? teamIdNum : player.id;
    const paintColor = this.getTerritoryPaintColor(player);
    const color32 = this.hexToABGR(paintColor, 1.0);

    let count = 0;
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        if (dx * dx + dy * dy > radSqLimit) continue;
        const gx = cx + dx;
        const gy = cy + dy;
        if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
          const idx = gy * GRID_SIZE + gx;
          if (this.cityMask[idx] !== 1) continue;
          const prevOwner = this.grid[idx];
          if (prevOwner !== ownerCode) {
            if (this.isTeamMode()) {
              const prevTeam = this.idToTeam(prevOwner);
              if (prevTeam && this.teamCellCounts[prevTeam] > 0) {
                this.teamCellCounts[prevTeam]--;
              }
              if (player.team) {
                this.teamCellCounts[player.team]++;
              }
            }
            this.grid[idx] = ownerCode;
            this.territoryPixels[idx] = color32;
            count++;
          }
          this.cellOwners[idx] = player.id;
          this.expandPlayerBounds(player, gx, gy);
        }
      }
    }
    player.territoryCount += count;

    // Paint smooth anti-aliased starting circle onto high-res vector tiles (covers all grid cells seamlessly)
    const centerX = cx * CELL_SIZE + CELL_SIZE / 2;
    const centerY = cy * CELL_SIZE + CELL_SIZE / 2;
    this.withTilesInBounds(
      centerX - circleRad - 6,
      centerY - circleRad - 6,
      centerX + circleRad + 6,
      centerY + circleRad + 6,
      (ctx) => {
        ctx.fillStyle = paintColor;
        ctx.beginPath();
        ctx.arc(centerX, centerY, circleRad, 0, Math.PI * 2);
        ctx.fill();
      }
    );

    this.markTerritoryDirty(cx - rad, cx + rad, cy - rad, cy + rad);
  }

  public teamToId(team: TeamId): number {
    switch (team) {
      case 'blue': return 1;
      case 'red': return 2;
      case 'yellow': return 3;
      case 'green': return 4;
    }
  }

  public idToTeam(id: number): TeamId | undefined {
    switch (id) {
      case 1: return 'blue';
      case 2: return 'red';
      case 3: return 'yellow';
      case 4: return 'green';
      default: return undefined;
    }
  }

  private hexToABGR(hex: string, alpha: number = 1.0): number {
    let c = hex.replace('#', '');
    if (c.length === 3) {
      c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    }
    const r = parseInt(c.substring(0, 2), 16);
    const g = parseInt(c.substring(2, 4), 16);
    const b = parseInt(c.substring(4, 6), 16);
    const a = Math.round(alpha * 255);
    return (a << 24) | (b << 16) | (g << 8) | r;
  }

  private markTerritoryDirty(minGX: number, maxGX: number, minGY: number, maxGY: number) {
    const cMinX = Math.max(0, Math.min(GRID_SIZE - 1, minGX));
    const cMaxX = Math.max(0, Math.min(GRID_SIZE - 1, maxGX));
    const cMinY = Math.max(0, Math.min(GRID_SIZE - 1, minGY));
    const cMaxY = Math.max(0, Math.min(GRID_SIZE - 1, maxGY));
    if (!this.dirtyTerritory) {
      this.dirtyTerritory = true;
      this.dirtyMinGX = cMinX;
      this.dirtyMaxGX = cMaxX;
      this.dirtyMinGY = cMinY;
      this.dirtyMaxGY = cMaxY;
    } else {
      if (cMinX < this.dirtyMinGX) this.dirtyMinGX = cMinX;
      if (cMaxX > this.dirtyMaxGX) this.dirtyMaxGX = cMaxX;
      if (cMinY < this.dirtyMinGY) this.dirtyMinGY = cMinY;
      if (cMaxY > this.dirtyMaxGY) this.dirtyMaxGY = cMaxY;
    }
  }

  public flushTerritoryCanvas(force: boolean = false) {
    if (this.dirtyTerritory && (force || this.tickCounter % 16 === 0)) {
      const dx = force ? 0 : Math.max(0, this.dirtyMinGX);
      const dy = force ? 0 : Math.max(0, this.dirtyMinGY);
      const dw = force ? GRID_SIZE : Math.max(1, Math.min(GRID_SIZE - dx, this.dirtyMaxGX - dx + 1));
      const dh = force ? GRID_SIZE : Math.max(1, Math.min(GRID_SIZE - dy, this.dirtyMaxGY - dy + 1));
      this.territoryCtx.putImageData(this.territoryImageData, 0, 0, dx, dy, dw, dh);
      this.dirtyTerritory = false;
    }
  }

  // High performance update loop (60 FPS locked) supporting 1..4 local players + remote online peers
  public update(inputAngle: number | null, isBoosting: boolean) {
    this.updateLocalPlayers([{ angle: inputAngle, isBoosting }]);
  }

  public updateLocalPlayers(inputs: { angle: number | null; isBoosting: boolean }[]) {
    if (!this.isRunning || this.isPaused || this.isGameOver) return;

    this.tickCounter++;
    const now = Date.now();
    const syncedNow = this.getSyncedNow();
    let anyLocalAliveBefore = false;
    for (let i = 0; i < this.localPlayers.length; i++) {
      if (this.localPlayers[i].isAlive) {
        anyLocalAliveBefore = true;
        break;
      }
    }
    if (anyLocalAliveBefore) {
      this.survivalTime = Math.floor((now - this.gameStartTime) / 1000);
    }

    // 1. Safe Zone Shrinking & Storm Damage Logic (Battle Royale OR Teams with Zone)
    if (this.hasShrinkingZone() && this.safeZone) {
      this.updateBattleRoyaleStorm(syncedNow);
    }

    // 1.5 Survival Mode Escalating Waves & Supply Drops
    if (this.settings.mode === 'survival') {
      this.updateSurvivalMode(syncedNow);
    }

    // 2. Local Human players movement, steering & active ability modifiers
    for (let i = 0; i < this.localPlayers.length; i++) {
      const lp = this.localPlayers[i];
      if (!lp.isAlive) continue;

      const inp = inputs[i] || { angle: null, isBoosting: false };
      if (inp.angle !== null) {
        lp.targetAngle = inp.angle;
      }
      const abilityActive = Boolean(lp.abilityActiveUntil && now < lp.abilityActiveUntil);
      const hSkin = lp.skin;
      const hKind = this.getSkinAbilityKind(hSkin);
      const spdMult = getMoveSpeedMultiplier(this.getHumanUpgradeLevel(lp, 'moveSpeed'));
      const turnMult = getTurnAgilityMultiplier(this.getHumanUpgradeLevel(lp, 'turnAgility'));
      lp.isBoosting = inp.isBoosting || (abilityActive && (hKind === 'triangle' || hKind === 'car'));

      let spd = lp.baseSpeed;
      if (abilityActive && hKind === 'triangle') {
        spd = 14.2 * spdMult;
      } else if (abilityActive && hKind === 'car') {
        spd = 13.8 * spdMult;
      } else if (abilityActive && (hKind === 'circle' || hKind === 'ghost' || hKind === 'rocket')) {
        spd = inp.isBoosting ? 11.4 * spdMult : lp.baseSpeed * 1.25;
      } else if (inp.isBoosting) {
        spd = Math.max(9.8 * spdMult, lp.baseSpeed * 1.48);
      }
      if (lp.slowedUntil && now < lp.slowedUntil) {
        spd *= 0.35;
      }
      lp.speed = spd;
      const baseTurnRate = (hKind === 'visor' || hKind === 'circle' || hKind === 'triangle') ? 0.38 : 0.33;
      const turnRate = Math.min(0.62, baseTurnRate * turnMult);
      this.turnTowards(lp, lp.targetAngle, turnRate);

      if (this.settings.isOnline && lp.id === this.humanPlayer.id) {
        let angDiff = Math.abs(lp.angle - this.lastSentAngle);
        if (angDiff > Math.PI) angDiff = Math.PI * 2 - angDiff;
        if (angDiff > 0.22 || lp.isBoosting !== this.lastSentBoosting) {
          this.forceOnlinePosFlush = true;
        }
      }
    }

    // 3. Active Zone Partitioning around ALL alive local human players (Radius = 1750px, perception = 2500px)
    // In Battle Royale once <= 90 contenders remain (or smaller lobbies), simulate full-zone battles so bots fight everywhere!
    const activeRadiusSq = 1750 * 1750;
    const nearbyRadiusSq = 2500 * 2500;
    const halfRateOffscreenBots = this.players.length > 120;
    const isTeamModeCached = this.isTeamMode();
    const fullZoneArenaCombat =
      this.hasShrinkingZone() &&
      (this.players.length <= 90 || (this.cachedAliveCount > 0 && this.cachedAliveCount <= 90));

    // Collect alive nearby players ONCE per frame (instead of O(N^2) scanning 1001 players inside bot AI!)
    this.nearbyPlayers.length = 0;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.isAlive) continue;
      if (fullZoneArenaCombat || this.isLocalHuman(p) || p.isMasterBot || p.isRemote) {
        this.nearbyPlayers.push(p);
      } else {
        const dSq = this.getNearestLocalHumanDistSq(p.x, p.y);
        if (dSq <= nearbyRadiusSq) {
          this.nearbyPlayers.push(p);
        }
      }
    }

    // 4. Rebuild Spatial Hash ONLY for active trails near any local player (or whole Zone in late BR)
    this.buildActiveTrailSpatialHash(activeRadiusSq, fullZoneArenaCombat);

    // 5. Update Players & Bots (skip autonomous movement for remote peers — updated via WebSocket)
    const border = HEAD_SIZE / 2 + 10;

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.isRemote || (p.isBot && this.isOnlineGuest())) {
        if (p.isAlive) {
          this.stepRemotePlayerSmoothing(p);
        }
        continue;
      }

      if (!p.isAlive) {
        // Battle Royale, Duel & Teams: NO RESPAWN!
        // Bed Wars: Respawn at team main base WHILE team's bed is alive; NO RESPAWN once bed is broken!
        if (this.settings.mode === 'bed_wars') {
          if (p.team && this.beds[p.team]?.alive) {
            if (!p.respawnTime) p.respawnTime = now + 2200;
            if (now >= p.respawnTime) {
              if (this.isLocalHuman(p)) {
                this.respawnLocalHuman(p);
              } else if (p.isBot) {
                this.respawnBot(p);
              }
            }
          } else {
            p.respawnTime = undefined;
          }
        } else if (
          this.settings.mode !== 'battle_royale' &&
          this.settings.mode !== 'duel' &&
          this.settings.mode !== 'teams' &&
          this.settings.mode !== 'survival'
        ) {
          if (p.isBot) {
            if (!p.respawnTime) p.respawnTime = now + 1800;
            if (now >= p.respawnTime) {
              this.respawnBot(p);
            }
          } else if (this.settings.mode === 'ffa' && this.shouldContinueRoundAfterDeath() && this.isLocalHuman(p)) {
            if (!p.respawnTime) p.respawnTime = now + 2400;
            if (now >= p.respawnTime) {
              this.respawnLocalHuman(p);
            }
          }
        }
        continue;
      }

      const distSq = this.isLocalHuman(p) ? 0 : this.getNearestLocalHumanDistSq(p.x, p.y);
      const isActive = fullZoneArenaCombat || this.isLocalHuman(p) || p.isMasterBot || distSq < activeRadiusSq;

      // Throttle distant offscreen bots to alternating ticks at 2x displacement when lobby has >120 bots
      let stepScale = 1;
      if (halfRateOffscreenBots && p.isBot && !isActive) {
        if (((this.tickCounter + p.id) & 1) !== 0) {
          continue;
        }
        stepScale = 2;
      }

      // Smart Bot AI update (20Hz staggered perception, 60Hz smooth steering + active abilities!)
      if (p.isBot) {
        if (isActive) {
          if (p.isMasterBot || (this.tickCounter + p.id) % 3 === 0) {
            this.updateSmartBotAI(p, now);
          }
          if ((p.isMasterBot && this.tickCounter % 12 === 0) || (this.tickCounter + p.id) % 18 === 0) {
            this.tryActivateBotAbility(p, now);
          }
          const botKind = this.getSkinAbilityKind(p.skin);
          const botTurn = p.isMasterBot
            ? 0.28
            : (botKind === 'visor' || botKind === 'circle' || botKind === 'triangle')
            ? 0.30
            : 0.24;
          this.turnTowards(p, p.targetAngle, botTurn);
          const botAbilityActive = Boolean(p.abilityActiveUntil && now < p.abilityActiveUntil);
          if (botAbilityActive && botKind === 'triangle') {
            p.speed = 13.4;
          } else if (botAbilityActive && botKind === 'car') {
            p.speed = 13.0;
          } else if (botAbilityActive && (botKind === 'circle' || botKind === 'ghost' || botKind === 'rocket')) {
            p.speed = p.isBoosting ? 10.6 : p.baseSpeed * 1.25;
          } else {
            p.speed = p.isBoosting ? (p.isMasterBot ? 9.9 : 9.4) : p.baseSpeed;
          }
        } else {
          p.isBoosting = false;
          p.speed = p.baseSpeed;
          if (((this.tickCounter + p.id) % 6) < stepScale) {
            this.updateDistantBotAI(p);
          }
        }
        if (p.slowedUntil && now < p.slowedUntil) {
          p.speed *= 0.30;
        }
      }

      // Move player forward
      p.prevX = p.x;
      p.prevY = p.y;
      const effSpeed = p.speed * stepScale;
      p.vx = Math.cos(p.angle) * effSpeed;
      p.vy = Math.sin(p.angle) * effSpeed;
      p.x += p.vx;
      p.y += p.vy;

      // Arena & Country-Shape Coastline Boundary Collision
      if (p.x < border) {
        p.x = border;
        p.targetAngle = Math.PI - p.angle;
      } else if (p.x > WORLD_SIZE - border) {
        p.x = WORLD_SIZE - border;
        p.targetAngle = Math.PI - p.angle;
      }
      if (p.y < border) {
        p.y = border;
        p.targetAngle = -p.angle;
      } else if (p.y > WORLD_SIZE - border) {
        p.y = WORLD_SIZE - border;
        p.targetAngle = -p.angle;
      }

      if (this.currentCity && !this.isPointInCity(p.x, p.y)) {
        this.handleCityBorderCollision(p);
      }

      // Cell check
      const cellX = Math.floor(p.x / CELL_SIZE);
      const cellY = Math.floor(p.y / CELL_SIZE);
      const isInsideGrid = cellX >= 0 && cellX < GRID_SIZE && cellY >= 0 && cellY < GRID_SIZE;
      const cellIdx = isInsideGrid ? cellY * GRID_SIZE + cellX : -1;

      const myOwnerCode = isTeamModeCached ? this.teamToId(p.team!) : p.id;
      const isOwnerOfCell = isInsideGrid && this.grid[cellIdx] === myOwnerCode;

      if (!isOwnerOfCell) {
        // Outside territory: Record smooth dense trail points every 6px active (14px distant)
        const lastPt = p.trail.length > 0 ? p.trail[p.trail.length - 1] : null;
        if (!lastPt) {
          const anchorX = Math.max(0, Math.min(WORLD_SIZE, p.prevX - Math.cos(p.angle) * 10));
          const anchorY = Math.max(0, Math.min(WORLD_SIZE, p.prevY - Math.sin(p.angle) * 10));
          const agx = Math.floor(anchorX / CELL_SIZE);
          const agy = Math.floor(anchorY / CELL_SIZE);
          if (agx >= 0 && agx < GRID_SIZE && agy >= 0 && agy < GRID_SIZE && this.grid[agy * GRID_SIZE + agx] === myOwnerCode) {
            p.trail.push({ x: anchorX, y: anchorY });
          }
          p.trail.push({ x: p.prevX, y: p.prevY });
          p.trail.push({ x: p.x, y: p.y });
        } else {
          const minStepSq = isActive ? 36 : 196; // 6px active, 14px distant
          const dxP = p.x - lastPt.x;
          const dyP = p.y - lastPt.y;
          const tDistSq = dxP * dxP + dyP * dyP;
          let turnedSharply = false;
          if (isActive && tDistSq >= 9 && p.trail.length >= 2) {
            const prevPt = p.trail[p.trail.length - 2];
            const segAng = Math.atan2(lastPt.y - prevPt.y, lastPt.x - prevPt.x);
            const curAng = Math.atan2(dyP, dxP);
            let aDiff = Math.abs(curAng - segAng);
            if (aDiff > Math.PI) aDiff = Math.PI * 2 - aDiff;
            if (aDiff > 0.28) turnedSharply = true;
          }
          if (tDistSq >= minStepSq || turnedSharply) {
            // Only human players are subject to self-trail collision; Ghost skin is immune to self-trail collision!
            const selfImmune = this.getSkinAbilityKind(p.skin) === 'ghost' || Boolean(p.invulnerableUntil && now < p.invulnerableUntil);
            if (!p.isBot && !selfImmune && isActive && this.checkSelfTrailCollision(p)) {
              this.eliminatePlayer(p, p, 'self');
              continue;
            }
            p.trail.push({ x: p.x, y: p.y });
          }
        }
      } else {
        // Returned to own territory with an active trail!
        if (p.trail.length >= 2) {
          p.trail.push({ x: p.x, y: p.y });
          const endAnchorX = Math.max(0, Math.min(WORLD_SIZE, p.x + Math.cos(p.angle) * 10));
          const endAnchorY = Math.max(0, Math.min(WORLD_SIZE, p.y + Math.sin(p.angle) * 10));
          const egx = Math.floor(endAnchorX / CELL_SIZE);
          const egy = Math.floor(endAnchorY / CELL_SIZE);
          if (egx >= 0 && egx < GRID_SIZE && egy >= 0 && egy < GRID_SIZE && this.grid[egy * GRID_SIZE + egx] === myOwnerCode) {
            p.trail.push({ x: endAnchorX, y: endAnchorY });
          }
          this.closeLoopAndCapture(p, isActive);
        } else {
          p.trail.length = 0;
        }
      }

      // Check if this player cuts any trail (Active proximity only)
      if (isActive) {
        this.checkTrailCut(p, now);
      }
    }

    // 5.5 Stream position to Online Room at 30Hz (plus immediate flush on sharp turns, boost toggles, shield breaks & captures)
    if (this.settings.isOnline && (this.tickCounter % 2 === 0 || this.forceOnlinePosFlush) && onlineClient.isConnected) {
      const h = this.humanPlayer;
      const sampledTrail: Point[] = [];
      if (h.trail.length > 0) {
        const step = Math.max(1, Math.ceil(h.trail.length / 32));
        for (let t = 0; t < h.trail.length; t += step) {
          sampledTrail.push({ x: Math.round(h.trail[t].x), y: Math.round(h.trail[t].y) });
        }
        const rx = Math.round(h.x);
        const ry = Math.round(h.y);
        const last = sampledTrail[sampledTrail.length - 1];
        if (!last || last.x !== rx || last.y !== ry) {
          sampledTrail.push({ x: rx, y: ry });
        }
      }
      const includeMeta = this.tickCounter % 46 === 0;
      onlineClient.sendPosition({
        x: Math.round(h.x),
        y: Math.round(h.y),
        angle: Math.round(h.angle * 1000) / 1000,
        speed: Math.round(h.speed * 10) / 10,
        isBoosting: h.isBoosting,
        invulnerable: Boolean(h.invulnerableUntil && now < h.invulnerableUntil),
        slowed: Boolean(h.slowedUntil && now < h.slowedUntil),
        abilityActive: Boolean(h.abilityActiveUntil && now < h.abilityActiveUntil),
        trail: sampledTrail,
        percentage: h.percentage,
        kills: h.kills,
        lives: h.lives || 1,
        isAlive: h.isAlive,
        ...(includeMeta ? {
          name: h.name,
          color: h.color,
          skin: h.skin,
          team: h.team
        } : {})
      });
      this.lastSentAngle = h.angle;
      this.lastSentBoosting = h.isBoosting;
      this.forceOnlinePosFlush = false;
    }

    // 5.6 Authoritative Host Sync: Stream synchronized bot positions, trails & bot territory captures to all peers
    if (this.settings.isOnline && this.isOnlineAuthority() && onlineClient.isConnected) {
      if (this.botCaptureOutbox.length >= 10 || (this.botCaptureOutbox.length > 0 && this.tickCounter % 5 === 0)) {
        onlineClient.sendBotCaptures(this.botCaptureOutbox);
        this.botCaptureOutbox = [];
      }

      if (this.tickCounter % 4 === 0 && this.remotePlayerEntities.size > 0) {
        const remoteList: Player[] = [];
        this.remotePlayerEntities.forEach((rp) => {
          if (rp.isAlive) remoteList.push(rp);
        });
        const nearSqLimit = 2600 * 2600;
        const syncTuples: CompactBotTuple[] = [];
        const staggerSlot = Math.floor(this.tickCounter / 4) % 3;

        for (let i = 0; i < this.players.length; i++) {
          const b = this.players[i];
          if (!b.isBot) continue;

          if (!b.isAlive) {
            if ((this.tickCounter + b.id) % 12 === 0) {
              syncTuples.push([
                b.id,
                Math.round(b.x),
                Math.round(b.y),
                Math.round(b.angle * 1000),
                0,
                0,
                b.lives || 1,
                Math.round(b.percentage * 100)
              ]);
            }
            continue;
          }

          let nearRemote = b.isMasterBot || remoteList.length === 0;
          if (!nearRemote) {
            for (let r = 0; r < remoteList.length; r++) {
              const rp = remoteList[r];
              const dx = b.x - rp.x;
              const dy = b.y - rp.y;
              if (dx * dx + dy * dy <= nearSqLimit) {
                nearRemote = true;
                break;
              }
            }
          }

          if (!nearRemote && (b.id % 3) !== staggerSlot) {
            continue;
          }

          const flags =
            (b.isAlive ? 1 : 0) |
            (b.isBoosting ? 2 : 0) |
            (b.invulnerableUntil && now < b.invulnerableUntil ? 4 : 0) |
            (b.slowedUntil && now < b.slowedUntil ? 8 : 0) |
            (b.abilityActiveUntil && now < b.abilityActiveUntil ? 16 : 0);

          let flatTrail: number[] | undefined;
          if (nearRemote && b.trail.length > 0) {
            flatTrail = [];
            const tStep = Math.max(1, Math.ceil(b.trail.length / 16));
            for (let t = 0; t < b.trail.length; t += tStep) {
              flatTrail.push(Math.round(b.trail[t].x), Math.round(b.trail[t].y));
            }
            const lastPt = b.trail[b.trail.length - 1];
            const lrx = Math.round(lastPt.x);
            const lry = Math.round(lastPt.y);
            if (flatTrail.length < 2 || flatTrail[flatTrail.length - 2] !== lrx || flatTrail[flatTrail.length - 1] !== lry) {
              flatTrail.push(lrx, lry);
            }
          }

          syncTuples.push(
            flatTrail
              ? [b.id, Math.round(b.x), Math.round(b.y), Math.round(b.angle * 1000), Math.round(b.speed * 10), flags, b.lives || 1, Math.round(b.percentage * 100), flatTrail]
              : [b.id, Math.round(b.x), Math.round(b.y), Math.round(b.angle * 1000), Math.round(b.speed * 10), flags, b.lives || 1, Math.round(b.percentage * 100)]
          );
        }

        if (syncTuples.length > 0) {
          onlineClient.sendBotsSync(syncTuples, this.tickCounter);
        }
      }
    }

    // 6. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const part = this.particles[i];
      part.x += part.vx;
      part.y += part.vy;
      part.vx *= 0.94;
      part.vy *= 0.94;
      part.alpha -= part.decay;
      if (part.alpha <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 7. Update Floating Texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const txt = this.floatingTexts[i];
      txt.y += txt.vy;
      txt.alpha -= 0.025;
      if (txt.alpha <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    // 7.5 Update Ability Projectiles, Visual Rings & In-Arena Pickups
    this.updateProjectiles(now);
    this.updateAbilityRings();
    this.updateCoins();
    this.updateHearts(now);

    // 8. Mode specific win conditions check
    this.checkVictoryConditions();

    // 9. Update Stats periodically (18 ticks = ~3.3Hz to avoid heavy HUD/sort overhead)
    if (this.tickCounter % 18 === 0) {
      this.updateStats();
    }
  }

  // Battle Royale Storm Controller (Zone 1 to Zone 20 with per-zone timers)
  private updateBattleRoyaleStorm(now: number) {
    if (!this.safeZone) return;
    const sz = this.safeZone;
    const maxPhase = sz.maxPhase || MAX_SAFE_ZONE_PHASE;

    // Advance zone phase from 1 up to 20 when current zone's timer expires
    if (sz.phase < maxPhase && now >= sz.nextShrinkTime) {
      sz.radius = sz.targetRadius;
      sz.phase++;
      const stage = SAFE_ZONE_SCHEDULE[Math.min(sz.phase - 1, SAFE_ZONE_SCHEDULE.length - 1)];
      const scaledSec = this.getZoneDurationSec(stage.durationSec);
      const rawTarget = Math.max(stage.minRadius, Math.round(this.safeZoneMaxRadius * stage.radiusFrac));
      const nextTarget = Math.max(stage.minRadius, Math.min(sz.radius - 20, rawTarget));

      sz.startRadius = sz.radius;
      sz.targetRadius = nextTarget;
      sz.durationSec = scaledSec;
      sz.phaseStartTime = now;
      sz.nextShrinkTime = now + scaledSec * 1000;
      sz.shrinkSpeed = Math.max(0.5, (sz.radius - nextTarget) / (scaledSec * 60));

      if (sz.phase === maxPhase) {
        this.addFloatingText(`🔥 زون ${sz.phase}/${maxPhase} النهائي! (${scaledSec}ث)`, this.cityCenter.x, this.cityCenter.y - 200, '#E879F9');
      } else if (sz.phase === 5 || sz.phase === 10 || sz.phase === 15) {
        this.addFloatingText(`🟣 زون ${sz.phase}/${maxPhase} تتقلص! (${scaledSec}ث)`, this.cityCenter.x, this.cityCenter.y - 200, '#C084FC');
      } else {
        this.addFloatingText(`🟣 زون ${sz.phase}/${maxPhase} (${scaledSec}ث)`, this.cityCenter.x, this.cityCenter.y - 200, '#A855F7');
      }
    }

    // Smooth time-synced radius interpolation within the active zone timer
    const startRad = sz.startRadius ?? sz.radius;
    const startMs = sz.phaseStartTime ?? (sz.nextShrinkTime - (sz.durationSec || 10) * 1000);
    const totalMs = Math.max(1, sz.nextShrinkTime - startMs);
    if (sz.radius > sz.targetRadius) {
      const progress = Math.min(1, Math.max(0, (now - startMs) / totalMs));
      const syncedRadius = startRad + (sz.targetRadius - startRad) * progress;
      sz.radius = Math.max(sz.targetRadius, Math.min(sz.radius, syncedRadius));
    }

    // Storm lethality scales smoothly from Zone 1 (7s) down to Zone 20 (3s)
    const humanStormLimit = Math.max(180, 420 - (sz.phase - 1) * 12);

    // Check ALL Local Human Players in Storm
    let anyInStorm = false;
    for (let i = 0; i < this.localPlayers.length; i++) {
      const lp = this.localPlayers[i];
      if (!lp.isAlive) {
        lp.inStorm = false;
        lp.stormTimer = 0;
        continue;
      }
      const distH = Math.hypot(lp.x - sz.x, lp.y - sz.y);
      const out = distH > sz.radius;
      lp.inStorm = out;
      if (out) {
        anyInStorm = true;
        lp.stormTimer = (lp.stormTimer || 0) + 1;
        if (lp.stormTimer % 15 === 0) {
          this.createDeathParticles(lp.x, lp.y, '#9333EA');
        }
        if (lp.stormTimer > humanStormLimit) {
          lp.stormTimer = 0;
          this.eliminatePlayer(lp, lp, 'self');
          this.addFloatingText('☠️ مات في العاصفة!', lp.x, lp.y - 30, '#DC2626');
        }
      } else {
        lp.stormTimer = 0;
      }
    }
    this.isHumanInStorm = anyInStorm;
    this.stormDamageTimer = this.humanPlayer?.stormTimer || 0;

    // Bots in the storm: authoritative Host only (guests follow Host bot state)
    if (this.tickCounter % 30 === 0 && !this.isOnlineGuest()) {
      const safeSq = (sz.radius + 50) * (sz.radius + 50);
      const szX = sz.x;
      const szY = sz.y;
      const botStormLimit = Math.max(8, 20 - Math.floor((sz.phase - 1) / 2));
      for (let i = 0; i < this.players.length; i++) {
        const bot = this.players[i];
        if (!bot.isBot || !bot.isAlive) continue;
        const dx = bot.x - szX;
        const dy = bot.y - szY;
        if (dx * dx + dy * dy > safeSq) {
          bot.stormTimer = (bot.stormTimer || 0) + 1;
          if (bot.stormTimer % 2 === 0 && this.getNearestLocalHumanDistSq(bot.x, bot.y) < 1750 * 1750) {
            this.createDeathParticles(bot.x, bot.y, '#9333EA');
          }
          if (bot.stormTimer > botStormLimit) {
            this.eliminatePlayer(bot, bot, 'self');
          }
        } else {
          bot.stormTimer = 0;
        }
      }
    }
  }

  public getLocalResults(): LocalPlayerResult[] {
    return [...this.localPlayers]
      .sort((a, b) => {
        if (a.isAlive !== b.isAlive) return a.isAlive ? -1 : 1;
        if (b.territoryCount !== a.territoryCount) return b.territoryCount - a.territoryCount;
        return b.kills - a.kills;
      })
      .map((lp, idx) => ({
        id: lp.id,
        name: lp.name,
        color: lp.color,
        skin: lp.skin,
        kills: lp.kills,
        percentage: lp.percentage,
        rank: idx + 1,
        isAlive: lp.isAlive,
        coinsEarned: this.localSessionCoins[lp.id - 1] || 0
      }));
  }

  private buildEndMatchStats(overrides: Partial<GameStats> = {}): GameStats {
    const isLocalMulti = this.localPlayers.length > 1;
    const localResults = isLocalMulti ? this.getLocalResults() : undefined;
    const topLocal = localResults && localResults.length > 0 ? localResults[0] : null;
    const leadHuman = isLocalMulti
      ? (this.localPlayers.find(lp => lp.id === topLocal?.id) || this.humanPlayer)
      : this.humanPlayer;

    return {
      kills: leadHuman.kills,
      maxPercentage: Math.max(this.maxPercentage, ...this.localPlayers.map(lp => lp.percentage)),
      timeAlive: this.survivalTime,
      territoryCaptured: leadHuman.territoryCount,
      rank: this.getPlayerRank(leadHuman),
      totalPlayers: this.players.length,
      coinsEarned: this.sessionCoins,
      winningTeam: this.isTeamMode() ? this.getLeadingTeam() : undefined,
      survivalWave: this.settings.mode === 'survival' ? this.survivalWave : undefined,
      bedStates: this.settings.mode === 'bed_wars'
        ? {
            blue: this.beds.blue.alive,
            red: this.beds.red.alive,
            yellow: this.beds.yellow.alive,
            green: this.beds.green.alive
          }
        : undefined,
      isLocalMultiplayer: isLocalMulti,
      localWinnerName: topLocal?.name,
      localResults,
      isOnlineMatch: Boolean(this.settings.isOnline),
      teamScores: this.getTeamScores(),
      podium: this.getPodium(6),
      isZoneTeams: this.hasShrinkingZone() && this.isTeamMode(),
      ...overrides
    };
  }

  // Survival Mode Wave Escalation (Every 20s bots speed up, bonus drops spawn & survivors earn coins)
  private updateSurvivalMode(now: number) {
    if (this.nextSurvivalWaveAt <= 0 || now < this.nextSurvivalWaveAt) return;

    this.survivalWave++;
    this.nextSurvivalWaveAt = now + 20000;

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.isBot && p.isAlive) {
        p.baseSpeed = Math.min(8.6, p.baseSpeed + 0.16);
      }
    }

    if (!this.settings.isOnline || this.isOnlineAuthority()) {
      for (let k = 0; k < 2; k++) {
        this.spawnHeartPickup(true);
      }
      for (let k = 0; k < 4; k++) {
        this.spawnCoinPickup(true);
      }
    }

    let announced = false;
    for (let i = 0; i < this.localPlayers.length; i++) {
      const lp = this.localPlayers[i];
      if (!lp.isAlive) continue;
      this.awardPlayerCoins(lp, 15, lp.x, lp.y - 36, false);
      if (!announced) {
        announced = true;
        this.addFloatingText(`🌿 موجة البقاء #${this.survivalWave}! استمر بالصمود!`, lp.x, lp.y - 64, '#10B981');
      }
    }
    sound.playUpgrade();
    if (this.onStateUpdate) {
      this.onStateUpdate();
    }
  }

  // Victory Conditions Checker (zero-allocation fast path)
  private checkVictoryConditions() {
    if (this.isGameOver) return;

    const isLocalMulti = this.localPlayers.length > 1;
    let aliveLocalCount = 0;
    let firstAliveLocal: Player | null = null;
    for (let i = 0; i < this.localPlayers.length; i++) {
      const lp = this.localPlayers[i];
      if (lp.isAlive) {
        aliveLocalCount++;
        if (!firstAliveLocal) firstAliveLocal = lp;
      }
    }

    const needGlobalAliveCount =
      this.settings.mode === 'battle_royale' ||
      this.settings.mode === 'survival' ||
      (isLocalMulti && this.settings.mode !== 'bed_wars' && aliveLocalCount === 1);
    const aliveCount = needGlobalAliveCount ? this.getAliveCount() : 0;

    // Local split-screen last survivor wins when playing PvP (no bots) or solo-style Battle Royale
    if (
      isLocalMulti &&
      !this.isTeamMode() &&
      this.settings.mode !== 'bed_wars' &&
      aliveLocalCount === 1 &&
      firstAliveLocal &&
      (this.settings.botCount === 0 || aliveCount === 1)
    ) {
      const winner = firstAliveLocal;
      this.isVictory = true;
      this.isGameOver = true;
      this.awardPlayerCoins(winner, 80, winner.x, winner.y - 40);
      sound.playVictory();
      if (this.onGameOver) {
        this.onGameOver(this.buildEndMatchStats({
          rank: 1,
          localWinnerName: winner.name,
          isVictoryRoyale: this.settings.mode === 'battle_royale',
          isFfaVictory: this.settings.mode === 'ffa',
          isSurvivalVictory: this.settings.mode === 'survival'
        }));
      }
      return;
    }

    // 1. Battle Royale Victory: Last team standing (Zone Teams) OR last solo square standing!
    if (this.settings.mode === 'battle_royale') {
      if (this.isTeamMode()) {
        let aliveTeamsMask = 0;
        let lastSurvivingTeam: TeamId | null = null;
        for (let i = 0; i < this.players.length; i++) {
          const p = this.players[i];
          if (!p.isAlive || !p.team) continue;
          const bit = p.team === 'blue' ? 1 : p.team === 'red' ? 2 : p.team === 'yellow' ? 4 : 8;
          if ((aliveTeamsMask & bit) === 0) {
            aliveTeamsMask |= bit;
            lastSurvivingTeam = p.team;
          }
        }
        const aliveTeamCount =
          (aliveTeamsMask & 1 ? 1 : 0) +
          (aliveTeamsMask & 2 ? 1 : 0) +
          (aliveTeamsMask & 4 ? 1 : 0) +
          (aliveTeamsMask & 8 ? 1 : 0);

        if (aliveTeamCount === 1 && lastSurvivingTeam && this.players.length > 1) {
          const isHumanTeamWinner = this.localPlayers.some(lp => lp.team === lastSurvivingTeam);
          const leadLocal =
            this.localPlayers.find(lp => lp.isAlive && lp.team === lastSurvivingTeam) ||
            this.localPlayers.find(lp => lp.team === lastSurvivingTeam);
          this.isVictory = isHumanTeamWinner;
          this.isGameOver = true;
          if (isHumanTeamWinner) {
            for (const lp of this.localPlayers) {
              if (lp.team === lastSurvivingTeam) {
                this.awardPlayerCoins(lp, 100, lp.x, lp.y - 40);
              }
            }
          }
          sound.playVictory();
          this.broadcastOnlineRoundEnded({
            reason: 'battle_royale_teams',
            winningTeam: lastSurvivingTeam,
            winnerName: leadLocal?.name || TEAMS[lastSurvivingTeam].nameAr,
            isZoneTeams: true
          });
          if (this.onGameOver) {
            this.onGameOver(this.buildEndMatchStats({
              rank: isHumanTeamWinner ? 1 : 2,
              winningTeam: lastSurvivingTeam,
              localWinnerName: leadLocal?.name || TEAMS[lastSurvivingTeam].nameAr,
              isVictoryRoyale: isHumanTeamWinner,
              isTeamVictory: isHumanTeamWinner,
              isZoneTeams: true
            }));
          }
        } else if (this.settings.isOnline && aliveLocalCount === 0 && !this.hasAliveRemoteHuman()) {
          this.isVictory = false;
          this.isGameOver = true;
          this.broadcastOnlineRoundEnded({ reason: 'battle_royale_teams', isZoneTeams: true, allHumansOut: true });
          if (this.onGameOver) {
            this.onGameOver(this.buildEndMatchStats({
              rank: this.getPlayerRank(this.humanPlayer),
              winningTeam: this.getLeadingTeam(),
              isVictoryRoyale: false,
              isTeamVictory: false,
              isZoneTeams: true
            }));
          }
        }
      } else if (aliveCount === 1 && this.players.length > 1) {
        const soleWinner = this.players.find(p => p.isAlive) || null;
        if (soleWinner && (this.isLocalHuman(soleWinner) || this.settings.isOnline)) {
          const isLocalWin = this.isLocalHuman(soleWinner);
          this.isVictory = isLocalWin;
          this.isGameOver = true;
          if (isLocalWin) {
            this.awardPlayerCoins(soleWinner, 80, soleWinner.x, soleWinner.y - 40);
          }
          sound.playVictory();
          this.broadcastOnlineRoundEnded({
            reason: 'battle_royale',
            winnerName: soleWinner.name,
            winnerOnlineId: isLocalWin ? this.myOnlineId : soleWinner.onlineId
          });
          if (this.onGameOver) {
            this.onGameOver(this.buildEndMatchStats({
              rank: isLocalWin ? 1 : this.getPlayerRank(this.humanPlayer),
              localWinnerName: soleWinner.name,
              isVictoryRoyale: isLocalWin
            }));
          }
        }
      } else if (this.settings.isOnline && aliveLocalCount === 0 && !this.hasAliveRemoteHuman()) {
        this.isVictory = false;
        this.isGameOver = true;
        this.broadcastOnlineRoundEnded({ reason: 'battle_royale', allHumansOut: true });
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: this.getPlayerRank(this.humanPlayer),
            isVictoryRoyale: false
          }));
        }
      }
    }

    // 2. 1v1 Duel Mode Victory: Eliminate Master Bot OR conquer 40%
    else if (this.settings.mode === 'duel' && this.masterBot) {
      if (this.humanPlayer.isAlive && !this.masterBot.isAlive) {
        this.isVictory = true;
        this.isGameOver = true;
        this.awardPlayerCoins(this.humanPlayer, 80, this.humanPlayer.x, this.humanPlayer.y - 40);
        sound.playVictory();
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: 1,
            totalPlayers: 2,
            isDuelVictory: true,
            podium: this.getPodium(2)
          }));
        }
      } else if (this.humanPlayer.percentage >= 40) {
        this.isVictory = true;
        this.isGameOver = true;
        this.awardPlayerCoins(this.humanPlayer, 80, this.humanPlayer.x, this.humanPlayer.y - 40);
        sound.playVictory();
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: 1,
            totalPlayers: 2,
            isDuelVictory: true,
            podium: this.getPodium(2)
          }));
        }
      } else if (this.masterBot.percentage >= 40) {
        this.eliminatePlayer(this.humanPlayer, this.masterBot, 'cut');
      }
    }

    // 3. Bed Wars Victory Condition (Destroy enemy beds & eliminate remaining opponents!)
    else if (this.settings.mode === 'bed_wars') {
      const teams: TeamId[] = ['blue', 'red', 'yellow', 'green'];
      let remainingCount = 0;
      let lastRemainingTeam: TeamId | null = null;
      let blueAlive = false;
      let redAlive = false;
      let yellowAlive = false;
      let greenAlive = false;
      for (let i = 0; i < this.players.length; i++) {
        const p = this.players[i];
        if (!p.isAlive || !p.team) continue;
        if (p.team === 'blue') blueAlive = true;
        else if (p.team === 'red') redAlive = true;
        else if (p.team === 'yellow') yellowAlive = true;
        else if (p.team === 'green') greenAlive = true;
      }
      for (let i = 0; i < 4; i++) {
        const t = teams[i];
        if (!this.activeBedTeams.has(t)) continue;
        const hasAlive = t === 'blue' ? blueAlive : t === 'red' ? redAlive : t === 'yellow' ? yellowAlive : greenAlive;
        if (this.beds[t]?.alive || hasAlive) {
          remainingCount++;
          lastRemainingTeam = t;
        }
      }

      const denom = this.playableCells || this.totalCells;
      const leadingTeam = this.getLeadingTeam();
      const leadingPct = (this.teamCellCounts[leadingTeam] / denom) * 100;

      let winnerTeam: TeamId | null = null;
      if (remainingCount === 1) {
        winnerTeam = lastRemainingTeam;
      } else if (leadingPct >= 99.6 || this.teamCellCounts[leadingTeam] >= denom - 12) {
        winnerTeam = leadingTeam;
      }

      if (winnerTeam) {
        const isHumanTeamWinner = this.humanPlayer.team === winnerTeam ||
          this.localPlayers.some(lp => lp.team === winnerTeam);
        this.isVictory = isHumanTeamWinner;
        this.isGameOver = true;
        if (isHumanTeamWinner) {
          for (const lp of this.localPlayers) {
            if (lp.team === winnerTeam) {
              this.awardPlayerCoins(lp, 100, lp.x, lp.y - 40);
            }
          }
        }
        sound.playVictory();
        this.broadcastOnlineRoundEnded({
          reason: 'bed_wars',
          winningTeam: winnerTeam,
          winnerName: TEAMS[winnerTeam].nameAr
        });
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: isHumanTeamWinner ? 1 : 2,
            winningTeam: winnerTeam,
            isTeamVictory: isHumanTeamWinner,
            isBedWarsVictory: isHumanTeamWinner
          }));
        }
      } else if (
        this.settings.isOnline &&
        !this.localPlayers.some(lp => lp.isAlive || this.isBedAlive(lp.team)) &&
        !this.hasOnlineHumanCanContinue()
      ) {
        this.isVictory = false;
        this.isGameOver = true;
        this.broadcastOnlineRoundEnded({ reason: 'bed_wars', winningTeam: leadingTeam, allHumansOut: true });
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: this.getPlayerRank(this.humanPlayer),
            winningTeam: leadingTeam,
            isTeamVictory: false,
            isBedWarsVictory: false
          }));
        }
      }
    }

    // 4. Teams Mode Victory Condition (last team standing if Zone is enabled, OR 100% map conquest)
    else if (this.settings.mode === 'teams') {
      if (this.hasShrinkingZone()) {
        let aliveTeamsMask = 0;
        let lastSurvivingTeam: TeamId | null = null;
        for (let i = 0; i < this.players.length; i++) {
          const p = this.players[i];
          if (!p.isAlive || !p.team) continue;
          const bit = p.team === 'blue' ? 1 : p.team === 'red' ? 2 : p.team === 'yellow' ? 4 : 8;
          if ((aliveTeamsMask & bit) === 0) {
            aliveTeamsMask |= bit;
            lastSurvivingTeam = p.team;
          }
        }
        const aliveTeamCount =
          (aliveTeamsMask & 1 ? 1 : 0) +
          (aliveTeamsMask & 2 ? 1 : 0) +
          (aliveTeamsMask & 4 ? 1 : 0) +
          (aliveTeamsMask & 8 ? 1 : 0);

        if (aliveTeamCount === 1 && lastSurvivingTeam && this.players.length > 1) {
          const isHumanTeamWinner = this.localPlayers.some(lp => lp.team === lastSurvivingTeam);
          const leadLocal =
            this.localPlayers.find(lp => lp.isAlive && lp.team === lastSurvivingTeam) ||
            this.localPlayers.find(lp => lp.team === lastSurvivingTeam);
          this.isVictory = isHumanTeamWinner;
          this.isGameOver = true;
          if (isHumanTeamWinner) {
            for (const lp of this.localPlayers) {
              if (lp.team === lastSurvivingTeam) {
                this.awardPlayerCoins(lp, 100, lp.x, lp.y - 40);
              }
            }
          }
          sound.playVictory();
          this.broadcastOnlineRoundEnded({
            reason: 'teams_zone',
            winningTeam: lastSurvivingTeam,
            winnerName: leadLocal?.name || TEAMS[lastSurvivingTeam].nameAr,
            isZoneTeams: true
          });
          if (this.onGameOver) {
            this.onGameOver(this.buildEndMatchStats({
              rank: isHumanTeamWinner ? 1 : 2,
              winningTeam: lastSurvivingTeam,
              localWinnerName: leadLocal?.name || TEAMS[lastSurvivingTeam].nameAr,
              isTeamVictory: isHumanTeamWinner,
              isZoneTeams: true
            }));
          }
          return;
        }
        if (this.settings.isOnline && aliveLocalCount === 0 && !this.hasAliveRemoteHuman()) {
          this.isVictory = false;
          this.isGameOver = true;
          this.broadcastOnlineRoundEnded({ reason: 'teams_zone', winningTeam: this.getLeadingTeam(), isZoneTeams: true, allHumansOut: true });
          if (this.onGameOver) {
            this.onGameOver(this.buildEndMatchStats({
              rank: this.getPlayerRank(this.humanPlayer),
              winningTeam: this.getLeadingTeam(),
              isTeamVictory: false,
              isZoneTeams: true
            }));
          }
          return;
        }
      }

      const leadingTeam = this.getLeadingTeam();
      const denom = this.playableCells || this.totalCells;
      const leadingCount = this.teamCellCounts[leadingTeam];
      const leadingPct = (leadingCount / denom) * 100;

      // Notify once if all enemy teams are wiped out (when Zone is off) so player knows they can paint freely to 100%
      if (!this.hasShrinkingZone() && !this.notifiedEnemiesCleared && this.humanPlayer.isAlive && this.tickCounter % 30 === 0) {
        let enemiesAlive = 0;
        for (let i = 0; i < this.players.length; i++) {
          const pl = this.players[i];
          if (pl.isAlive && pl.team !== this.humanPlayer.team) {
            enemiesAlive++;
            break;
          }
        }
        if (enemiesAlive === 0) {
          this.notifiedEnemiesCleared = true;
          this.addFloatingText('🏆 سقطت جميع الفرق المنافسة! أكمل التلوين حتى 100%!', this.humanPlayer.x, this.humanPlayer.y - 45, '#10B981');
        }
      }

      // Only finish automatically once a team conquers ~100% of the playable arena OR all online humans are wiped out
      if (leadingPct >= 99.6 || leadingCount >= denom - 12) {
        const isHumanTeamWinner = this.humanPlayer.team === leadingTeam ||
          this.localPlayers.some(lp => lp.team === leadingTeam);
        this.isVictory = isHumanTeamWinner;
        this.isGameOver = true;
        if (isHumanTeamWinner) {
          for (const lp of this.localPlayers) {
            if (lp.team === leadingTeam) {
              this.awardPlayerCoins(lp, 80, lp.x, lp.y - 40);
            }
          }
        }
        sound.playVictory();
        this.broadcastOnlineRoundEnded({
          reason: 'teams',
          winningTeam: leadingTeam,
          winnerName: TEAMS[leadingTeam].nameAr
        });
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: isHumanTeamWinner ? 1 : 2,
            winningTeam: leadingTeam,
            isTeamVictory: isHumanTeamWinner
          }));
        }
      } else if (this.settings.isOnline && aliveLocalCount === 0 && !this.hasAliveRemoteHuman()) {
        this.isVictory = false;
        this.isGameOver = true;
        this.broadcastOnlineRoundEnded({ reason: 'teams', winningTeam: leadingTeam, allHumansOut: true });
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: this.getPlayerRank(this.humanPlayer),
            winningTeam: leadingTeam,
            isTeamVictory: false
          }));
        }
      }
    }

    // 5. Survival Mode Victory Condition (Last survivor standing OR >= 99.6% arena conquest)
    else if (this.settings.mode === 'survival') {
      let winner: Player | null = aliveCount === 1 && this.players.length > 1
        ? (this.players.find(p => p.isAlive) || null)
        : null;
      if (winner && !this.isLocalHuman(winner) && !this.settings.isOnline) {
        winner = null;
      }
      if (!winner) {
        for (let i = 0; i < this.localPlayers.length; i++) {
          const lp = this.localPlayers[i];
          if (lp.isAlive && lp.percentage >= 99.6) {
            winner = lp;
            break;
          }
        }
      }
      if (!winner && this.settings.isOnline) {
        this.remotePlayerEntities.forEach((rp) => {
          if (!winner && rp.isAlive && rp.percentage >= 99.6) {
            winner = rp;
          }
        });
      }
      if (winner) {
        const isLocalWin = this.isLocalHuman(winner);
        this.isVictory = isLocalWin;
        this.isGameOver = true;
        if (isLocalWin) {
          this.awardPlayerCoins(winner, 100, winner.x, winner.y - 40);
        }
        sound.playVictory();
        this.broadcastOnlineRoundEnded({
          reason: 'survival',
          winnerName: winner.name,
          winnerOnlineId: isLocalWin ? this.myOnlineId : winner.onlineId,
          survivalWave: this.survivalWave
        });
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: isLocalWin ? 1 : this.getPlayerRank(this.humanPlayer),
            localWinnerName: winner.name,
            isSurvivalVictory: isLocalWin,
            survivalWave: this.survivalWave
          }));
        }
      } else if (this.settings.isOnline && aliveLocalCount === 0 && !this.hasAliveRemoteHuman()) {
        this.isVictory = false;
        this.isGameOver = true;
        this.broadcastOnlineRoundEnded({ reason: 'survival', survivalWave: this.survivalWave, allHumansOut: true });
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: this.getPlayerRank(this.humanPlayer),
            isSurvivalVictory: false,
            survivalWave: this.survivalWave
          }));
        }
      }
    }

    // 6. FFA Mode Victory Condition ("نتائج طور سادة")
    else if (this.settings.mode === 'ffa') {
      let ffaWinner: Player | null = null;
      for (let i = 0; i < this.localPlayers.length; i++) {
        const lp = this.localPlayers[i];
        if (!lp.isAlive) continue;
        if (lp.percentage >= 18 || lp.kills >= 12 || (this.survivalTime >= 180 && this.getPlayerRank(lp) === 1)) {
          ffaWinner = lp;
          break;
        }
      }
      if (!ffaWinner && this.settings.isOnline) {
        this.remotePlayerEntities.forEach((rp) => {
          if (ffaWinner || !rp.isAlive) return;
          if (rp.percentage >= 18 || rp.kills >= 12 || (this.survivalTime >= 180 && this.getPlayerRank(rp) === 1)) {
            ffaWinner = rp;
          }
        });
      }
      if (ffaWinner) {
        const isLocalWin = this.isLocalHuman(ffaWinner);
        this.isVictory = isLocalWin;
        this.isGameOver = true;
        if (isLocalWin) {
          this.awardPlayerCoins(ffaWinner, 80, ffaWinner.x, ffaWinner.y - 40);
        }
        sound.playVictory();
        this.broadcastOnlineRoundEnded({
          reason: 'ffa',
          winnerName: ffaWinner.name,
          winnerOnlineId: isLocalWin ? this.myOnlineId : ffaWinner.onlineId
        });
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            rank: isLocalWin ? 1 : this.getPlayerRank(this.humanPlayer),
            localWinnerName: ffaWinner.name,
            isFfaVictory: isLocalWin
          }));
        }
      }
    }
  }

  // Manual Match Completion with Full Results ("إنهاء الجولة وعرض النتائج")
  public finishMatch() {
    this.isGameOver = true;
    sound.playVictory();
    if (this.onGameOver) {
      const isWinner = this.isTeamMode()
        ? this.localPlayers.some(lp => lp.team === this.getLeadingTeam())
        : this.localPlayers.some(lp => this.getPlayerRank(lp) === 1);

      this.onGameOver(this.buildEndMatchStats({
        isFfaVictory: this.settings.mode === 'ffa' && isWinner,
        isVictoryRoyale: this.settings.mode === 'battle_royale' && isWinner,
        isTeamVictory: this.isTeamMode() && isWinner,
        isBedWarsVictory: this.settings.mode === 'bed_wars' && isWinner,
        isSurvivalVictory: this.settings.mode === 'survival' && isWinner,
        isZoneTeams: this.hasShrinkingZone() && this.isTeamMode(),
        isManualFinish: true
      }));
    }
  }

  public getTeamScores(): Record<TeamId, { pct: string; count: number }> {
    const total = this.playableCells || this.totalCells;
    return {
      blue: { pct: ((this.teamCellCounts.blue / total) * 100).toFixed(1), count: this.teamCellCounts.blue },
      red: { pct: ((this.teamCellCounts.red / total) * 100).toFixed(1), count: this.teamCellCounts.red },
      yellow: { pct: ((this.teamCellCounts.yellow / total) * 100).toFixed(1), count: this.teamCellCounts.yellow },
      green: { pct: ((this.teamCellCounts.green / total) * 100).toFixed(1), count: this.teamCellCounts.green }
    };
  }

  public getPodium(limit: number = 5): MatchPodiumPlayer[] {
    const sorted = [...this.players].sort((a, b) => b.territoryCount - a.territoryCount);
    return sorted.slice(0, limit).map((p, idx) => ({
      rank: idx + 1,
      name: p.name,
      kills: p.kills,
      percentage: p.percentage,
      color: p.color,
      isHuman: this.isLocalHuman(p)
    }));
  }

  public getAliveCount(): number {
    let count = 0;
    for (let i = 0; i < this.players.length; i++) {
      if (this.players[i].isAlive) count++;
    }
    return count;
  }

  private turnTowards(player: Player, target: number, rate: number) {
    let diff = (target - player.angle) % (Math.PI * 2);
    if (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > Math.PI) diff -= Math.PI * 2;
    player.angle += diff * rate;
  }

  // Fast pooled spatial hash limited to active proximity of all local human players (zero GC)
  private buildActiveTrailSpatialHash(radiusSq: number, includeAllNearby: boolean = false) {
    for (let i = 0; i < this.spatialActiveKeys.length; i++) {
      const bucket = this.spatialBuckets.get(this.spatialActiveKeys[i]);
      if (bucket) bucket.length = 0;
    }
    this.spatialActiveKeys.length = 0;
    this.spatialSegCount = 0;

    const bSize = this.bucketSize;
    const bCols = this.bucketCols;
    const bRows = this.bucketRows;

    const pushSeg = (playerId: number, p1: Point, p2: Point) => {
      const minX = p1.x < p2.x ? p1.x : p2.x;
      const maxX = p1.x > p2.x ? p1.x : p2.x;
      const minY = p1.y < p2.y ? p1.y : p2.y;
      const maxY = p1.y > p2.y ? p1.y : p2.y;
      const minBx = Math.max(0, Math.floor(minX / bSize));
      const maxBx = Math.min(bCols - 1, Math.floor(maxX / bSize));
      const minBy = Math.max(0, Math.floor(minY / bSize));
      const maxBy = Math.min(bRows - 1, Math.floor(maxY / bSize));

      for (let by = minBy; by <= maxBy; by++) {
        for (let bx = minBx; bx <= maxBx; bx++) {
          const key = by * bCols + bx;
          let list = this.spatialBuckets.get(key);
          if (!list) {
            list = [];
            this.spatialBuckets.set(key, list);
          }
          if (list.length === 0) {
            this.spatialActiveKeys.push(key);
          }
          let seg = this.spatialSegPool[this.spatialSegCount];
          if (!seg) {
            seg = { playerId, p1, p2 };
            this.spatialSegPool[this.spatialSegCount] = seg;
          } else {
            seg.playerId = playerId;
            seg.p1 = p1;
            seg.p2 = p2;
          }
          this.spatialSegCount++;
          list.push(seg);
        }
      }
    };

    for (let i = 0; i < this.nearbyPlayers.length; i++) {
      const p = this.nearbyPlayers[i];
      if (!p.isAlive || p.trail.length < 1) continue;

      if (!includeAllNearby && !this.isLocalHuman(p) && !p.isMasterBot && !p.isRemote && this.getNearestLocalHumanDistSq(p.x, p.y) > radiusSq) {
        continue;
      }

      for (let j = 0; j < p.trail.length - 1; j++) {
        pushSeg(p.id, p.trail[j], p.trail[j + 1]);
      }

      // Connect last trail point seamlessly to current head so fast/remote players never leave an uncuttable neck gap
      const last = p.trail[p.trail.length - 1];
      const dx = p.x - last.x;
      const dy = p.y - last.y;
      if (dx * dx + dy * dy >= 16) {
        pushSeg(p.id, last, { x: p.x, y: p.y });
      }
    }
  }

  private checkTrailCut(attacker: Player, now: number = Date.now()) {
    const headX = attacker.x;
    const headY = attacker.y;
    const prevX = attacker.prevX;
    const prevY = attacker.prevY;
    const attackerInvuln = Boolean(attacker.invulnerableUntil && now < attacker.invulnerableUntil);

    const bx = Math.floor(headX / this.bucketSize);
    const by = Math.floor(headY / this.bucketSize);
    const minNeckSq = (HEAD_SIZE * 0.45) * (HEAD_SIZE * 0.45);
    const bounceSq = (HEAD_SIZE * 0.9) * (HEAD_SIZE * 0.9);
    const isTeam = this.isTeamMode();

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const key = (by + dy) * this.bucketCols + (bx + dx);
        const segments = this.spatialBuckets.get(key);
        if (!segments || segments.length === 0) continue;

        for (let k = 0; k < segments.length; k++) {
          const seg = segments[k];
          if (seg.playerId === attacker.id) continue;

          const victim = this.playerById.get(seg.playerId);
          if (!victim || !victim.isAlive) continue;

          // Check if victim is currently invulnerable (e.g. recovering from shield break or spawn)
          if (victim.invulnerableUntil && now < victim.invulnerableUntil) {
            continue;
          }

          // In Teams & Bed Wars Mode: No friendly fire!
          if (isTeam && victim.team === attacker.team) {
            continue;
          }

          const dvx = headX - victim.x;
          const dvy = headY - victim.y;
          const distFromVictimHeadSq = dvx * dvx + dvy * dvy;
          const effectiveHitRadius = victim.isRemote ? HEAD_SIZE * 0.92 : HEAD_SIZE * 0.78;
          const swept = this.linesIntersect(prevX, prevY, headX, headY, seg.p1.x, seg.p1.y, seg.p2.x, seg.p2.y);
          const distSq = swept ? 0 : this.distSqToSegment(headX, headY, seg.p1.x, seg.p1.y, seg.p2.x, seg.p2.y);

          // Cut trail cleanly whenever crossing any segment behind victim's nose (or if attacker is safe inside own base)
          if ((swept || distSq < effectiveHitRadius * effectiveHitRadius) && (distFromVictimHeadSq >= minNeckSq || attacker.trail.length === 0)) {
            this.eliminatePlayer(victim, attacker, 'cut');
            return;
          }

          // Head-to-head bounce ONLY between local entities (never falsely invuln/push remote peers!)
          const isGhostPhased =
            (this.getSkinAbilityKind(attacker.skin) === 'ghost' && attacker.abilityActiveUntil && now < attacker.abilityActiveUntil) ||
            (this.getSkinAbilityKind(victim.skin) === 'ghost' && victim.abilityActiveUntil && now < victim.abilityActiveUntil);
          if (
            !victim.isRemote &&
            !isGhostPhased &&
            !attackerInvuln &&
            distFromVictimHeadSq < bounceSq &&
            attacker.trail.length > 0 &&
            victim.trail.length > 0
          ) {
            const pushAngle = Math.atan2(victim.y - headY, victim.x - headX);
            victim.x += Math.cos(pushAngle) * 32;
            victim.y += Math.sin(pushAngle) * 32;
            attacker.x -= Math.cos(pushAngle) * 32;
            attacker.y -= Math.sin(pushAngle) * 32;
            victim.targetAngle = pushAngle;
            attacker.targetAngle = pushAngle + Math.PI;
            victim.invulnerableUntil = now + 450;
            attacker.invulnerableUntil = now + 450;
            sound.playHit();
            this.addFloatingText('💥 تصادم!', (headX + victim.x) / 2, (headY + victim.y) / 2 - 20, '#F59E0B');
            return;
          }
        }
      }
    }
  }

  private linesIntersect(
    x1: number, y1: number, x2: number, y2: number,
    x3: number, y3: number, x4: number, y4: number
  ): boolean {
    const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
    if (denom === 0) return false;
    const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
    const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;
    return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1;
  }

  private checkSelfTrailCollision(player: Player): boolean {
    if (player.trail.length < 6) return false;
    const hx = player.x;
    const hy = player.y;
    const hitRSq = (HEAD_SIZE * 0.45) * (HEAD_SIZE * 0.45);
    const safeNeckDist = HEAD_SIZE * 1.25;

    let backDist = 0;
    let checkLimit = -1;
    for (let i = player.trail.length - 1; i > 0; i--) {
      const a = player.trail[i];
      const b = player.trail[i - 1];
      backDist += Math.hypot(a.x - b.x, a.y - b.y);
      if (backDist >= safeNeckDist) {
        checkLimit = i - 1;
        break;
      }
    }
    if (checkLimit < 1) return false;

    for (let i = 0; i < checkLimit; i++) {
      const p1 = player.trail[i];
      const p2 = player.trail[i + 1];
      if (this.distSqToSegment(hx, hy, p1.x, p1.y, p2.x, p2.y) < hitRSq) {
        return true;
      }
    }
    return false;
  }

  private distSqToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) {
      const ex = px - x1;
      const ey = py - y1;
      return ex * ex + ey * ey;
    }
    let t = ((px - x1) * dx + (py - y1) * dy) / l2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const rx = px - (x1 + t * dx);
    const ry = py - (y1 + t * dy);
    return rx * rx + ry * ry;
  }

  private distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    return Math.sqrt(this.distSqToSegment(px, py, x1, y1, x2, y2));
  }

  public eliminatePlayer(victim: Player, killer: Player, reason: 'cut' | 'self') {
    // On an online guest, forward cuts against bots to the authoritative Host
    if (this.isOnlineGuest() && victim.isBot && this.isLocalHuman(killer) && reason === 'cut') {
      onlineClient.sendBotHit(victim.id, killer.name, killer.color);
      victim.invulnerableUntil = Date.now() + 550;
      sound.playKill();
      this.addFloatingText(`⚔️ أصبت ${victim.name}!`, victim.x, victim.y - 26, '#F59E0B');
      return;
    }

    // Forward cuts against remote online friends (from local human OR Host-authoritative bots!) via WebSocket
    if (victim.isRemote && victim.onlineId && (this.isLocalHuman(killer) || (killer.isBot && this.isOnlineAuthority())) && reason === 'cut') {
      const fromBot = Boolean(killer.isBot);
      onlineClient.sendPlayerHit(victim.onlineId, killer.name, killer.color, 'cut', fromBot);
      victim.invulnerableUntil = Date.now() + 650;
      if ((victim.lives || 1) <= 1) {
        victim.trail = [];
        this.createDeathParticles(victim.x, victim.y, victim.color);
      }
      if (this.isLocalHuman(killer)) {
        sound.playKill();
        this.addFloatingText(`⚔️ أصبت ${victim.name}!`, victim.x, victim.y - 28, '#F59E0B');
        killer.score += 150;
      }
      return;
    }

    // 1. Extra Lives & Heart Shield System (applies to Duel, Hexagon, Upgraded Hearts & Map Hearts!)
    if (victim.lives && victim.lives > 1) {
      victim.lives--;
      const shieldBonusMs = this.isLocalHuman(victim)
        ? getShieldDurationBonusMs(this.getHumanUpgradeLevel(victim, 'shieldDuration'))
        : 0;
      victim.invulnerableUntil = Date.now() + 2500 + shieldBonusMs;
      victim.trail = [];
      this.createDeathParticles(victim.x, victim.y, victim.color);
      sound.playShieldBreak();

      // Safely return victim inside their own territory so no disconnected floating trail breaks coloring!
      const homePt = this.findNearestTerritoryPoint(victim);
      victim.x = homePt.x;
      victim.y = homePt.y;
      victim.prevX = homePt.x;
      victim.prevY = homePt.y;

      if (this.settings.isOnline && victim.id === this.humanPlayer.id) {
        this.forceOnlinePosFlush = true;
      }

      this.addFloatingText(`💔 -1 قلب لـ ${victim.name}! (باقي ❤️ x${victim.lives})`, victim.x, victim.y - 38, '#F59E0B');
      if (this.isLocalHuman(killer)) {
        killer.score += 150;
        this.addFloatingText(`⚔️ كسرت قلبه!`, killer.x, killer.y - 30, '#F59E0B');
      }

      if (victim.isBot) {
        victim.isBoosting = false;
        victim.aiMode = 'expand';
        victim.aiTimer = 0;
      }

      if (this.onStateUpdate) {
        this.onStateUpdate();
      }
      return;
    }

    victim.isAlive = false;
    victim.trail = [];
    victim.eliminatedByName = killer.id === victim.id ? 'نفسه' : killer.name;

    if (this.getNearestLocalHumanDistSq(victim.x, victim.y) < 1600 * 1600) {
      this.createDeathParticles(victim.x, victim.y, victim.color);
    }

    if (reason === 'cut') {
      killer.kills++;
      killer.score += 300;

      const notif: KillNotification = {
        id: Math.random().toString(),
        killerName: killer.name,
        victimName: victim.name,
        killerColor: killer.color,
        victimColor: victim.color,
        timestamp: Date.now()
      };
      this.killFeed.unshift(notif);
      if (this.killFeed.length > 5) this.killFeed.pop();

      if (this.isLocalHuman(killer)) {
        sound.playKill();
        this.addFloatingText(`⚔️ إقصاء! +1`, victim.x, victim.y, '#F59E0B');
        const bountyUpgrade = getKillBountyBonus(this.getHumanUpgradeLevel(killer, 'killBounty'));
        const ninjaBounty = this.getSkinAbilityKind(killer.skin) === 'ninja' ? 20 : 0;
        const totalBounty = bountyUpgrade + ninjaBounty;
        if (totalBounty > 0) {
          this.awardPlayerCoins(killer, totalBounty, victim.x, victim.y - 32);
        }
        if (this.isPointInCity(victim.x, victim.y) && (!this.settings.isOnline || this.isOnlineAuthority())) {
          const bag: MoneyPickup = {
            id: this.nextCoinId++,
            x: Math.round(victim.x),
            y: Math.round(victim.y),
            value: 25,
            kind: 'bag',
            radius: 19,
            phase: Math.random() * Math.PI * 2
          };
          this.coins.push(bag);
          if (this.settings.isOnline && this.isOnlineAuthority()) {
            onlineClient.sendPickupSpawn('coin', [bag]);
          }
        }
        if (this.onHumanKill) {
          this.onHumanKill(victim.name, victim.color, killer.kills);
        }
      } else if (this.isLocalHuman(victim)) {
        sound.playDeath();
      }
    } else {
      if (this.isLocalHuman(victim)) {
        sound.playDeath();
      }
    }

    if (!this.isTeamMode() && (this.settings.mode === 'ffa' || this.settings.mode === 'battle_royale' || this.settings.mode === 'duel' || this.settings.mode === 'survival')) {
      this.clearPlayerTerritory(victim);
    }

    if (this.settings.isOnline && victim.id === this.humanPlayer.id) {
      this.forceOnlinePosFlush = true;
      const killerOnlineId = killer.onlineId || (killer.id === this.humanPlayer.id ? this.myOnlineId : undefined);
      onlineClient.sendEliminated(killer.name, killer.color, reason, killerOnlineId);
    }

    if (victim.isBot && !victim.isAlive && this.settings.isOnline && this.isOnlineAuthority()) {
      const killerOnlineId = killer.onlineId || (killer.id === this.humanPlayer.id ? this.myOnlineId : undefined);
      onlineClient.sendBotEliminated({
        botId: victim.id,
        killerId: killer.id,
        killerOnlineId,
        killerName: killer.name,
        killerColor: killer.color,
        reason
      });
    }

    // In Online FFA: allow eliminated player to respawn when continue-after-death is enabled
    if (this.settings.mode === 'ffa' && this.shouldContinueRoundAfterDeath() && this.isLocalHuman(victim)) {
      victim.respawnTime = Date.now() + 2400;
      this.addFloatingText('💀 تم إقصاؤك! عودة للساحة خلال ثوانٍ...', victim.x, victim.y - 32, '#38BDF8');
      if (this.onStateUpdate) {
        this.onStateUpdate();
      }
      return;
    }

    // In Bed Wars: if victim's team bed is still alive, schedule respawn at base! Otherwise NO RESPAWN ("ما في رجعة")
    if (this.settings.mode === 'bed_wars' && victim.team && this.beds[victim.team]?.alive) {
      victim.respawnTime = Date.now() + 2200;
      if (this.isLocalHuman(victim)) {
        this.addFloatingText('🛏️ السرير يحميك! عودة لمقرّك...', victim.x, victim.y - 32, '#34D399');
      }
      if (this.onStateUpdate) {
        this.onStateUpdate();
      }
      return;
    }

    if (this.isLocalHuman(victim)) {
      const anyLocalCanContinue = this.settings.mode === 'bed_wars'
        ? this.localPlayers.some(lp => lp.isAlive || this.isBedAlive(lp.team))
        : this.localPlayers.some(lp => lp.isAlive);
      if (!anyLocalCanContinue) {
        // In Online single-life modes: keep spectator camera running if continue-after-death is enabled
        if (this.settings.isOnline && this.shouldContinueRoundAfterDeath() && this.hasOnlineHumanCanContinue()) {
          this.spectatingTargetId = null;
          this.getSpectateTarget();
          this.addFloatingText('👁️ دخلت وضع المشاهدة حتى انتهاء الجولة!', victim.x, victim.y - 32, '#38BDF8');
          if (this.onStateUpdate) {
            this.onStateUpdate();
          }
          return;
        }
        this.isGameOver = true;
        if (this.settings.isOnline && !this.hasOnlineHumanCanContinue()) {
          this.broadcastOnlineRoundEnded({
            reason: this.settings.mode,
            winningTeam: this.isTeamMode() ? this.getLeadingTeam() : undefined,
            isZoneTeams: this.hasShrinkingZone() && this.isTeamMode(),
            survivalWave: this.settings.mode === 'survival' ? this.survivalWave : undefined,
            allHumansOut: true
          });
        }
        if (this.onGameOver) {
          this.onGameOver(this.buildEndMatchStats({
            isVictoryRoyale: false,
            isDuelVictory: false,
            isFfaVictory: false,
            isTeamVictory: false,
            isBedWarsVictory: false,
            isSurvivalVictory: false
          }));
        }
      } else if (this.onStateUpdate) {
        this.onStateUpdate();
      }
    }
  }

  private clearPlayerTerritory(player: Player) {
    const ownerCode = player.id;
    const minGX = Math.max(0, player.minGX ?? 0);
    const maxGX = Math.min(GRID_SIZE - 1, player.maxGX ?? (GRID_SIZE - 1));
    const minGY = Math.max(0, player.minGY ?? 0);
    const maxGY = Math.min(GRID_SIZE - 1, player.maxGY ?? (GRID_SIZE - 1));

    if (minGX <= maxGX && minGY <= maxGY) {
      const grid = this.grid;
      let spanCount = 0;

      const isSafeEmpty = (nx: number, ny: number) => {
        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) return true;
        const v = grid[ny * GRID_SIZE + nx];
        return v === 0 || v === ownerCode;
      };

      // Build merged horizontal erasure spans (zero object allocation, ~15x fewer clearRect calls)
      for (let gy = minGY; gy <= maxGY; gy++) {
        let runActive = false;
        let runX = 0;
        let runY = 0;
        let runW = 0;
        let runH = 0;

        for (let gx = minGX; gx <= maxGX; gx++) {
          const idx = gy * GRID_SIZE + gx;
          if (grid[idx] !== ownerCode) {
            if (runActive) {
              this.spanStartX[spanCount] = runX;
              this.spanEndX[spanCount] = runW;
              this.spanY[spanCount] = runY;
              this.edgeCellY[spanCount] = runH;
              spanCount++;
              runActive = false;
            }
            continue;
          }

          const padL = (gx > 0 && grid[idx - 1] === 0 && isSafeEmpty(gx - 1, gy - 1) && isSafeEmpty(gx - 1, gy + 1)) ? 14 : 0;
          const padR = (gx < GRID_SIZE - 1 && grid[idx + 1] === 0 && isSafeEmpty(gx + 1, gy - 1) && isSafeEmpty(gx + 1, gy + 1)) ? 14 : 0;
          const padT = (gy > 0 && grid[idx - GRID_SIZE] === 0 && isSafeEmpty(gx - 1, gy - 1) && isSafeEmpty(gx + 1, gy - 1)) ? 14 : 0;
          const padB = (gy < GRID_SIZE - 1 && grid[idx + GRID_SIZE] === 0 && isSafeEmpty(gx - 1, gy + 1) && isSafeEmpty(gx + 1, gy + 1)) ? 14 : 0;

          const rx = gx * CELL_SIZE - padL;
          const ry = gy * CELL_SIZE - padT;
          const rw = CELL_SIZE + padL + padR;
          const rh = CELL_SIZE + padT + padB;

          if (runActive && padL === 0 && runY === ry && runH === rh && runX + runW === rx) {
            runW += rw;
          } else {
            if (runActive) {
              this.spanStartX[spanCount] = runX;
              this.spanEndX[spanCount] = runW;
              this.spanY[spanCount] = runY;
              this.edgeCellY[spanCount] = runH;
              spanCount++;
            }
            runActive = true;
            runX = rx;
            runY = ry;
            runW = rw;
            runH = rh;
          }

          // Clear logic & minimap grid in the same pass!
          grid[idx] = 0;
          this.cellOwners[idx] = 0;
          this.territoryPixels[idx] = 0x00000000;
        }

        if (runActive) {
          this.spanStartX[spanCount] = runX;
          this.spanEndX[spanCount] = runW;
          this.spanY[spanCount] = runY;
          this.edgeCellY[spanCount] = runH;
          spanCount++;
        }
      }

      if (spanCount > 0) {
        this.withTilesInBounds(
          minGX * CELL_SIZE - 16,
          minGY * CELL_SIZE - 16,
          (maxGX + 1) * CELL_SIZE + 16,
          (maxGY + 1) * CELL_SIZE + 16,
          (ctx) => {
            for (let i = 0; i < spanCount; i++) {
              ctx.clearRect(this.spanStartX[i], this.spanY[i], this.spanEndX[i], this.edgeCellY[i]);
            }
          }
        );
      }

      this.markTerritoryDirty(minGX, maxGX, minGY, maxGY);
    }

    player.territoryCount = 0;
    player.minGX = undefined;
    player.maxGX = undefined;
    player.minGY = undefined;
    player.maxGY = undefined;
  }

  private respawnBot(bot: Player) {
    if (this.isOnlineGuest()) return;
    let spawn: Point;
    if (this.settings.mode === 'bed_wars' && bot.team && this.beds[bot.team]?.alive) {
      const bed = this.beds[bot.team];
      const offAng = Math.random() * Math.PI * 2;
      const offR = 70 + Math.random() * 75;
      const tx = Math.max(350, Math.min(WORLD_SIZE - 350, bed.x + Math.cos(offAng) * offR));
      const ty = Math.max(350, Math.min(WORLD_SIZE - 350, bed.y + Math.sin(offAng) * offR));
      spawn = this.currentCity && this.validSpawnCells.length > 0 ? this.findClosestValidCell(tx, ty) : { x: tx, y: ty };
    } else if (this.currentCity && this.validSpawnCells.length > 0 && !this.isTeamMode()) {
      let picked = this.validSpawnCells[Math.floor(Math.random() * this.validSpawnCells.length)];
      for (let t = 0; t < 5; t++) {
        const candidate = this.cellIndexToWorld(picked, 0.25);
        if (Math.hypot(candidate.x - this.humanPlayer.x, candidate.y - this.humanPlayer.y) >= 520) {
          break;
        }
        picked = this.validSpawnCells[Math.floor(Math.random() * this.validSpawnCells.length)];
      }
      spawn = this.cellIndexToWorld(picked, 0.25);
    } else {
      const botsPerTeam = Math.max(1, Math.ceil(this.settings.botCount / 4));
      const botSeq = Math.max(0, bot.id - 10);
      spawn = this.isTeamMode()
        ? this.getSpawnPoint(bot.team, Math.floor(botSeq / 4), botsPerTeam, false)
        : this.getSpawnPoint(bot.team, botSeq + 1, this.settings.botCount + 1, false);
    }
    bot.x = spawn.x;
    bot.y = spawn.y;
    bot.prevX = spawn.x;
    bot.prevY = spawn.y;
    bot.angle = this.isRoadMap ? this.getRoadInitialAngle(spawn.x, spawn.y) : Math.random() * Math.PI * 2;
    bot.targetAngle = bot.angle;
    bot.isAlive = true;
    bot.trail = [];
    bot.respawnTime = undefined;
    bot.minGX = undefined;
    bot.maxGX = undefined;
    bot.minGY = undefined;
    bot.maxGY = undefined;
    bot.aiMode = 'expand';
    bot.loopOrigin = { x: spawn.x, y: spawn.y };
    const styles: ('arc' | 'sweep' | 'triangle' | 'hook' | 'aggressive' | 'nibbler' | 'hunter')[] = [
      'arc', 'sweep', 'triangle', 'hook', 'aggressive', 'nibbler', 'hunter'
    ];
    bot.aiColoringStyle = styles[Math.floor(Math.random() * styles.length)];
    bot.aiLoopDirection = Math.random() < 0.5 ? 1 : -1;
    bot.aiMaxTrailLength = bot.aiColoringStyle === 'nibbler'
      ? (9 + Math.floor(Math.random() * 6))
      : bot.aiColoringStyle === 'aggressive' || bot.aiColoringStyle === 'hunter'
      ? (26 + Math.floor(Math.random() * 14))
      : (15 + Math.floor(Math.random() * 12));
    bot.aiSubPhase = 0;
    bot.abilityCooldownUntil = Date.now() + 3000 + Math.random() * 9000;
    bot.abilityActiveUntil = 0;
    bot.slowedUntil = undefined;
    bot.invulnerableUntil = this.settings.mode === 'bed_wars' ? Date.now() + 1800 : 0;
    if (this.getSkinAbilityKind(bot.skin) === 'hexagon') {
      bot.lives = 2;
      bot.maxLives = 2;
    }
    if (this.settings.mode !== 'bed_wars') {
      this.initTerritory(bot);
    }
    if (this.settings.isOnline && this.isOnlineAuthority()) {
      onlineClient.sendBotRespawned({
        id: bot.id,
        name: bot.name,
        x: Math.round(bot.x),
        y: Math.round(bot.y),
        angle: Number(bot.angle.toFixed(3)),
        lives: bot.lives || 1,
        skin: bot.skin,
        color: bot.color,
        lightColor: bot.lightColor,
        darkColor: bot.darkColor,
        trailColor: bot.trailColor,
        team: bot.team
      });
    }
  }

  // Traces a silky-smooth quadratic curve through poly points (+ optional returnPath without array allocation)
  private traceSmoothPoly(ctx: CanvasRenderingContext2D, poly: Point[], extraPoly?: Point[]) {
    const lenA = poly.length;
    const lenB = extraPoly ? extraPoly.length : 0;
    const totalLen = lenA + lenB;
    if (totalLen < 2) return;

    const getPt = (idx: number): Point => (idx < lenA ? poly[idx] : extraPoly![idx - lenA]);
    const p0 = getPt(0);
    ctx.moveTo(p0.x, p0.y);
    if (totalLen === 2) {
      const p1 = getPt(1);
      ctx.lineTo(p1.x, p1.y);
      return;
    }
    for (let i = 1; i < totalLen - 1; i++) {
      const curr = getPt(i);
      const next = getPt(i + 1);
      ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
    }
    const last = getPt(totalLen - 1);
    ctx.lineTo(last.x, last.y);
  }

  // BULLETPROOF ZERO-ALLOCATION FLOOD-FILL + SMOOTH LINE-FOLLOWING TERRITORY CAPTURE
  private closeLoopAndCapture(player: Player, isActive: boolean = true, fromRemote: boolean = false) {
    const poly = player.trail;
    player.trail = [];

    if (poly.length < 2) return;

    this.visitedToken++;
    if (this.visitedToken > 250) {
      this.visitedBuffer.fill(0);
      this.visitedToken = 1;
    }
    const token = this.visitedToken;

    this.trailMarkToken++;
    if (this.trailMarkToken > 0xffffff00) {
      this.trailMarkBuffer.fill(0);
      this.trailMarkToken = 1;
    }
    const tToken = this.trailMarkToken;

    let trailCellCount = 0;
    let minGX = GRID_SIZE - 1;
    let maxGX = 0;
    let minGY = GRID_SIZE - 1;
    let maxGY = 0;

    let minWX = poly[0].x;
    let maxWX = poly[0].x;
    let minWY = poly[0].y;
    let maxWY = poly[0].y;

    for (let i = 0; i < poly.length; i++) {
      const pt = poly[i];
      if (pt.x < minWX) minWX = pt.x;
      if (pt.x > maxWX) maxWX = pt.x;
      if (pt.y < minWY) minWY = pt.y;
      if (pt.y > maxWY) maxWY = pt.y;
    }

    for (let i = 0; i < poly.length - 1; i++) {
      const p1 = poly[i];
      const p2 = poly[i + 1];

      this.rasterizeLine(p1.x, p1.y, p2.x, p2.y, (gx, gy) => {
        const idx = gy * GRID_SIZE + gx;
        if (this.trailMarkBuffer[idx] !== tToken) {
          this.trailMarkBuffer[idx] = tToken;
          trailCellCount++;
        }
        if (gx < minGX) minGX = gx;
        if (gx > maxGX) maxGX = gx;
        if (gy < minGY) minGY = gy;
        if (gy > maxGY) maxGY = gy;
      });
    }

    if (trailCellCount === 0) return;

    const isHumanOrRemote = !player.isBot || fromRemote;
    const ownerBounds = this.isTeamMode() && player.team
      ? this.teamBounds[player.team]
      : player;
    const hasOwnerBounds = ownerBounds.minGX !== undefined && ownerBounds.maxGX !== undefined && ownerBounds.minGX <= ownerBounds.maxGX;

    let bMinX: number;
    let bMaxX: number;
    let bMinY: number;
    let bMaxY: number;

    if (isHumanOrRemote && hasOwnerBounds) {
      const fullMinX = Math.max(0, Math.min(minGX, ownerBounds.minGX!) - 2);
      const fullMaxX = Math.min(GRID_SIZE - 1, Math.max(maxGX, ownerBounds.maxGX!) + 2);
      const fullMinY = Math.max(0, Math.min(minGY, ownerBounds.minGY!) - 2);
      const fullMaxY = Math.min(GRID_SIZE - 1, Math.max(maxGY, ownerBounds.maxGY!) + 2);
      const areaCells = (fullMaxX - fullMinX + 1) * (fullMaxY - fullMinY + 1);
      if (!fromRemote || areaCells <= 120000) {
        bMinX = fullMinX;
        bMaxX = fullMaxX;
        bMinY = fullMinY;
        bMaxY = fullMaxY;
      } else {
        const pad = 65;
        bMinX = Math.max(0, minGX - pad);
        bMaxX = Math.min(GRID_SIZE - 1, maxGX + pad);
        bMinY = Math.max(0, minGY - pad);
        bMaxY = Math.min(GRID_SIZE - 1, maxGY + pad);
      }
    } else if (isActive && hasOwnerBounds) {
      const fullMinX = Math.max(0, Math.min(minGX, ownerBounds.minGX!) - 2);
      const fullMaxX = Math.min(GRID_SIZE - 1, Math.max(maxGX, ownerBounds.maxGX!) + 2);
      const fullMinY = Math.max(0, Math.min(minGY, ownerBounds.minGY!) - 2);
      const fullMaxY = Math.min(GRID_SIZE - 1, Math.max(maxGY, ownerBounds.maxGY!) + 2);
      if ((fullMaxX - fullMinX + 1) * (fullMaxY - fullMinY + 1) <= 65000) {
        bMinX = fullMinX;
        bMaxX = fullMaxX;
        bMinY = fullMinY;
        bMaxY = fullMaxY;
      } else {
        const pad = 45;
        bMinX = Math.max(0, minGX - pad);
        bMaxX = Math.min(GRID_SIZE - 1, maxGX + pad);
        bMinY = Math.max(0, minGY - pad);
        bMaxY = Math.min(GRID_SIZE - 1, maxGY + pad);
      }
    } else {
      const pad = isActive ? 45 : 20;
      bMinX = Math.max(0, minGX - pad);
      bMaxX = Math.min(GRID_SIZE - 1, maxGX + pad);
      bMinY = Math.max(0, minGY - pad);
      bMaxY = Math.min(GRID_SIZE - 1, maxGY + pad);
    }

    const myOwnerCode = this.isTeamMode() ? this.teamToId(player.team!) : player.id;
    const grid = this.grid;
    const visited = this.visitedBuffer;
    const trailMark = this.trailMarkBuffer;
    const qX = this.bfsQueueX;
    const qY = this.bfsQueueY;
    let qLen = 0;

    for (let x = bMinX; x <= bMaxX; x++) {
      const idxTop = bMinY * GRID_SIZE + x;
      if (trailMark[idxTop] !== tToken && grid[idxTop] !== myOwnerCode && visited[idxTop] !== token) {
        visited[idxTop] = token;
        qX[qLen] = x;
        qY[qLen] = bMinY;
        qLen++;
      }
      const idxBottom = bMaxY * GRID_SIZE + x;
      if (trailMark[idxBottom] !== tToken && grid[idxBottom] !== myOwnerCode && visited[idxBottom] !== token) {
        visited[idxBottom] = token;
        qX[qLen] = x;
        qY[qLen] = bMaxY;
        qLen++;
      }
    }

    for (let y = bMinY + 1; y < bMaxY; y++) {
      const idxLeft = y * GRID_SIZE + bMinX;
      if (trailMark[idxLeft] !== tToken && grid[idxLeft] !== myOwnerCode && visited[idxLeft] !== token) {
        visited[idxLeft] = token;
        qX[qLen] = bMinX;
        qY[qLen] = y;
        qLen++;
      }
      const idxRight = y * GRID_SIZE + bMaxX;
      if (trailMark[idxRight] !== tToken && grid[idxRight] !== myOwnerCode && visited[idxRight] !== token) {
        visited[idxRight] = token;
        qX[qLen] = bMaxX;
        qY[qLen] = y;
        qLen++;
      }
    }

    let qHead = 0;
    while (qHead < qLen) {
      const cx = qX[qHead];
      const cy = qY[qHead];
      qHead++;

      if (cx + 1 <= bMaxX) {
        const nIdx = cy * GRID_SIZE + (cx + 1);
        if (visited[nIdx] !== token && trailMark[nIdx] !== tToken && grid[nIdx] !== myOwnerCode) {
          visited[nIdx] = token;
          qX[qLen] = cx + 1;
          qY[qLen] = cy;
          qLen++;
        }
      }
      if (cx - 1 >= bMinX) {
        const nIdx = cy * GRID_SIZE + (cx - 1);
        if (visited[nIdx] !== token && trailMark[nIdx] !== tToken && grid[nIdx] !== myOwnerCode) {
          visited[nIdx] = token;
          qX[qLen] = cx - 1;
          qY[qLen] = cy;
          qLen++;
        }
      }
      if (cy + 1 <= bMaxY) {
        const nIdx = (cy + 1) * GRID_SIZE + cx;
        if (visited[nIdx] !== token && trailMark[nIdx] !== tToken && grid[nIdx] !== myOwnerCode) {
          visited[nIdx] = token;
          qX[qLen] = cx;
          qY[qLen] = cy + 1;
          qLen++;
        }
      }
      if (cy - 1 >= bMinY) {
        const nIdx = (cy - 1) * GRID_SIZE + cx;
        if (visited[nIdx] !== token && trailMark[nIdx] !== tToken && grid[nIdx] !== myOwnerCode) {
          visited[nIdx] = token;
          qX[qLen] = cx;
          qY[qLen] = cy - 1;
          qLen++;
        }
      }
    }

    // Check if closing chord stays inside player's territory before updating grid
    const pStart = poly[0];
    const pEnd = poly[poly.length - 1];
    const chordLen = Math.hypot(pEnd.x - pStart.x, pEnd.y - pStart.y);
    let chordInside = true;
    if (chordLen > 24) {
      const steps = Math.min(400, Math.ceil(chordLen / 10));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const sx = pEnd.x + (pStart.x - pEnd.x) * t;
        const sy = pEnd.y + (pStart.y - pEnd.y) * t;
        const sgx = Math.floor(sx / CELL_SIZE);
        const sgy = Math.floor(sy / CELL_SIZE);
        if (sgx < 0 || sgx >= GRID_SIZE || sgy < 0 || sgy >= GRID_SIZE || grid[sgy * GRID_SIZE + sgx] !== myOwnerCode) {
          chordInside = false;
          break;
        }
      }
    }

    // Only run exact return-path BFS for active/visible captures (saves massive CPU on offscreen bots)
    let returnPath: Point[] | null = null;
    if (!chordInside && isActive) {
      returnPath = this.findReturnPathInTerritory(player, myOwnerCode, pEnd, pStart);
    }

    const paintColor = this.getTerritoryPaintColor(player);
    const color32 = this.hexToABGR(paintColor, 1.0);
    let capturedCount = 0;
    let interiorCount = 0;
    let capMinGX = minGX;
    let capMaxGX = maxGX;
    let capMinGY = minGY;
    let capMaxGY = maxGY;
    const isTeamMode = this.isTeamMode();

    for (let y = bMinY; y <= bMaxY; y++) {
      for (let x = bMinX; x <= bMaxX; x++) {
        const idx = y * GRID_SIZE + x;

        if (visited[idx] !== token || trailMark[idx] === tToken) {
          if (this.cityMask[idx] !== 1) continue;
          if (grid[idx] !== myOwnerCode) {
            const prevOwner = grid[idx];
            if (isTeamMode) {
              const prevTeam = this.idToTeam(prevOwner);
              if (prevTeam && this.teamCellCounts[prevTeam] > 0) {
                this.teamCellCounts[prevTeam]--;
              }
              if (player.team) {
                this.teamCellCounts[player.team]++;
              }
            }

            grid[idx] = myOwnerCode;
            this.cellOwners[idx] = player.id;
            this.territoryPixels[idx] = color32;
            this.expandPlayerBounds(player, x, y);
            capturedCount++;

            if (x < capMinGX) capMinGX = x;
            if (x > capMaxGX) capMaxGX = x;
            if (y < capMinGY) capMinGY = y;
            if (y > capMaxGY) capMaxGY = y;

            if (trailMark[idx] !== tToken) {
              this.captureInteriorX[interiorCount] = x;
              this.captureInteriorY[interiorCount] = y;
              interiorCount++;
            }
          }
        }
      }
    }

    // Paint SMOOTH artistic line-shaped territory onto high-res vector tiles ("على نفس شكل الخط")
    const padWorld = HEAD_SIZE + 10;
    const drawMinX = Math.min(minWX - padWorld, capMinGX * CELL_SIZE - 4);
    const drawMinY = Math.min(minWY - padWorld, capMinGY * CELL_SIZE - 4);
    const drawMaxX = Math.max(maxWX + padWorld, (capMaxGX + 1) * CELL_SIZE + 4);
    const drawMaxY = Math.max(maxWY + padWorld, (capMaxGY + 1) * CELL_SIZE + 4);

    const hasSmoothPolygon = chordInside || Boolean(returnPath && returnPath.length > 0);
    let spanCount = 0;
    let edgeCount = 0;
    let runActive = false;
    let runStartX = 0;
    let runEndX = 0;
    let runY = -1;

    for (let i = 0; i < interiorCount; i++) {
      const gx = this.captureInteriorX[i];
      const gy = this.captureInteriorY[i];
      let all8OwnedAndAwayFromTrail = gx > 0 && gx < GRID_SIZE - 1 && gy > 0 && gy < GRID_SIZE - 1;
      if (all8OwnedAndAwayFromTrail) {
        const rPrev = (gy - 1) * GRID_SIZE + gx;
        const rCurr = gy * GRID_SIZE + gx;
        const rNext = (gy + 1) * GRID_SIZE + gx;
        if (
          grid[rPrev - 1] !== myOwnerCode || trailMark[rPrev - 1] === tToken ||
          grid[rPrev] !== myOwnerCode || trailMark[rPrev] === tToken ||
          grid[rPrev + 1] !== myOwnerCode || trailMark[rPrev + 1] === tToken ||
          grid[rCurr - 1] !== myOwnerCode || trailMark[rCurr - 1] === tToken ||
          grid[rCurr + 1] !== myOwnerCode || trailMark[rCurr + 1] === tToken ||
          grid[rNext - 1] !== myOwnerCode || trailMark[rNext - 1] === tToken ||
          grid[rNext] !== myOwnerCode || trailMark[rNext] === tToken ||
          grid[rNext + 1] !== myOwnerCode || trailMark[rNext + 1] === tToken
        ) {
          all8OwnedAndAwayFromTrail = false;
        }
      }

      if (all8OwnedAndAwayFromTrail) {
        if (runActive && gy === runY && gx === runEndX + 1) {
          runEndX = gx;
        } else {
          if (runActive) {
            this.spanStartX[spanCount] = runStartX;
            this.spanEndX[spanCount] = runEndX;
            this.spanY[spanCount] = runY;
            spanCount++;
          }
          runActive = true;
          runStartX = gx;
          runEndX = gx;
          runY = gy;
        }
      } else if (!hasSmoothPolygon) {
        this.edgeCellX[edgeCount] = gx * CELL_SIZE + CELL_SIZE * 0.5;
        this.edgeCellY[edgeCount] = gy * CELL_SIZE + CELL_SIZE * 0.5;
        edgeCount++;
      }
    }
    if (runActive) {
      this.spanStartX[spanCount] = runStartX;
      this.spanEndX[spanCount] = runEndX;
      this.spanY[spanCount] = runY;
      spanCount++;
    }

    this.withTilesInBounds(drawMinX, drawMinY, drawMaxX, drawMaxY, (ctx) => {
      ctx.fillStyle = paintColor;
      ctx.strokeStyle = paintColor;
      ctx.lineWidth = HEAD_SIZE;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. Fill deep interior spans (>= 20px away from the drawn line) in horizontal scanlines (~15x fewer fillRect calls!)
      for (let i = 0; i < spanCount; i++) {
        const sx = this.spanStartX[i];
        const ex = this.spanEndX[i];
        const sy = this.spanY[i];
        ctx.fillRect(sx * CELL_SIZE - 0.5, sy * CELL_SIZE - 0.5, (ex - sx + 1) * CELL_SIZE + 1, CELL_SIZE + 1);
      }

      // 2. Fill the exact smooth Bezier enclosed shape matching the drawn trail
      if (chordInside) {
        ctx.beginPath();
        this.traceSmoothPoly(ctx, poly);
        ctx.closePath();
        ctx.fill();
      } else if (returnPath && returnPath.length > 0) {
        ctx.beginPath();
        this.traceSmoothPoly(ctx, poly, returnPath);
        ctx.closePath();
        ctx.fill();
      } else {
        if (poly.length >= 3) {
          ctx.beginPath();
          this.traceSmoothPoly(ctx, poly);
          ctx.closePath();
          ctx.fill();
        }
        if (edgeCount > 0) {
          const edgeR = CELL_SIZE * 0.58;
          ctx.beginPath();
          for (let i = 0; i < edgeCount; i++) {
            const cx = this.edgeCellX[i];
            const cy = this.edgeCellY[i];
            ctx.moveTo(cx + edgeR, cy);
            ctx.arc(cx, cy, edgeR, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      }

      // 3. Smooth rounded brushstroke matching the exact line & width drawn by the player
      if (poly.length >= 2) {
        ctx.beginPath();
        this.traceSmoothPoly(ctx, poly);
        ctx.stroke();
      }
    });

    if (capturedCount > 0) {
      player.territoryCount += capturedCount;
      const capKind = this.getSkinAbilityKind(player.skin);
      const startTerrBonus = this.isLocalHuman(player)
        ? 1 + this.getHumanUpgradeLevel(player, 'startTerritory') * 0.08
        : 1;
      player.score += Math.round(capturedCount * (capKind === 'star_shape' ? 20 : 12) * startTerrBonus);
      this.markTerritoryDirty(capMinGX, capMaxGX, capMinGY, capMaxGY);

      if (this.settings.mode === 'bed_wars') {
        this.checkBedDestruction(player, fromRemote);
      }

      if (this.settings.isOnline && !fromRemote && player.id === this.humanPlayer.id) {
        const step = Math.max(1, Math.ceil(poly.length / 96));
        const sampled: Point[] = [];
        for (let t = 0; t < poly.length; t += step) {
          sampled.push({ x: Math.round(poly[t].x), y: Math.round(poly[t].y) });
        }
        const last = poly[poly.length - 1];
        if (sampled[sampled.length - 1]?.x !== Math.round(last.x) || sampled[sampled.length - 1]?.y !== Math.round(last.y)) {
          sampled.push({ x: Math.round(last.x), y: Math.round(last.y) });
        }
        onlineClient.sendCapture({
          kind: 'poly',
          poly: sampled,
          color: paintColor,
          team: player.team
        });
        this.forceOnlinePosFlush = true;
      } else if (this.settings.isOnline && !fromRemote && player.isBot && this.isOnlineAuthority() && !this.isInitializingMatch) {
        const step = Math.max(1, Math.ceil(poly.length / 24));
        const sampled: Point[] = [];
        for (let t = 0; t < poly.length; t += step) {
          sampled.push({ x: Math.round(poly[t].x), y: Math.round(poly[t].y) });
        }
        const last = poly[poly.length - 1];
        if (sampled[sampled.length - 1]?.x !== Math.round(last.x) || sampled[sampled.length - 1]?.y !== Math.round(last.y)) {
          sampled.push({ x: Math.round(last.x), y: Math.round(last.y) });
        }
        this.botCaptureOutbox.push({
          botId: player.id,
          kind: 'poly',
          poly: sampled,
          color: paintColor,
          team: player.team
        });
      }

      if (capKind === 'rocket' && (this.isLocalHuman(player) || this.getNearestLocalHumanDistSq(player.x, player.y) < 1750 * 1750)) {
        player.abilityActiveUntil = Math.max(player.abilityActiveUntil || 0, Date.now() + 700);
      }

      if (this.isLocalHuman(player)) {
        sound.playCapture(capturedCount);
        const pctGained = ((capturedCount / (this.playableCells || this.totalCells)) * 100).toFixed(1);
        this.addFloatingText(`+${pctGained}%`, player.x, player.y - 25, player.lightColor);
        this.createCaptureParticles(poly, player.lightColor);

        // Collect any money pickups enclosed inside the newly captured territory!
        const cMinX = bMinX * CELL_SIZE;
        const cMaxX = (bMaxX + 1) * CELL_SIZE;
        const cMinY = bMinY * CELL_SIZE;
        const cMaxY = (bMaxY + 1) * CELL_SIZE;
        for (let i = this.coins.length - 1; i >= 0; i--) {
          const c = this.coins[i];
          if (c.x < cMinX || c.x > cMaxX || c.y < cMinY || c.y > cMaxY) continue;
          const cgx = Math.floor(c.x / CELL_SIZE);
          const cgy = Math.floor(c.y / CELL_SIZE);
          if (cgx >= 0 && cgx < GRID_SIZE && cgy >= 0 && cgy < GRID_SIZE && grid[cgy * GRID_SIZE + cgx] === myOwnerCode) {
            this.coins.splice(i, 1);
            if (this.settings.isOnline) {
              onlineClient.sendPickupCollect('coin', c.id);
            }
            this.awardPlayerCoins(player, c.value, c.x, c.y - 16);
          }
        }
      }
    }
  }

  // Zero-allocation BFS shortest path inside player's (or team's) existing territory from pEnd back to pStart
  private findReturnPathInTerritory(player: Player, ownerCode: number, fromPt: Point, toPt: Point): Point[] | null {
    const grid = this.grid;
    const findOwnedCell = (pt: Point): number => {
      const cx = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(pt.x / CELL_SIZE)));
      const cy = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(pt.y / CELL_SIZE)));
      if (grid[cy * GRID_SIZE + cx] === ownerCode) return cy * GRID_SIZE + cx;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const gx = cx + dx;
          const gy = cy + dy;
          if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
            const idx = gy * GRID_SIZE + gx;
            if (grid[idx] === ownerCode) return idx;
          }
        }
      }
      return -1;
    };

    const startIdx = findOwnedCell(fromPt);
    const goalIdx = findOwnedCell(toPt);
    if (startIdx === -1 || goalIdx === -1) return null;
    if (startIdx === goalIdx) return [];

    const sx = startIdx % GRID_SIZE;
    const sy = Math.floor(startIdx / GRID_SIZE);
    const gx0 = goalIdx % GRID_SIZE;
    const gy0 = Math.floor(goalIdx / GRID_SIZE);

    const ownerBounds = this.isTeamMode() && player.team
      ? this.teamBounds[player.team]
      : player;
    const minGX = Math.max(0, Math.min(sx, gx0, ownerBounds.minGX ?? sx) - 4);
    const maxGX = Math.min(GRID_SIZE - 1, Math.max(sx, gx0, ownerBounds.maxGX ?? sx) + 4);
    const minGY = Math.max(0, Math.min(sy, gy0, ownerBounds.minGY ?? sy) - 4);
    const maxGY = Math.min(GRID_SIZE - 1, Math.max(sy, gy0, ownerBounds.maxGY ?? sy) + 4);

    this.returnToken++;
    if (this.returnToken > 0xffffff00) {
      this.returnVisited.fill(0);
      this.returnToken = 1;
    }
    const rToken = this.returnToken;
    const rVisited = this.returnVisited;
    const rParent = this.returnParent;
    const rQueue = this.returnQueue;

    rVisited[startIdx] = rToken;
    rParent[startIdx] = -1;
    rQueue[0] = startIdx;
    let qLen = 1;
    let head = 0;
    let found = false;
    const maxVisits = !player.isBot ? this.totalCells - 16 : 60000;

    while (head < qLen && qLen < maxVisits) {
      const curr = rQueue[head++];
      if (curr === goalIdx) {
        found = true;
        break;
      }
      const cx = curr % GRID_SIZE;
      const cy = Math.floor(curr / GRID_SIZE);

      if (cx + 1 <= maxGX) {
        const nIdx = curr + 1;
        if (grid[nIdx] === ownerCode && rVisited[nIdx] !== rToken) {
          rVisited[nIdx] = rToken;
          rParent[nIdx] = curr;
          rQueue[qLen++] = nIdx;
        }
      }
      if (cx - 1 >= minGX) {
        const nIdx = curr - 1;
        if (grid[nIdx] === ownerCode && rVisited[nIdx] !== rToken) {
          rVisited[nIdx] = rToken;
          rParent[nIdx] = curr;
          rQueue[qLen++] = nIdx;
        }
      }
      if (cy + 1 <= maxGY) {
        const nIdx = curr + GRID_SIZE;
        if (grid[nIdx] === ownerCode && rVisited[nIdx] !== rToken) {
          rVisited[nIdx] = rToken;
          rParent[nIdx] = curr;
          rQueue[qLen++] = nIdx;
        }
      }
      if (cy - 1 >= minGY) {
        const nIdx = curr - GRID_SIZE;
        if (grid[nIdx] === ownerCode && rVisited[nIdx] !== rToken) {
          rVisited[nIdx] = rToken;
          rParent[nIdx] = curr;
          rQueue[qLen++] = nIdx;
        }
      }
    }

    if (!found) return null;

    const rev: Point[] = [];
    let cur = goalIdx;
    while (cur !== -1) {
      const gx = cur % GRID_SIZE;
      const gy = Math.floor(cur / GRID_SIZE);
      rev.push({
        x: gx * CELL_SIZE + CELL_SIZE * 0.5,
        y: gy * CELL_SIZE + CELL_SIZE * 0.5
      });
      cur = rParent[cur];
    }
    rev.reverse();
    return rev;
  }

  // Bresenham's line algorithm
  private rasterizeLine(x0: number, y0: number, x1: number, y1: number, onCell: (gx: number, gy: number) => void) {
    const g0x = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(x0 / CELL_SIZE)));
    const g0y = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(y0 / CELL_SIZE)));
    const g1x = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(x1 / CELL_SIZE)));
    const g1y = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(y1 / CELL_SIZE)));

    const dx = Math.abs(g1x - g0x);
    const dy = Math.abs(g1y - g0y);
    const sx = g0x < g1x ? 1 : -1;
    const sy = g0y < g1y ? 1 : -1;
    let err = dx - dy;

    let cx = g0x;
    let cy = g0y;

    while (true) {
      onCell(cx, cy);
      if (cx === g1x && cy === g1y) break;
      const e2 = 2 * err;
      const stepX = e2 > -dy;
      const stepY = e2 < dx;
      if (stepX && stepY) {
        // Keep trail 4-connected so diagonal corner gaps never leak during BFS
        onCell(cx + sx, cy);
      }
      if (stepX) {
        err -= dy;
        cx += sx;
      }
      if (stepY) {
        err += dx;
        cy += sy;
      }
    }
  }

  // HIGH-IQ FAST HUNTER BOT AI ENGINE
  // ("خلي الروبوت تلوين أسرع يهجم يلون عشان يوصل عندك عشان يهجم عليك")
  private updateSmartBotAI(bot: Player, now: number = Date.now()) {
    bot.aiTimer = (bot.aiTimer || 0) + 1;

    const cellX = Math.floor(bot.x / CELL_SIZE);
    const cellY = Math.floor(bot.y / CELL_SIZE);
    const isInsideGrid = cellX >= 0 && cellX < GRID_SIZE && cellY >= 0 && cellY < GRID_SIZE;
    const myCode = this.isTeamMode() ? this.teamToId(bot.team!) : bot.id;
    const inTerritory = isInsideGrid && this.grid[cellY * GRID_SIZE + cellX] === myCode;

    const isBR = this.hasShrinkingZone() && Boolean(this.safeZone);
    const sz = this.safeZone;

    // 1. BATTLE ROYALE STORM EVASION & SAFE-ZONE BOUNDARY GUARD ("يبعدون عن الزون")
    if (isBR && sz) {
      const distToZone = Math.hypot(bot.x - sz.x, bot.y - sz.y);
      const angToZone = Math.atan2(sz.y - bot.y, sz.x - bot.x);
      const zoneSafetyMargin = Math.min(240, Math.max(38, sz.radius * 0.2));
      const safeInnerLimit = Math.max(36, sz.radius - zoneSafetyMargin);

      if (distToZone > safeInnerLimit) {
        if (bot.trail.length > 0 && bot.trail.length <= 14 && distToZone <= sz.radius * 0.96) {
          const homePt = this.findNearestTerritoryPoint(bot);
          const homeZoneDist = Math.hypot(homePt.x - sz.x, homePt.y - sz.y);
          const distHome = Math.hypot(homePt.x - bot.x, homePt.y - bot.y);
          if (distHome < 210 && homeZoneDist <= sz.radius * 0.93) {
            bot.targetAngle = this.getSteerTowardTarget(bot, homePt);
            bot.isBoosting = true;
            bot.aiMode = 'return';
            return;
          }
        }
        const spreadWobble = Math.sin(bot.id * 1.37 + this.tickCounter * 0.04) * 0.24;
        bot.targetAngle = angToZone + spreadWobble;
        bot.isBoosting = true;
        bot.aiMode = 'return';
        return;
      }

      // Proactive lookahead: bend smoothly away from the approaching storm border while keeping loops intact
      if (!inTerritory) {
        const aheadDist = Math.hypot(
          bot.x + Math.cos(bot.angle) * 185 - sz.x,
          bot.y + Math.sin(bot.angle) * 185 - sz.y
        );
        if (aheadDist > safeInnerLimit) {
          const loopDir = bot.aiLoopDirection || 1;
          bot.targetAngle = angToZone + loopDir * 0.42;
          bot.isBoosting = true;
          return;
        }
      }
    }

    // 2. WORLD MARGIN & COUNTRY COASTLINE AVOIDANCE
    const margin = 500;
    if (bot.x < margin || bot.x > WORLD_SIZE - margin || bot.y < margin || bot.y > WORLD_SIZE - margin) {
      bot.targetAngle = Math.atan2(this.cityCenter.y - bot.y, this.cityCenter.x - bot.x);
      bot.isBoosting = true;
      return;
    }

    if (this.currentCity) {
      const probeDist = this.isRoadMap ? 120 : 145;
      const probeX = bot.x + Math.cos(bot.angle) * probeDist;
      const probeY = bot.y + Math.sin(bot.angle) * probeDist;
      if (!this.isPointInCity(probeX, probeY)) {
        bot.targetAngle = this.findInwardCityAngle(bot.x, bot.y, bot.angle);
        bot.isBoosting = false;
        return;
      }
    }

    const resolveZoneSafeHome = (): Point => {
      const homePt = this.findNearestTerritoryPoint(bot);
      if (isBR && sz) {
        const homeZoneDist = Math.hypot(homePt.x - sz.x, homePt.y - sz.y);
        if (homeZoneDist > sz.radius * 0.95) {
          return { x: sz.x, y: sz.y };
        }
      }
      return homePt;
    };

    // 3. OPPORTUNISTIC ATTACK TIMING ("يحارب")
    // In Zone mode bots react faster and contest exposed enemy trails within the safe zone
    const targetCut = this.findVulnerableEnemyTrail(bot, now);
    if (
      targetCut &&
      (inTerritory ||
        bot.trail.length <= (isBR ? 15 : 12) ||
        bot.isMasterBot ||
        bot.aiColoringStyle === 'hunter' ||
        (isBR && bot.aiColoringStyle === 'aggressive'))
    ) {
      bot.targetAngle = this.getSteerTowardTarget(bot, targetCut);
      bot.aiMode = 'attack';
      bot.isBoosting = true;
      // Abort risky chase & evade if our own trail is long AND under immediate danger
      if (!inTerritory && bot.trail.length >= (isBR ? 7 : 8) && this.detectEnemyThreat(bot)) {
        const safePt = resolveZoneSafeHome();
        bot.targetAngle = this.getSteerTowardTarget(bot, safePt);
        bot.aiMode = 'return';
        bot.isBoosting = true;
      }
      return;
    }

    // 4. DEFENSIVE SELF-PRESERVATION ("يبعدون عن الخطر")
    if (!inTerritory && bot.trail.length >= (isBR ? 2 : 3)) {
      const threat = this.detectEnemyThreat(bot);
      if (threat) {
        const safePt = resolveZoneSafeHome();
        bot.targetAngle = this.getSteerTowardTarget(bot, safePt);
        bot.aiMode = 'return';
        bot.isBoosting = true;
        return;
      }
    }

    // 5. FAST EXPANSION, ZONE COLORING & BRIDGING TOWARD ENEMIES ("ويلونون ويحاربون")
    if (inTerritory) {
      bot.aiMode = 'expand';
      bot.aiSubPhase = 0;

      // Boost inside territory to reach border & hunt enemies rapidly!
      const nearestEnemy = this.findNearestTargetEnemy(bot, isBR ? 2800 : 2400);
      bot.isBoosting = Boolean(
        nearestEnemy &&
        (bot.isMasterBot || bot.aiColoringStyle === 'hunter' || bot.aiColoringStyle === 'aggressive' || isBR)
      );

      if (bot.aiTimer > 2 || !bot.aiMaxTrailLength) {
        bot.aiTimer = 0;
        bot.aiLoopDirection = Math.random() < 0.5 ? 1 : -1;

        if (Math.random() < (isBR ? 0.24 : 0.18) && !bot.isMasterBot) {
          const styles: ('arc' | 'sweep' | 'triangle' | 'hook' | 'aggressive' | 'nibbler' | 'hunter')[] = isBR
            ? ['hunter', 'aggressive', 'sweep', 'arc', 'triangle', 'hook', 'hunter']
            : ['arc', 'sweep', 'triangle', 'hook', 'aggressive', 'nibbler', 'hunter'];
          bot.aiColoringStyle = styles[Math.floor(Math.random() * styles.length)];
        }

        const style = bot.aiColoringStyle || 'arc';
        let rawMaxLen = 18;
        if (style === 'nibbler') {
          rawMaxLen = 9 + Math.floor(Math.random() * 6);
        } else if (style === 'aggressive' || style === 'hunter') {
          rawMaxLen = 24 + Math.floor(Math.random() * 14);
        } else if (style === 'sweep') {
          rawMaxLen = 18 + Math.floor(Math.random() * 10);
        } else if (style === 'triangle') {
          rawMaxLen = 16 + Math.floor(Math.random() * 9);
        } else if (style === 'hook') {
          rawMaxLen = 20 + Math.floor(Math.random() * 9);
        } else {
          rawMaxLen = 15 + Math.floor(Math.random() * 11);
        }

        if (isBR && sz) {
          const zoneLoopCap = Math.max(9, Math.min(28, Math.round(sz.radius / 38)));
          rawMaxLen = Math.min(rawMaxLen, zoneLoopCap);
        }
        bot.aiMaxTrailLength = rawMaxLen;

        bot.loopOrigin = { x: bot.x, y: bot.y };
        bot.targetAngle = this.findExpansionAngle(bot, nearestEnemy);
      }
    } else {
      // Outside territory: Smooth continuous curved coloring (NEVER blocky square turns) & FAST painting!
      const trailLen = bot.trail.length;
      const maxLen = bot.aiMaxTrailLength || 18;
      const style = bot.aiColoringStyle || 'arc';
      const loopDir = bot.aiLoopDirection || 1;

      // Boost frequently during safe outward expansion or return so coloring feels fast & snappy
      const fastReturnBoost = trailLen >= maxLen * 0.72;
      const fastDashBoost =
        (style === 'aggressive' || style === 'hunter' || style === 'sweep' || bot.isMasterBot || (isBR && (bot.id % 2 === 0))) &&
        trailLen < maxLen * 0.64;
      bot.isBoosting = fastDashBoost || fastReturnBoost;

      if (this.isRoadMap) {
        // Road-Network Navigation: cruise smoothly down streets, weave inside lanes, turn cleanly at intersections
        if (trailLen >= maxLen * 0.72) {
          bot.aiMode = 'return';
          const homePt = resolveZoneSafeHome();
          bot.targetAngle = this.getSteerTowardTarget(bot, homePt);
        } else {
          const rx = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(bot.x / ROAD_PERIOD) * ROAD_PERIOD));
          const ry = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(bot.y / ROAD_PERIOD) * ROAD_PERIOD));
          const atIntersection = Math.abs(bot.x - rx) < 90 && Math.abs(bot.y - ry) < 90;

          if (atIntersection && trailLen >= Math.max(4, Math.floor(maxLen * 0.35))) {
            // Turn cleanly onto the intersecting street to form a street-block loop
            bot.targetAngle = this.getRoadNavigationAngle(bot.x, bot.y, bot.angle, undefined, loopDir);
          } else {
            // Stay centered along current street with gentle lane weaving (never ramming block corners!)
            const streetAng = this.getRoadNavigationAngle(bot.x, bot.y, bot.angle);
            const weave = Math.sin((bot.aiTimer || 0) * 0.16 + bot.id) * 0.18;
            bot.targetAngle = streetAng + weave;
          }
        }
      } else if (style === 'hunter') {
        // STYLE: HUNTER (Bridges aggressively toward nearest enemy, curves cleanly back!)
        const targetEnemy = this.findNearestTargetEnemy(bot, isBR ? 2800 : 2400);
        if (trailLen < maxLen * 0.48) {
          if (targetEnemy) {
            const angToEnemy = Math.atan2(targetEnemy.y - bot.y, targetEnemy.x - bot.x);
            bot.targetAngle = angToEnemy + 0.25 * loopDir;
          }
        } else if (trailLen < maxLen * 0.72) {
          bot.targetAngle = bot.angle + 0.34 * loopDir;
        } else {
          bot.aiMode = 'return';
          const homePt = resolveZoneSafeHome();
          bot.targetAngle = this.getSteerTowardTarget(bot, homePt);
        }
      } else if (style === 'sweep') {
        // STYLE: SWEEP (Wide fast crescent arc)
        if (trailLen < maxLen * 0.38) {
          bot.targetAngle = bot.angle + 0.08 * loopDir;
        } else if (trailLen < maxLen * 0.75) {
          bot.targetAngle = bot.angle + 0.28 * loopDir;
        } else {
          bot.aiMode = 'return';
          const homePt = resolveZoneSafeHome();
          bot.targetAngle = this.getSteerTowardTarget(bot, homePt);
        }
      } else if (style === 'triangle') {
        // STYLE: WEDGE (Fast outward stroke then smooth angled return)
        if (trailLen < maxLen * 0.5) {
          // Straight fast dash
        } else {
          bot.aiMode = 'return';
          const homePt = resolveZoneSafeHome();
          bot.targetAngle = this.getSteerTowardTarget(bot, homePt);
        }
      } else if (style === 'hook') {
        // STYLE: SMOOTH HOOK (Sweeping curve then cut back home)
        if (trailLen < maxLen * 0.42) {
          // Outward
        } else if (trailLen < maxLen * 0.68) {
          bot.targetAngle = bot.angle + 0.32 * loopDir;
        } else {
          bot.aiMode = 'return';
          const homePt = resolveZoneSafeHome();
          bot.targetAngle = this.getSteerTowardTarget(bot, homePt);
        }
      } else if (style === 'nibbler') {
        // STYLE: NIBBLER (Rapid quick loops)
        if (trailLen < maxLen * 0.45) {
          bot.targetAngle = bot.angle + 0.14 * loopDir;
        } else {
          bot.aiMode = 'return';
          const homePt = resolveZoneSafeHome();
          bot.targetAngle = this.getSteerTowardTarget(bot, homePt);
        }
      } else if (style === 'aggressive') {
        // STYLE: AGGRESSIVE (Grand wide fast sweeping territory conqueror)
        if (trailLen < maxLen * 0.5) {
          // Drive deep
        } else if (trailLen < maxLen * 0.8) {
          bot.targetAngle = bot.angle + 0.30 * loopDir;
        } else {
          bot.aiMode = 'return';
          const homePt = resolveZoneSafeHome();
          bot.targetAngle = this.getSteerTowardTarget(bot, homePt);
        }
      } else {
        // STYLE: ARC (Smooth continuous curve)
        if (trailLen < maxLen * 0.45) {
          // Forward
        } else if (trailLen < maxLen * 0.8) {
          bot.targetAngle = bot.angle + 0.26 * loopDir;
        } else {
          bot.aiMode = 'return';
          const homePt = resolveZoneSafeHome();
          bot.targetAngle = this.getSteerTowardTarget(bot, homePt);
        }
      }

      // Self-collision avoidance
      this.avoidSelfTrail(bot);
    }
  }

  // Finds nearest enemy player to bridge territory toward ("يلون عشان يوصل عندك")
  private findNearestTargetEnemy(bot: Player, maxDist: number): Player | null {
    if (this.settings.mode === 'duel' && this.humanPlayer.isAlive) {
      return this.humanPlayer;
    }

    let bestEnemy: Player | null = null;
    let bestScoreDist = maxDist;
    const candidates = this.nearbyPlayers;
    const sz = this.hasShrinkingZone() ? this.safeZone : undefined;

    for (let i = 0; i < candidates.length; i++) {
      const enemy = candidates[i];
      if (enemy.id === bot.id || !enemy.isAlive) continue;
      if (this.isTeamMode() && enemy.team === bot.team) continue;

      if (sz && Math.hypot(enemy.x - sz.x, enemy.y - sz.y) > sz.radius * 1.04) {
        continue; // Do not chase targets stranded deep outside the shrinking Zone
      }

      const d = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
      if (d > maxDist) continue;

      // Slightly prioritize human players or enemies with active exposed trails
      const effectiveDist = (this.isLocalHuman(enemy) || enemy.isRemote) ? d * 0.72 : (enemy.trail.length > 0 ? d * 0.78 : d);
      if (effectiveDist < bestScoreDist) {
        bestScoreDist = effectiveDist;
        bestEnemy = enemy;
      }
    }

    return bestEnemy;
  }

  // Finds nearest enemy trail within generous attack range with predictive intercept
  private findVulnerableEnemyTrail(bot: Player, now: number = Date.now()): Point | null {
    const isBR = this.hasShrinkingZone();
    const sz = isBR ? this.safeZone : undefined;
    const scanRadius = bot.isMasterBot
      ? 960
      : (bot.aiColoringStyle === 'hunter' || bot.aiColoringStyle === 'aggressive')
      ? (isBR ? 760 : 620)
      : (isBR ? 590 : 480);
    const scanRadiusSq = scanRadius * scanRadius;
    let closestPt: Point | null = null;
    let minDistSq = scanRadiusSq;
    const candidates = this.nearbyPlayers;
    const isTeam = this.isTeamMode();

    for (let i = 0; i < candidates.length; i++) {
      const enemy = candidates[i];
      if (enemy.id === bot.id || !enemy.isAlive) continue;
      if (isTeam && enemy.team === bot.team) continue;
      if (enemy.trail.length < 2) continue;
      if (enemy.invulnerableUntil && now < enemy.invulnerableUntil) continue;

      for (let j = 0; j < enemy.trail.length; j += 2) {
        const pt = enemy.trail[j];
        if (sz && Math.hypot(pt.x - sz.x, pt.y - sz.y) > sz.radius * 0.97) continue;
        const dx = pt.x - bot.x;
        const dy = pt.y - bot.y;
        const dSq = dx * dx + dy * dy;

        if (dSq < minDistSq) {
          minDistSq = dSq;
          closestPt = pt;
        }
      }

      // Also check predictive intercept point just ahead of enemy's head if exposed!
      const leadX = enemy.x + Math.cos(enemy.angle) * 45;
      const leadY = enemy.y + Math.sin(enemy.angle) * 45;
      if (!sz || Math.hypot(leadX - sz.x, leadY - sz.y) <= sz.radius * 0.97) {
        const ldx = leadX - bot.x;
        const ldy = leadY - bot.y;
        const ldSq = ldx * ldx + ldy * ldy;
        if (ldSq < minDistSq && enemy.trail.length >= (isBR ? 2 : 3)) {
          minDistSq = ldSq;
          closestPt = { x: leadX, y: leadY };
        }
      }
    }

    return closestPt;
  }

  // Detects if any enemy head is near the bot's trail
  private detectEnemyThreat(bot: Player): boolean {
    if (bot.trail.length < 2) return false;
    const isBR = this.hasShrinkingZone();
    const threatRangeSq = bot.isMasterBot
      ? (210 * 210)
      : isBR
      ? (290 * 290)
      : (260 * 260);
    const candidates = this.nearbyPlayers;
    const isTeam = this.isTeamMode();

    for (let i = 0; i < candidates.length; i++) {
      const enemy = candidates[i];
      if (enemy.id === bot.id || !enemy.isAlive) continue;
      if (isTeam && enemy.team === bot.team) continue;

      const dHeadSq = (enemy.x - bot.x) * (enemy.x - bot.x) + (enemy.y - bot.y) * (enemy.y - bot.y);
      if (dHeadSq > 1200 * 1200) continue;

      for (let j = 0; j < bot.trail.length; j += 2) {
        const pt = bot.trail[j];
        const dx = enemy.x - pt.x;
        const dy = enemy.y - pt.y;
        if (dx * dx + dy * dy < threatRangeSq) {
          return true;
        }
      }
    }
    return false;
  }

  // Steers away from intermediate own trail segments (ignores trail origin so bot can enter territory)
  private avoidSelfTrail(bot: Player) {
    if (bot.trail.length < 9) return;

    const cellX = Math.floor(bot.x / CELL_SIZE);
    const cellY = Math.floor(bot.y / CELL_SIZE);
    const myCode = this.isTeamMode() ? this.teamToId(bot.team!) : bot.id;

    // Check if neighbor cell is territory (within 40px)
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const gx = cellX + dx;
        const gy = cellY + dy;
        if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
          if (this.grid[gy * GRID_SIZE + gx] === myCode) {
            return; // Imminent territory entry: proceed straight into territory to capture!
          }
        }
      }
    }

    const lookAheadX = bot.x + Math.cos(bot.angle) * 35;
    const lookAheadY = bot.y + Math.sin(bot.angle) * 35;
    const hitSq = (HEAD_SIZE * 0.85) * (HEAD_SIZE * 0.85);

    const startIdx = Math.min(4, Math.floor(bot.trail.length / 3));
    const endIdx = Math.max(startIdx, bot.trail.length - 5);

    for (let i = startIdx; i < endIdx; i++) {
      const pt = bot.trail[i];
      const dx = lookAheadX - pt.x;
      const dy = lookAheadY - pt.y;
      if (dx * dx + dy * dy < hitSq) {
        bot.targetAngle = bot.angle + 0.9 * (bot.aiLoopDirection || 1);
        break;
      }
    }
  }

  // Finds angle towards nearest target enemy (to paint bridges toward them!) or unclaimed territory
  private findExpansionAngle(bot: Player, targetEnemy: Player | null = null): number {
    const myCode = this.isTeamMode() ? this.teamToId(bot.team!) : bot.id;

    if (this.isRoadMap) {
      if (targetEnemy && (bot.isMasterBot || bot.aiColoringStyle === 'hunter' || Math.random() < 0.5)) {
        return this.getRoadNavigationAngle(bot.x, bot.y, bot.angle, targetEnemy);
      }
      const startK = Math.floor(Math.random() * 4);
      for (let step = 0; step < 4; step++) {
        const ang = ((startK + step) % 4) * (Math.PI / 2);
        const tx = bot.x + Math.cos(ang) * 140;
        const ty = bot.y + Math.sin(ang) * 140;
        if (!this.isPointInCity(tx, ty)) continue;
        const testGX = Math.floor(tx / CELL_SIZE);
        const testGY = Math.floor(ty / CELL_SIZE);
        if (testGX >= 0 && testGX < GRID_SIZE && testGY >= 0 && testGY < GRID_SIZE) {
          if (this.grid[testGY * GRID_SIZE + testGX] !== myCode) {
            return this.getRoadNavigationAngle(bot.x, bot.y, ang);
          }
        }
      }
      return this.getRoadNavigationAngle(bot.x, bot.y, bot.angle);
    }

    // In Bed Wars, hunters & aggressive bots sometimes push toward the nearest alive enemy Bed
    if (this.settings.mode === 'bed_wars' && bot.team && (bot.aiColoringStyle === 'hunter' || bot.aiColoringStyle === 'aggressive') && Math.random() < 0.35) {
      let nearestBed: BedState | null = null;
      let minBedDist = 4200;
      for (const t of ['blue', 'red', 'yellow', 'green'] as TeamId[]) {
        if (t === bot.team) continue;
        const b = this.beds[t];
        if (!b || !b.alive) continue;
        const d = Math.hypot(b.x - bot.x, b.y - bot.y);
        if (d < minBedDist) {
          minBedDist = d;
          nearestBed = b;
        }
      }
      if (nearestBed) {
        return Math.atan2(nearestBed.y - bot.y, nearestBed.x - bot.x) + (Math.random() - 0.5) * 0.35;
      }
    }

    const sz = this.hasShrinkingZone() ? this.safeZone : undefined;
    if (sz) {
      const distToZone = Math.hypot(bot.x - sz.x, bot.y - sz.y);
      const angToZone = Math.atan2(sz.y - bot.y, sz.x - bot.x);
      // When in the outer ~35% ring of the shrinking Zone, paint bridges inward toward the safe interior!
      if (distToZone > Math.max(45, sz.radius * 0.64)) {
        if (targetEnemy && Math.hypot(targetEnemy.x - sz.x, targetEnemy.y - sz.y) < distToZone + 120) {
          return Math.atan2(targetEnemy.y - bot.y, targetEnemy.x - bot.x) + (Math.random() - 0.5) * 0.35;
        }
        return angToZone + (bot.aiLoopDirection || 1) * (0.28 + Math.random() * 0.25);
      }
    }

    // If a target enemy exists and bot is hunter/master/aggressive (or 60% chance for active bots, 72% in Zone mode),
    // bridge territory straight toward the target enemy to reach & attack them!
    if (
      targetEnemy &&
      (bot.isMasterBot || bot.aiColoringStyle === 'hunter' || bot.aiColoringStyle === 'aggressive' || Math.random() < (sz ? 0.72 : 0.6))
    ) {
      const baseAng = Math.atan2(targetEnemy.y - bot.y, targetEnemy.x - bot.x);
      const candAng = baseAng + (Math.random() - 0.5) * 0.45;
      if (!sz || Math.hypot(bot.x + Math.cos(candAng) * 140 - sz.x, bot.y + Math.sin(candAng) * 140 - sz.y) <= sz.radius * 0.9) {
        return candAng;
      }
    }

    // Otherwise sample 8 cardinal directions looking for unclaimed/enemy cells inside city shape & safe Zone
    const startAng = Math.random() * Math.PI * 2;
    for (let step = 0; step < 8; step++) {
      const ang = startAng + step * (Math.PI / 4);
      const tx = bot.x + Math.cos(ang) * 125;
      const ty = bot.y + Math.sin(ang) * 125;
      if (this.currentCity && !this.isPointInCity(tx, ty)) continue;
      if (sz && Math.hypot(tx - sz.x, ty - sz.y) > sz.radius * 0.9) continue;

      const testGX = Math.floor(tx / CELL_SIZE);
      const testGY = Math.floor(ty / CELL_SIZE);

      if (testGX >= 0 && testGX < GRID_SIZE && testGY >= 0 && testGY < GRID_SIZE) {
        if (this.grid[testGY * GRID_SIZE + testGX] !== myCode) {
          return ang + (Math.random() - 0.5) * 0.35;
        }
      }
    }
    if (sz) {
      return Math.atan2(sz.y - bot.y, sz.x - bot.x);
    }
    return this.currentCity
      ? Math.atan2(this.cityCenter.y - bot.y, this.cityCenter.x - bot.x)
      : Math.random() * Math.PI * 2;
  }

  // Smooth wall-sliding & inward steering along irregular country coastlines or road curbs
  private handleCityBorderCollision(p: Player) {
    const cx = Math.floor(p.x / CELL_SIZE);
    const cy = Math.floor(p.y / CELL_SIZE);
    let nx = 0;
    let ny = 0;

    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const gx = cx + dx;
        const gy = cy + dy;
        if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
          if (this.cityMask[gy * GRID_SIZE + gx] === 1) {
            nx += dx;
            ny += dy;
          }
        }
      }
    }

    // Try sliding horizontally or vertically if previous position was inside city
    if (this.isPointInCity(p.prevX, p.prevY)) {
      if (this.isPointInCity(p.x, p.prevY)) {
        p.y = p.prevY;
      } else if (this.isPointInCity(p.prevX, p.y)) {
        p.x = p.prevX;
      } else {
        p.x = p.prevX;
        p.y = p.prevY;
      }
    } else if (this.isRoadMap) {
      // Gently pull back onto nearest road centerline if wedged against a corner curb
      const rx = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(p.x / ROAD_PERIOD) * ROAD_PERIOD));
      const ry = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(p.y / ROAD_PERIOD) * ROAD_PERIOD));
      if (Math.abs(p.x - rx) <= Math.abs(p.y - ry)) {
        p.x += Math.sign(rx - p.x) * CELL_SIZE;
      } else {
        p.y += Math.sign(ry - p.y) * CELL_SIZE;
      }
    } else {
      // Recover back into city center direction if somehow nudged outside
      const angToCenter = Math.atan2(this.cityCenter.y - p.y, this.cityCenter.x - p.x);
      let rx = p.x;
      let ry = p.y;
      for (let s = 1; s <= 16; s++) {
        rx += Math.cos(angToCenter) * CELL_SIZE;
        ry += Math.sin(angToCenter) * CELL_SIZE;
        if (this.isPointInCity(rx, ry)) {
          p.x = rx;
          p.y = ry;
          break;
        }
      }
    }

    if (p.isBot) {
      if (this.isRoadMap) {
        const roadAng = this.findInwardCityAngle(p.x, p.y, p.angle);
        p.targetAngle = roadAng;
        this.turnTowards(p, roadAng, 0.55);
      } else {
        const inAng = (nx !== 0 || ny !== 0)
          ? Math.atan2(ny, nx)
          : Math.atan2(this.cityCenter.y - p.y, this.cityCenter.x - p.x);
        p.targetAngle = inAng;
        this.turnTowards(p, inAng, 0.55);
      }
    }
  }

  private getRoadInitialAngle(x: number, y: number): number {
    const rx = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(x / ROAD_PERIOD) * ROAD_PERIOD));
    const ry = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(y / ROAD_PERIOD) * ROAD_PERIOD));
    const onH = Math.abs(y - ry) <= ROAD_HALF_WIDTH;
    const onV = Math.abs(x - rx) <= ROAD_HALF_WIDTH;
    const options: number[] = [];
    if (onH) {
      if (x + 220 <= ROAD_MAX_CENTER + ROAD_HALF_WIDTH) options.push(0);
      if (x - 220 >= ROAD_MIN_CENTER - ROAD_HALF_WIDTH) options.push(Math.PI);
    }
    if (onV) {
      if (y + 220 <= ROAD_MAX_CENTER + ROAD_HALF_WIDTH) options.push(Math.PI / 2);
      if (y - 220 >= ROAD_MIN_CENTER - ROAD_HALF_WIDTH) options.push(-Math.PI / 2);
    }
    if (options.length > 0) {
      return options[Math.floor(Math.random() * options.length)];
    }
    return 0;
  }

  private normalizeAngleDiff(a: number, b: number): number {
    let diff = (a - b) % (Math.PI * 2);
    if (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > Math.PI) diff -= Math.PI * 2;
    return Math.abs(diff);
  }

  // Cardinal road-grid steering with lane centering so bots glide along roads instead of hitting corners
  private getRoadNavigationAngle(
    x: number,
    y: number,
    preferredAngle: number,
    target?: Point,
    turnDir?: number
  ): number {
    const rx = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(x / ROAD_PERIOD) * ROAD_PERIOD));
    const ry = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(y / ROAD_PERIOD) * ROAD_PERIOD));
    const dx = Math.abs(x - rx);
    const dy = Math.abs(y - ry);

    const candidates: { ang: number; aimAng: number; nextX: number; nextY: number }[] = [];

    // Horizontal road corridor (East = 0, West = PI)
    if (dy <= ROAD_HALF_WIDTH) {
      const aimY = ry + Math.max(-65, Math.min(65, y - ry)) * 0.65;
      if (x + 190 <= ROAD_MAX_CENTER + ROAD_HALF_WIDTH) {
        const nx = x + 220;
        candidates.push({ ang: 0, aimAng: Math.atan2(aimY - y, nx - x), nextX: nx, nextY: ry });
      }
      if (x - 190 >= ROAD_MIN_CENTER - ROAD_HALF_WIDTH) {
        const nx = x - 220;
        candidates.push({ ang: Math.PI, aimAng: Math.atan2(aimY - y, nx - x), nextX: nx, nextY: ry });
      }
    }

    // Vertical road corridor (South = PI/2, North = -PI/2)
    if (dx <= ROAD_HALF_WIDTH) {
      const aimX = rx + Math.max(-65, Math.min(65, x - rx)) * 0.65;
      if (y + 190 <= ROAD_MAX_CENTER + ROAD_HALF_WIDTH) {
        const ny = y + 220;
        candidates.push({ ang: Math.PI / 2, aimAng: Math.atan2(ny - y, aimX - x), nextX: rx, nextY: ny });
      }
      if (y - 190 >= ROAD_MIN_CENTER - ROAD_HALF_WIDTH) {
        const ny = y - 220;
        candidates.push({ ang: -Math.PI / 2, aimAng: Math.atan2(ny - y, aimX - x), nextX: rx, nextY: ny });
      }
    }

    // If clipped onto a rounded intersection corner fillet, steer straight back onto nearest road centerline
    if (candidates.length === 0) {
      return dx <= dy
        ? Math.atan2(0, rx - x)
        : Math.atan2(ry - y, 0);
    }

    if (target) {
      let bestAim = candidates[0].aimAng;
      let bestScore = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const distToTarget = Math.hypot(c.nextX - target.x, c.nextY - target.y);
        const reversePenalty = this.normalizeAngleDiff(c.ang, preferredAngle) > 2.4 ? 140 : 0;
        if (distToTarget + reversePenalty < bestScore) {
          bestScore = distToTarget + reversePenalty;
          bestAim = c.aimAng;
        }
      }
      return bestAim;
    }

    if (turnDir) {
      // Pick a 90-degree crossing turn matching turnDir when available
      const desired = preferredAngle + turnDir * (Math.PI / 2);
      let bestAim = candidates[0].aimAng;
      let bestScore = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const diffDesired = this.normalizeAngleDiff(c.ang, desired);
        const revPenalty = this.normalizeAngleDiff(c.ang, preferredAngle) > 2.4 ? 4.0 : 0;
        if (diffDesired + revPenalty < bestScore) {
          bestScore = diffDesired + revPenalty;
          bestAim = c.aimAng;
        }
      }
      return bestAim;
    }

    // Keep moving along the open street closest to preferredAngle (never reversing unless at dead end)
    let bestAim = candidates[0].aimAng;
    let bestDiff = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const diff = this.normalizeAngleDiff(candidates[i].ang, preferredAngle);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestAim = candidates[i].aimAng;
      }
    }
    return bestAim;
  }

  private getSteerTowardTarget(bot: Player, target: Point): number {
    const directAng = Math.atan2(target.y - bot.y, target.x - bot.x);
    if (!this.isRoadMap) return directAng;

    // Only fly directly if unobstructed across multiple road probes
    const p1x = bot.x + Math.cos(directAng) * 75;
    const p1y = bot.y + Math.sin(directAng) * 75;
    const p2x = bot.x + Math.cos(directAng) * 155;
    const p2y = bot.y + Math.sin(directAng) * 155;
    const p3x = bot.x + Math.cos(directAng) * 235;
    const p3y = bot.y + Math.sin(directAng) * 235;
    if (this.isPointInCity(p1x, p1y) && this.isPointInCity(p2x, p2y) && this.isPointInCity(p3x, p3y)) {
      return directAng;
    }

    return this.getRoadNavigationAngle(bot.x, bot.y, bot.angle, target);
  }

  private findInwardCityAngle(x: number, y: number, currentAngle: number): number {
    if (this.isRoadMap) {
      return this.getRoadNavigationAngle(x, y, currentAngle);
    }

    let bestAng = Math.atan2(this.cityCenter.y - y, this.cityCenter.x - x);
    let bestDiff = Infinity;
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      const midX = x + Math.cos(ang) * 70;
      const midY = y + Math.sin(ang) * 70;
      const px = x + Math.cos(ang) * 160;
      const py = y + Math.sin(ang) * 160;
      if (this.isPointInCity(midX, midY) && this.isPointInCity(px, py)) {
        const diff = this.normalizeAngleDiff(ang, currentAngle);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestAng = ang;
        }
      }
    }
    return bestAng;
  }

  // Finds nearest owned territory cell coordinates (perimeter ring search up to ~640px)
  private findNearestTerritoryPoint(bot: Player): Point {
    const cx = Math.floor(bot.x / CELL_SIZE);
    const cy = Math.floor(bot.y / CELL_SIZE);
    const myCode = this.isTeamMode() ? this.teamToId(bot.team!) : bot.id;

    for (let rad = 1; rad <= 32; rad++) {
      for (let d = -rad; d <= rad; d++) {
        const candidates = [
          [cx + d, cy - rad],
          [cx + d, cy + rad],
          [cx - rad, cy + d],
          [cx + rad, cy + d]
        ];
        for (let k = 0; k < 4; k++) {
          const gx = candidates[k][0];
          const gy = candidates[k][1];
          if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
            if (this.grid[gy * GRID_SIZE + gx] === myCode) {
              return {
                x: gx * CELL_SIZE + CELL_SIZE / 2,
                y: gy * CELL_SIZE + CELL_SIZE / 2
              };
            }
          }
        }
      }
    }

    // Fallback: return to trail origin or center
    return bot.trail.length > 0 ? bot.trail[0] : { x: bot.x, y: bot.y };
  }

  // Simplified distant bot AI (clean fast arcs & loop closing for 1000 bots, plus Zone storm retreat & painting)
  private updateDistantBotAI(bot: Player) {
    const isBR = this.hasShrinkingZone() && Boolean(this.safeZone);
    const sz = this.safeZone;

    if (isBR && sz) {
      const dist = Math.hypot(bot.x - sz.x, bot.y - sz.y);
      const safeLimit = Math.max(36, sz.radius - Math.min(200, sz.radius * 0.22));
      if (dist > safeLimit) {
        const wobble = Math.sin(bot.id * 1.37 + this.tickCounter * 0.04) * 0.22;
        bot.targetAngle = Math.atan2(sz.y - bot.y, sz.x - bot.x) + wobble;
        bot.isBoosting = true;
        this.turnTowards(bot, bot.targetAngle, 0.38);
        return;
      }
    }

    const margin = 600;
    if (bot.x < margin || bot.x > WORLD_SIZE - margin || bot.y < margin || bot.y > WORLD_SIZE - margin) {
      bot.targetAngle = Math.atan2(this.cityCenter.y - bot.y, this.cityCenter.x - bot.x);
      this.turnTowards(bot, bot.targetAngle, 0.35);
      return;
    }

    if (this.currentCity && !this.isPointInCity(bot.x + Math.cos(bot.angle) * 115, bot.y + Math.sin(bot.angle) * 115)) {
      bot.targetAngle = this.isRoadMap
        ? this.findInwardCityAngle(bot.x, bot.y, bot.angle)
        : Math.atan2(this.cityCenter.y - bot.y, this.cityCenter.x - bot.x);
      this.turnTowards(bot, bot.targetAngle, 0.45);
      return;
    }

    // Close loop cleanly back to owned territory so distant bots actively paint & grow
    if (bot.trail.length >= (isBR ? 12 : 15)) {
      let home = this.findNearestTerritoryPoint(bot);
      if (isBR && sz && Math.hypot(home.x - sz.x, home.y - sz.y) > sz.radius * 0.94) {
        home = { x: sz.x, y: sz.y };
      }
      bot.targetAngle = this.getSteerTowardTarget(bot, home);
      if (isBR) bot.isBoosting = true;
      this.turnTowards(bot, bot.targetAngle, 0.45);
      return;
    }

    const dir = bot.aiLoopDirection || 1;
    if (this.isRoadMap) {
      const rx = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(bot.x / ROAD_PERIOD) * ROAD_PERIOD));
      const ry = Math.max(ROAD_MIN_CENTER, Math.min(ROAD_MAX_CENTER, Math.round(bot.y / ROAD_PERIOD) * ROAD_PERIOD));
      const atIntersection = Math.abs(bot.x - rx) < 90 && Math.abs(bot.y - ry) < 90;
      if (atIntersection && (bot.trail.length >= 5 || Math.random() < 0.35)) {
        bot.targetAngle = this.getRoadNavigationAngle(bot.x, bot.y, bot.angle, undefined, dir);
      } else {
        bot.targetAngle = this.getRoadNavigationAngle(bot.x, bot.y, bot.angle) + Math.sin(this.tickCounter * 0.08 + bot.id) * 0.16;
      }
      this.turnTowards(bot, bot.targetAngle, 0.38);
      return;
    }

    // In Zone mode outer ring, steer arcs gently inward toward the safe Zone while painting
    if (isBR && sz) {
      const dist = Math.hypot(bot.x - sz.x, bot.y - sz.y);
      if (dist > sz.radius * 0.65) {
        const inward = Math.atan2(sz.y - bot.y, sz.x - bot.x);
        bot.targetAngle = inward + 0.34 * dir;
        this.turnTowards(bot, bot.targetAngle, 0.36);
        return;
      }
    }

    if (bot.trail.length > 0) {
      // Gentle smooth arc outward
      bot.targetAngle = bot.angle + 0.22 * dir;
    } else if (Math.random() < 0.2) {
      bot.targetAngle = bot.angle + (Math.random() - 0.5) * 0.7;
    }
    this.turnTowards(bot, bot.targetAngle, 0.35);
  }

  private updateStats() {
    let alive = 0;
    let humanRank = 1;
    const humanCount = this.humanPlayer.territoryCount;
    const top10: Player[] = [];
    const denom = this.playableCells || this.totalCells;

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      p.percentage = parseFloat(((p.territoryCount / denom) * 100).toFixed(2));
      if (p.isAlive) alive++;
      if (p.territoryCount > humanCount) humanRank++;

      // Maintain top 10 insertion without sorting all 1001 players every time
      if (top10.length < 10 || p.territoryCount > top10[top10.length - 1].territoryCount) {
        top10.push(p);
        for (let k = top10.length - 1; k > 0 && top10[k].territoryCount > top10[k - 1].territoryCount; k--) {
          const tmp = top10[k];
          top10[k] = top10[k - 1];
          top10[k - 1] = tmp;
        }
        if (top10.length > 10) top10.pop();
      }
    }

    this.cachedAliveCount = alive;
    this.cachedHumanRank = humanRank;
    this.cachedLeaderboard = top10;
    this.cachedLeaderId = top10.length > 0 ? top10[0].id : 1;

    if (this.humanPlayer.isAlive && this.humanPlayer.percentage > this.maxPercentage) {
      this.maxPercentage = this.humanPlayer.percentage;
    }
    if (this.onStateUpdate) {
      this.onStateUpdate();
    }
  }

  public getPlayerRank(player: Player): number {
    if (player.id === 1 && this.cachedHumanRank > 0) return this.cachedHumanRank;
    let rank = 1;
    const target = player.territoryCount;
    for (let i = 0; i < this.players.length; i++) {
      if (this.players[i].territoryCount > target) rank++;
    }
    return rank;
  }

  public getLeadingTeam(): TeamId {
    let max = -1;
    let best: TeamId = 'blue';
    const teams: TeamId[] = ['blue', 'red', 'yellow', 'green'];
    for (const t of teams) {
      if (this.teamCellCounts[t] > max) {
        max = this.teamCellCounts[t];
        best = t;
      }
    }
    return best;
  }

  public getLeaderboard(limit = 10): Player[] {
    if (limit <= 10 && this.cachedLeaderboard.length > 0) {
      return this.cachedLeaderboard.slice(0, limit);
    }
    return [...this.players]
      .sort((a, b) => b.territoryCount - a.territoryCount)
      .slice(0, limit);
  }

  private createDeathParticles(x: number, y: number, color: string) {
    const budget = Math.min(18, Math.max(0, 180 - this.particles.length));
    for (let i = 0; i < budget; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 6;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 5,
        color,
        alpha: 1,
        decay: 0.03 + Math.random() * 0.02
      });
    }
  }

  private createCaptureParticles(poly: Point[], color: string) {
    const step = Math.max(1, Math.floor(poly.length / 12));
    for (let i = 0; i < poly.length; i += step) {
      if (this.particles.length >= 180) break;
      const pt = poly[i];
      for (let k = 0; k < 2; k++) {
        this.particles.push({
          x: pt.x,
          y: pt.y,
          vx: (Math.random() - 0.5) * 3,
          vy: (Math.random() - 0.5) * 3,
          size: 3 + Math.random() * 3,
          color,
          alpha: 0.9,
          decay: 0.04
        });
      }
    }
  }

  private addFloatingText(text: string, x: number, y: number, color: string) {
    if (this.floatingTexts.length >= 24) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({
      id: Math.random().toString(),
      text,
      x,
      y,
      color,
      alpha: 1,
      vy: -1.5
    });
  }

  private getTargetCoinCount(): number {
    const base = this.settings.mode === 'duel' ? 45 : 135;
    const lootMult = this.settings.lootDensity === 'rich' ? 2.1 : 1;
    const areaFrac = Math.min(1, Math.max(0.24, Math.sqrt((this.playableCells || this.totalCells) / this.totalCells)));
    return Math.max(24, Math.round(base * areaFrac * lootMult));
  }

  private spawnInitialCoins() {
    this.coins = [];
    const total = this.getTargetCoinCount();
    // In offline/local play place 6 starter coins near player; in online play keep initial spawns globally seeded & identical
    if (!this.settings.isOnline) {
      for (let i = 0; i < 6; i++) {
        this.spawnCoinPickup(true);
      }
    }
    while (this.coins.length < total) {
      if (!this.spawnCoinPickup(false)) break;
    }
  }

  private spawnCoinPickup(nearHuman: boolean = false): boolean {
    const rng = this.isInitializingMatch ? this.matchRng : Math.random;
    let px = 0;
    let py = 0;
    let found = false;

    if (nearHuman && this.humanPlayer) {
      for (let t = 0; t < 16; t++) {
        const ang = rng() * Math.PI * 2;
        const dist = 260 + rng() * 640;
        const cx = this.humanPlayer.x + Math.cos(ang) * dist;
        const cy = this.humanPlayer.y + Math.sin(ang) * dist;
        if (cx > 120 && cx < WORLD_SIZE - 120 && cy > 120 && cy < WORLD_SIZE - 120 && this.isPointInCity(cx, cy)) {
          px = cx;
          py = cy;
          found = true;
          break;
        }
      }
    }

    if (!found && this.validSpawnCells.length > 0) {
      for (let t = 0; t < 10; t++) {
        const idx = this.validSpawnCells[Math.floor(rng() * this.validSpawnCells.length)];
        const pt = this.cellIndexToWorld(idx, 0.4);
        if (this.safeZone && Math.hypot(pt.x - this.safeZone.x, pt.y - this.safeZone.y) > this.safeZone.radius * 0.9) {
          continue;
        }
        if (!this.settings.isOnline && this.humanPlayer && Math.hypot(pt.x - this.humanPlayer.x, pt.y - this.humanPlayer.y) < 160) {
          continue;
        }
        px = pt.x;
        py = pt.y;
        found = true;
        break;
      }
    }

    if (!found) {
      for (let t = 0; t < 12; t++) {
        const cx = 400 + rng() * (WORLD_SIZE - 800);
        const cy = 400 + rng() * (WORLD_SIZE - 800);
        if (!this.isPointInCity(cx, cy)) continue;
        if (this.safeZone && Math.hypot(cx - this.safeZone.x, cy - this.safeZone.y) > this.safeZone.radius * 0.9) {
          continue;
        }
        if (!this.settings.isOnline && this.humanPlayer && Math.hypot(cx - this.humanPlayer.x, cy - this.humanPlayer.y) < 160) {
          continue;
        }
        px = cx;
        py = cy;
        found = true;
        break;
      }
    }

    if (!found) return false;

    const roll = rng();
    const kind: MoneyPickup['kind'] = roll < 0.08 ? 'gem' : roll < 0.24 ? 'bag' : 'coin';
    const value = kind === 'gem' ? 50 : kind === 'bag' ? 25 : 10;
    const radius = kind === 'gem' ? 20 : kind === 'bag' ? 18 : 15;

    const coinItem: MoneyPickup = {
      id: this.nextCoinId++,
      x: Math.round(px),
      y: Math.round(py),
      value,
      kind,
      radius,
      phase: Number((rng() * Math.PI * 2).toFixed(2))
    };
    this.coins.push(coinItem);
    if (this.settings.isOnline && this.isOnlineAuthority() && !this.isInitializingMatch) {
      onlineClient.sendPickupSpawn('coin', [coinItem]);
    }
    return true;
  }

  private awardHumanCoins(amount: number, x?: number, y?: number, applyBonus: boolean = true) {
    this.awardPlayerCoins(this.humanPlayer, amount, x, y, applyBonus);
  }

  private awardPlayerCoins(collector: Player, amount: number, x?: number, y?: number, applyBonus: boolean = true) {
    if (amount <= 0) return;
    let finalAmount = amount;
    if (applyBonus && collector) {
      const now = Date.now();
      const kind = this.getSkinAbilityKind(collector.skin);
      let skinMult = 1;
      if (kind === 'diamond') {
        skinMult = collector.abilityActiveUntil && now < collector.abilityActiveUntil ? 2.0 : 1.5;
      } else if (kind === 'crown') {
        skinMult = 1.2;
      }
      const upgradeCoinMult = this.isLocalHuman(collector)
        ? getCoinValueMultiplier(this.getHumanUpgradeLevel(collector, 'coinMagnet'))
        : 1;
      finalAmount = Math.round(amount * skinMult * upgradeCoinMult);
    }
    const slotIdx =
      this.localPlayers.length <= 1
        ? Math.max(0, Math.min(3, this.settings.activeSlot ?? 0))
        : collector && this.isLocalHuman(collector)
        ? Math.max(0, Math.min(3, collector.id - 1))
        : 0;
    this.localSessionCoins[slotIdx] = (this.localSessionCoins[slotIdx] || 0) + finalAmount;
    this.sessionCoins += finalAmount;
    if (collector) collector.score += finalAmount * 10;
    const fx = x ?? collector.x;
    const fy = y ?? (collector.y - 24);
    this.addFloatingText(`💰 +${finalAmount}`, fx, fy, '#FBBF24');
    sound.playCoin(finalAmount >= 25);

    for (let k = 0; k < 7; k++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 3.5;
      this.particles.push({
        x: fx,
        y: fy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 3,
        color: finalAmount >= 50 ? '#38BDF8' : finalAmount >= 25 ? '#34D399' : '#FBBF24',
        alpha: 1,
        decay: 0.045
      });
    }

    if (this.onCoinCollect) {
      this.onCoinCollect(finalAmount, this.sessionCoins, slotIdx);
    }
    if (this.onStateUpdate) {
      this.onStateUpdate();
    }
  }

  private updateCoins() {
    // Only single-player or authoritative Host spawns replacement pickups
    const target = this.getTargetCoinCount();
    if ((!this.settings.isOnline || this.isOnlineAuthority()) && this.coins.length < target && this.tickCounter % 8 === 0) {
      this.spawnCoinPickup(false);
    }

    const now = Date.now();
    const reachPad = HEAD_SIZE * 0.9;

    for (let li = 0; li < this.localPlayers.length; li++) {
      const lp = this.localPlayers[li];
      if (!lp.isAlive) continue;

      const powerMult = getAbilityPowerMultiplier(this.getHumanAbilityLevel(lp));
      const magnetBonus = getMagnetRadiusBonus(this.getHumanUpgradeLevel(lp, 'coinMagnet'));
      const hx = lp.x;
      const hy = lp.y;
      const lpKind = this.getSkinAbilityKind(lp.skin);
      const isCircleActive = lpKind === 'circle' && Boolean(lp.abilityActiveUntil && now < lp.abilityActiveUntil);
      const baseMagnetRad = isCircleActive ? Math.round(420 * powerMult) : lpKind === 'circle' ? Math.round(175 * powerMult) : 0;
      const magnetRad = baseMagnetRad + magnetBonus;
      const magnetPull = isCircleActive ? 12.0 * powerMult : Math.max(4.5, 4.2 + magnetBonus * 0.015);

      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i];
        const dx = hx - c.x;
        const dy = hy - c.y;
        const distSq = dx * dx + dy * dy;

        if (magnetRad > 0 && distSq > 1 && distSq <= magnetRad * magnetRad) {
          const dist = Math.sqrt(distSq);
          c.x += (dx / dist) * magnetPull;
          c.y += (dy / dist) * magnetPull;
        }

        const ndx = hx - c.x;
        const ndy = hy - c.y;
        const r = reachPad + c.radius;
        if (ndx * ndx + ndy * ndy <= r * r) {
          this.coins.splice(i, 1);
          if (this.settings.isOnline) {
            onlineClient.sendPickupCollect('coin', c.id);
          }
          this.awardPlayerCoins(lp, c.value, c.x, c.y - 12);
        }
      }
    }
  }

  private getTargetHeartCount(): number {
    const base = this.settings.mode === 'duel' ? 12 : 28;
    const lootMult = this.settings.lootDensity === 'rich' ? 2.0 : 1;
    const areaFrac = Math.min(1, Math.max(0.28, Math.sqrt((this.playableCells || this.totalCells) / this.totalCells)));
    return Math.max(6, Math.round(base * areaFrac * lootMult));
  }

  private spawnInitialHearts() {
    this.hearts = [];
    const total = this.getTargetHeartCount();
    if (!this.settings.isOnline) {
      for (let i = 0; i < 2; i++) {
        this.spawnHeartPickup(true);
      }
    }
    while (this.hearts.length < total) {
      if (!this.spawnHeartPickup(false)) break;
    }
  }

  private spawnHeartPickup(nearHuman: boolean = false): boolean {
    const rng = this.isInitializingMatch ? this.matchRng : Math.random;
    let px = 0;
    let py = 0;
    let found = false;

    if (nearHuman && this.humanPlayer) {
      for (let t = 0; t < 16; t++) {
        const ang = rng() * Math.PI * 2;
        const dist = 420 + rng() * 520;
        const cx = this.humanPlayer.x + Math.cos(ang) * dist;
        const cy = this.humanPlayer.y + Math.sin(ang) * dist;
        if (cx > 140 && cx < WORLD_SIZE - 140 && cy > 140 && cy < WORLD_SIZE - 140 && this.isPointInCity(cx, cy)) {
          px = cx;
          py = cy;
          found = true;
          break;
        }
      }
    }

    if (!found && this.validSpawnCells.length > 0) {
      for (let t = 0; t < 12; t++) {
        const idx = this.validSpawnCells[Math.floor(rng() * this.validSpawnCells.length)];
        const pt = this.cellIndexToWorld(idx, 0.4);
        if (this.safeZone && Math.hypot(pt.x - this.safeZone.x, pt.y - this.safeZone.y) > this.safeZone.radius * 0.88) {
          continue;
        }
        if (!this.settings.isOnline && this.humanPlayer && Math.hypot(pt.x - this.humanPlayer.x, pt.y - this.humanPlayer.y) < 220) {
          continue;
        }
        px = pt.x;
        py = pt.y;
        found = true;
        break;
      }
    }

    if (!found) {
      for (let t = 0; t < 12; t++) {
        const cx = 400 + rng() * (WORLD_SIZE - 800);
        const cy = 400 + rng() * (WORLD_SIZE - 800);
        if (!this.isPointInCity(cx, cy)) continue;
        if (this.safeZone && Math.hypot(cx - this.safeZone.x, cy - this.safeZone.y) > this.safeZone.radius * 0.88) {
          continue;
        }
        px = cx;
        py = cy;
        found = true;
        break;
      }
    }

    if (!found) return false;

    const heartItem: HeartPickup = {
      id: this.nextHeartId++,
      x: Math.round(px),
      y: Math.round(py),
      phase: Number((rng() * Math.PI * 2).toFixed(2)),
      radius: 19
    };
    this.hearts.push(heartItem);
    if (this.settings.isOnline && this.isOnlineAuthority() && !this.isInitializingMatch) {
      onlineClient.sendPickupSpawn('heart', [heartItem]);
    }
    return true;
  }

  private updateHearts(now: number) {
    const target = this.getTargetHeartCount();
    if ((!this.settings.isOnline || this.isOnlineAuthority()) && this.hearts.length < target && this.tickCounter % 30 === 0) {
      this.spawnHeartPickup(false);
    }
    if (this.hearts.length === 0) return;

    const reachPad = HEAD_SIZE * 0.95;

    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i];
      for (let j = 0; j < this.nearbyPlayers.length; j++) {
        const p = this.nearbyPlayers[j];
        if (!p.isAlive || (p.lives || 1) >= 6 || p.isRemote) continue;
        const dx = p.x - h.x;
        const dy = p.y - h.y;
        const r = reachPad + h.radius;
        if (dx * dx + dy * dy <= r * r) {
          p.lives = (p.lives || 1) + 1;
          p.maxLives = Math.max(p.maxLives || 1, p.lives);
          this.hearts.splice(i, 1);
          if (this.settings.isOnline) {
            onlineClient.sendPickupCollect('heart', h.id);
          }

          const isLocal = this.isLocalHuman(p);
          const isNearHuman = isLocal || this.getNearestLocalHumanDistSq(p.x, p.y) < 1100 * 1100;
          if (isLocal) {
            sound.playUpgrade();
            this.addFloatingText(`❤️ +1 قلب! (${p.lives})`, h.x, h.y - 18, '#FB7185');
            if (this.onStateUpdate) {
              this.onStateUpdate();
            }
          } else if (isNearHuman) {
            sound.playCoin(true);
            this.addFloatingText(`❤️ +1 قلب لـ ${p.name}`, h.x, h.y - 18, '#FB7185');
          }

          if (isNearHuman) {
            for (let k = 0; k < 8; k++) {
              const ang = (k / 8) * Math.PI * 2;
              const spd = 2.2 + Math.random() * 2.5;
              this.particles.push({
                x: h.x,
                y: h.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 4,
                color: k % 2 === 0 ? '#FB7185' : '#F43F5E',
                alpha: 1,
                decay: 0.04
              });
            }
          }
          break;
        }
      }
    }
    void now;
  }

  private tryActivateBotAbility(bot: Player, now: number) {
    if (bot.abilityCooldownUntil && now < bot.abilityCooldownUntil) return;

    const isBR = this.hasShrinkingZone() && Boolean(this.safeZone);
    const sz = this.safeZone;
    const abilityKind = this.getSkinAbilityKind(bot.skin);
    let closestEnemy: Player | null = null;
    let closestEnemyDistSq = 650 * 650;
    let trailTarget: Point | null = null;
    let trailDistSq = 620 * 620;

    for (let i = 0; i < this.nearbyPlayers.length; i++) {
      const other = this.nearbyPlayers[i];
      if (other.id === bot.id || !other.isAlive) continue;
      if (this.isTeamMode() && other.team === bot.team) continue;

      const dx = other.x - bot.x;
      const dy = other.y - bot.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < closestEnemyDistSq) {
        closestEnemyDistSq = dSq;
        closestEnemy = other;
      }

      if (other.trail.length >= 2 && !(other.invulnerableUntil && now < other.invulnerableUntil)) {
        const mid = other.trail[Math.floor(other.trail.length / 2)];
        const tdx = mid.x - bot.x;
        const tdy = mid.y - bot.y;
        const tdSq = tdx * tdx + tdy * tdy;
        if (tdSq < trailDistSq) {
          trailDistSq = tdSq;
          trailTarget = mid;
        }
      }
    }

    let shouldActivate = false;
    const fleeingStorm =
      isBR &&
      sz &&
      bot.aiMode === 'return' &&
      Math.hypot(bot.x - sz.x, bot.y - sz.y) > sz.radius * 0.82;

    if (abilityKind === 'rocket' || abilityKind === 'ninja') {
      const aimPt = trailTarget || (closestEnemy && closestEnemyDistSq < (isBR ? 540 * 540 : 460 * 460) ? closestEnemy : null);
      if (aimPt) {
        const aimAngle = Math.atan2(aimPt.y - bot.y, aimPt.x - bot.x);
        bot.targetAngle = aimAngle;
        bot.angle = aimAngle;
        shouldActivate = true;
      }
    } else if (abilityKind === 'star_shape' || abilityKind === 'visor') {
      const atkRangeSq = isBR ? 420 * 420 : 330 * 330;
      if ((closestEnemy && closestEnemyDistSq < atkRangeSq) || trailDistSq < 320 * 320) {
        shouldActivate = true;
      }
    } else if (abilityKind === 'hexagon' || abilityKind === 'ghost' || abilityKind === 'triangle' || abilityKind === 'car') {
      if (
        fleeingStorm ||
        (bot.trail.length >= (isBR ? 3 : 5) && closestEnemyDistSq < (isBR ? 540 * 540 : 460 * 460)) ||
        (bot.isMasterBot && bot.trail.length >= 6)
      ) {
        shouldActivate = true;
      }
    } else if (abilityKind === 'classic' || abilityKind === 'crown') {
      if (fleeingStorm || bot.trail.length >= 4 || (closestEnemy && closestEnemyDistSq < 480 * 480) || Math.random() < 0.25) {
        shouldActivate = true;
      }
    } else if (abilityKind === 'diamond' || abilityKind === 'circle') {
      if (fleeingStorm || Math.random() < 0.35) {
        shouldActivate = true;
      }
    }

    if (shouldActivate) {
      this.activatePlayerAbility(bot);
    }
  }

  public activateHumanAbility(playerIndex: number = 0): boolean {
    const target = this.localPlayers[playerIndex] || this.humanPlayer;
    if (!this.isRunning || this.isPaused || this.isGameOver || !target || !target.isAlive) {
      return false;
    }
    return this.activatePlayerAbility(target);
  }

  public activatePlayerAbility(player: Player): boolean {
    if (!player.isAlive) return false;
    const now = Date.now();
    if (player.abilityCooldownUntil && now < player.abilityCooldownUntil) {
      return false;
    }

    const isHuman = this.isLocalHuman(player);
    const skinId = player.skin === 'star' ? 'star_shape' : player.skin;
    const cfg = getSkinDefinition(skinId);
    const abilityKind = cfg.abilityKind;
    const abilityLevel = isHuman ? this.getHumanAbilityLevel(player) : 0;
    const cdUpgradeMult = isHuman ? getAbilityCooldownMultiplier(abilityLevel) : 1;
    const powerMult = isHuman ? getAbilityPowerMultiplier(abilityLevel) : 1;
    const blastMult = isHuman ? getBlastScaleMultiplier(this.getHumanUpgradeLevel(player, 'blastRadius')) : 1;
    const shieldBonusMs = isHuman ? getShieldDurationBonusMs(this.getHumanUpgradeLevel(player, 'shieldDuration')) : 0;

    // Bots have slightly relaxed cooldowns so they feel tactical without overwhelming the screen
    const cdMultiplier = (isHuman ? 1 : (player.isMasterBot ? 1.15 : 1.45)) * cdUpgradeMult;
    const effectiveDurationMs = cfg.durationSec > 0 ? Math.round(cfg.durationSec * 1000 * powerMult) : 600;
    player.abilityCooldownUntil = now + cfg.cooldownSec * 1000 * cdMultiplier;
    player.abilityActiveUntil = now + effectiveDurationMs;

    const px = player.x;
    const py = player.y;
    const ang = player.angle;
    const distToHumanSq = isHuman ? 0 : this.getNearestLocalHumanDistSq(px, py);
    const isNearHuman = isHuman || distToHumanSq < 1150 * 1150;
    const label = `${cfg.icon} ${cfg.abilityName}!`;

    if (abilityKind === 'classic') {
      if (isNearHuman) sound.playAbility('magic');
      const stampRad = isHuman ? Math.round(118 * powerMult * blastMult) : 96;
      this.stampTerritoryCircle(player, stampRad);
      if (this.settings.isOnline && player.id === this.humanPlayer.id) {
        onlineClient.sendCapture({
          kind: 'circle',
          cx: px,
          cy: py,
          r: stampRad,
          color: this.getTerritoryPaintColor(player),
          team: player.team
        });
      }
      this.abilityRings.push({ x: px, y: py, radius: 22, maxRadius: isHuman ? Math.round(130 * powerMult * blastMult) : 108, color: cfg.abilityColor, alpha: 0.95, lineWidth: 6 });
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'circle') {
      if (isNearHuman) sound.playAbility('magic');
      this.abilityRings.push({ x: px, y: py, radius: 30, maxRadius: isHuman ? Math.round(340 * powerMult) : 160, color: cfg.abilityColor, alpha: 0.9, lineWidth: 5 });
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'triangle') {
      if (isNearHuman) sound.playAbility('dash');
      player.invulnerableUntil = now + effectiveDurationMs + shieldBonusMs;
      this.abilityRings.push({ x: px, y: py, radius: 20, maxRadius: 140, color: cfg.abilityColor, alpha: 0.95, lineWidth: 6 });
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'diamond') {
      if (isNearHuman) sound.playAbility('magic');
      const spawnCount = isHuman ? 4 + (abilityLevel >= 3 ? 2 : abilityLevel >= 1 ? 1 : 0) : 2;
      const spawnedDiamondCoins: MoneyPickup[] = [];
      for (let k = 0; k < spawnCount; k++) {
        const a = ang + (k - (spawnCount - 1) / 2) * 0.55;
        const dist = 120 + k * 30;
        const cx = Math.max(80, Math.min(WORLD_SIZE - 80, px + Math.cos(a) * dist));
        const cy = Math.max(80, Math.min(WORLD_SIZE - 80, py + Math.sin(a) * dist));
        if (this.isPointInCity(cx, cy) && (!this.settings.isOnline || isHuman || this.isOnlineAuthority())) {
          const isGem = k % 2 === 0;
          const coinObj: MoneyPickup = {
            id: this.settings.isOnline && !this.isOnlineAuthority()
              ? (Date.now() % 10000000) * 10 + k
              : this.nextCoinId++,
            x: Math.round(cx),
            y: Math.round(cy),
            value: isGem ? 50 : 25,
            kind: isGem ? 'gem' : 'bag',
            radius: isGem ? 20 : 18,
            phase: Number((Math.random() * Math.PI * 2).toFixed(2))
          };
          this.coins.push(coinObj);
          spawnedDiamondCoins.push(coinObj);
        }
      }
      if (this.settings.isOnline && spawnedDiamondCoins.length > 0 && (isHuman || this.isOnlineAuthority())) {
        onlineClient.sendPickupSpawn('coin', spawnedDiamondCoins);
      }
      this.abilityRings.push({ x: px, y: py, radius: 25, maxRadius: Math.round(190 * powerMult), color: cfg.abilityColor, alpha: 0.95, lineWidth: 5 });
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'hexagon') {
      if (isNearHuman) sound.playAbility('shield');
      player.invulnerableUntil = now + effectiveDurationMs + shieldBonusMs;
      this.abilityRings.push({ x: px, y: py, radius: 24, maxRadius: 150, color: cfg.abilityColor, alpha: 0.95, lineWidth: 6 });
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'star_shape') {
      if (isNearHuman) sound.playAbility('blast');
      const blastRad = Math.round(290 * powerMult * blastMult);
      const blastRadSq = blastRad * blastRad;
      this.abilityRings.push({ x: px, y: py, radius: 25, maxRadius: blastRad, color: cfg.abilityColor, alpha: 1, lineWidth: 8 });
      for (let i = 0; i < this.nearbyPlayers.length; i++) {
        const enemy = this.nearbyPlayers[i];
        if (enemy.id === player.id || !enemy.isAlive) continue;
        if (this.isTeamMode() && enemy.team === player.team) continue;
        const invuln = Boolean(enemy.invulnerableUntil && now < enemy.invulnerableUntil);

        let trailHit = false;
        if (!invuln && enemy.trail.length >= 2) {
          for (let t = 0; t < enemy.trail.length; t++) {
            const dxT = enemy.trail[t].x - px;
            const dyT = enemy.trail[t].y - py;
            if (dxT * dxT + dyT * dyT <= blastRadSq) {
              trailHit = true;
              break;
            }
          }
        }
        if (trailHit) {
          this.eliminatePlayer(enemy, player, 'cut');
          continue;
        }
        const dxE = enemy.x - px;
        const dyE = enemy.y - py;
        const dSq = dxE * dxE + dyE * dyE;
        if (dSq > 1 && dSq <= blastRadSq) {
          const pushAng = Math.atan2(dyE, dxE);
          enemy.x += Math.cos(pushAng) * 110;
          enemy.y += Math.sin(pushAng) * 110;
          enemy.targetAngle = pushAng;
        }
      }
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'car') {
      if (isNearHuman) sound.playAbility('dash');
      this.abilityRings.push({ x: px, y: py, radius: 22, maxRadius: 150, color: cfg.abilityColor, alpha: 0.95, lineWidth: 6 });
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'rocket') {
      if (isNearHuman) sound.playAbility('blast');
      this.projectiles.push({
        id: this.nextProjectileId++,
        ownerId: player.id,
        kind: 'rocket',
        x: px + Math.cos(ang) * 20,
        y: py + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 22,
        vy: Math.sin(ang) * 22,
        angle: ang,
        spin: 0,
        ttl: Math.round(34 * powerMult * blastMult),
        color: cfg.abilityColor
      });
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'ninja') {
      if (isNearHuman) sound.playAbility('dash');
      const offsets =
        isHuman && abilityLevel >= 4
          ? [-0.42, -0.21, 0, 0.21, 0.42]
          : isHuman && abilityLevel >= 2
          ? [-0.34, -0.11, 0.11, 0.34]
          : [-0.26, 0, 0.26];
      for (const off of offsets) {
        const a = ang + off;
        this.projectiles.push({
          id: this.nextProjectileId++,
          ownerId: player.id,
          kind: 'shuriken',
          x: px + Math.cos(a) * 18,
          y: py + Math.sin(a) * 18,
          vx: Math.cos(a) * 24,
          vy: Math.sin(a) * 24,
          angle: a,
          spin: 0.45,
          ttl: Math.round(28 * powerMult * blastMult),
          color: cfg.abilityColor
        });
      }
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'visor') {
      if (isNearHuman) sound.playAbility('magic');
      const empRad = Math.round(380 * powerMult * blastMult);
      const empRadSq = empRad * empRad;
      const freezeMs = Math.round(3500 * powerMult);
      this.abilityRings.push({ x: px, y: py, radius: 28, maxRadius: empRad, color: cfg.abilityColor, alpha: 1, lineWidth: 7 });
      for (let i = 0; i < this.nearbyPlayers.length; i++) {
        const enemy = this.nearbyPlayers[i];
        if (enemy.id === player.id || !enemy.isAlive) continue;
        if (this.isTeamMode() && enemy.team === player.team) continue;
        const dxE = enemy.x - px;
        const dyE = enemy.y - py;
        if (dxE * dxE + dyE * dyE <= empRadSq) {
          enemy.slowedUntil = now + freezeMs;
          if (this.isLocalHuman(enemy) || isNearHuman) {
            this.addFloatingText('❄️ تجميد!', enemy.x, enemy.y - 24, '#22D3EE');
          }
        }
      }
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'ghost') {
      if (isNearHuman) sound.playAbility('shield');
      player.invulnerableUntil = now + effectiveDurationMs + shieldBonusMs;
      this.abilityRings.push({ x: px, y: py, radius: 22, maxRadius: 165, color: cfg.abilityColor, alpha: 0.9, lineWidth: 5 });
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    } else if (abilityKind === 'crown') {
      if (isNearHuman) sound.playAbility('magic');
      const royalRad = isHuman ? Math.round(165 * powerMult * blastMult) : 135;
      this.stampTerritoryCircle(player, royalRad);
      if (this.settings.isOnline && player.id === this.humanPlayer.id) {
        onlineClient.sendCapture({
          kind: 'circle',
          cx: px,
          cy: py,
          r: royalRad,
          color: this.getTerritoryPaintColor(player),
          team: player.team
        });
      }
      if (isHuman) {
        const pullRadSq = Math.round(260 * powerMult * blastMult) ** 2;
        for (let i = this.coins.length - 1; i >= 0; i--) {
          const c = this.coins[i];
          const dxC = c.x - px;
          const dyC = c.y - py;
          if (dxC * dxC + dyC * dyC <= pullRadSq) {
            this.coins.splice(i, 1);
            if (this.settings.isOnline) {
              onlineClient.sendPickupCollect('coin', c.id);
            }
            this.awardPlayerCoins(player, c.value, c.x, c.y - 14);
          }
        }
      }
      this.abilityRings.push({ x: px, y: py, radius: 30, maxRadius: isHuman ? Math.round(240 * powerMult * blastMult) : 190, color: cfg.abilityColor, alpha: 1, lineWidth: 8 });
      if (isNearHuman) this.addFloatingText(label, px, py - 34, cfg.abilityColor);
    }

    if (this.settings.isOnline && player.id === this.humanPlayer.id) {
      this.forceOnlinePosFlush = true;
      onlineClient.sendUseAbility({
        abilityKind,
        x: Math.round(px),
        y: Math.round(py),
        angle: Number(ang.toFixed(3)),
        powerMult,
        blastMult,
        abilityLevel,
        color: cfg.abilityColor,
        team: player.team
      });
    }

    if (isHuman && this.onStateUpdate) {
      this.onStateUpdate();
    }
    return true;
  }

  private stampTerritoryCircle(player: Player, worldRadius: number, cxWorld?: number, cyWorld?: number, fromRemote: boolean = false) {
    const centerX = cxWorld ?? player.x;
    const centerY = cyWorld ?? player.y;
    const radCells = Math.ceil(worldRadius / CELL_SIZE);
    const rSq = worldRadius * worldRadius;
    const cx = Math.floor(centerX / CELL_SIZE);
    const cy = Math.floor(centerY / CELL_SIZE);
    const teamIdNum = player.team ? this.teamToId(player.team) : 0;
    const ownerCode = this.isTeamMode() ? teamIdNum : player.id;
    const paintColor = this.getTerritoryPaintColor(player);
    const color32 = this.hexToABGR(paintColor, 1.0);

    let gained = 0;
    for (let dy = -radCells; dy <= radCells; dy++) {
      for (let dx = -radCells; dx <= radCells; dx++) {
        const gx = cx + dx;
        const gy = cy + dy;
        if (gx < 0 || gx >= GRID_SIZE || gy < 0 || gy >= GRID_SIZE) continue;
        const cellX = gx * CELL_SIZE + CELL_SIZE * 0.5;
        const cellY = gy * CELL_SIZE + CELL_SIZE * 0.5;
        const ddx = cellX - centerX;
        const ddy = cellY - centerY;
        if (ddx * ddx + ddy * ddy > rSq) continue;
        const idx = gy * GRID_SIZE + gx;
        if (this.cityMask[idx] !== 1) continue;
        const prevOwner = this.grid[idx];
        if (prevOwner !== ownerCode) {
          if (this.isTeamMode()) {
            const prevTeam = this.idToTeam(prevOwner);
            if (prevTeam && this.teamCellCounts[prevTeam] > 0) {
              this.teamCellCounts[prevTeam]--;
            }
            if (player.team) {
              this.teamCellCounts[player.team]++;
            }
          }
          this.grid[idx] = ownerCode;
          this.territoryPixels[idx] = color32;
          gained++;
        }
        this.cellOwners[idx] = player.id;
        this.expandPlayerBounds(player, gx, gy);
      }
    }

    this.withTilesInBounds(
      centerX - worldRadius - 8,
      centerY - worldRadius - 8,
      centerX + worldRadius + 8,
      centerY + worldRadius + 8,
      (ctx) => {
        ctx.fillStyle = paintColor;
        ctx.beginPath();
        ctx.arc(centerX, centerY, worldRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    );

    if (gained > 0) {
      player.territoryCount += gained;
      player.score += gained * 12;
      this.markTerritoryDirty(cx - radCells, cx + radCells, cy - radCells, cy + radCells);

      if (this.settings.mode === 'bed_wars') {
        this.checkBedDestruction(player, fromRemote);
      }

      if (this.settings.isOnline && !fromRemote && player.isBot && this.isOnlineAuthority() && !this.isInitializingMatch) {
        this.botCaptureOutbox.push({
          botId: player.id,
          kind: 'circle',
          cx: Math.round(centerX),
          cy: Math.round(centerY),
          r: Math.round(worldRadius),
          color: paintColor,
          team: player.team
        });
      }
    }

    // Collect coins enclosed in the stamped area
    if (this.isLocalHuman(player)) {
      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i];
        const cdx = c.x - centerX;
        const cdy = c.y - centerY;
        if (cdx * cdx + cdy * cdy <= rSq) {
          this.coins.splice(i, 1);
          if (this.settings.isOnline) {
            onlineClient.sendPickupCollect('coin', c.id);
          }
          this.awardPlayerCoins(player, c.value, c.x, c.y - 14);
        }
      }
    }
  }

  private updateProjectiles(now: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      const prevX = proj.x;
      const prevY = proj.y;
      proj.x += proj.vx;
      proj.y += proj.vy;
      if (proj.spin !== 0) {
        proj.angle += proj.spin;
      }
      proj.ttl--;

      const owner = this.playerById.get(proj.ownerId);
      let exploded = false;

      // Check collision against nearby enemy trails & heads
      const blastMult = owner && this.isLocalHuman(owner)
        ? getBlastScaleMultiplier(this.getHumanUpgradeLevel(owner, 'blastRadius'))
        : 1;
      const hitRad = Math.round((proj.kind === 'rocket' ? 34 : 30) * blastMult);
      for (let j = 0; j < this.nearbyPlayers.length; j++) {
        const enemy = this.nearbyPlayers[j];
        if (enemy.id === proj.ownerId || !enemy.isAlive) continue;
        if (this.isTeamMode() && owner && enemy.team === owner.team) continue;
        if (enemy.invulnerableUntil && now < enemy.invulnerableUntil) continue;
        // Remote projectiles only judge hits on local humans (or bots when Host); remote players handle their own hits!
        if (owner?.isRemote && !this.isLocalHuman(enemy) && !(enemy.isBot && this.isOnlineAuthority())) {
          continue;
        }

        let hit = false;
        if (enemy.trail.length >= 2) {
          for (let k = 0; k < enemy.trail.length - 1; k++) {
            const p1 = enemy.trail[k];
            const p2 = enemy.trail[k + 1];
            if (
              this.linesIntersect(prevX, prevY, proj.x, proj.y, p1.x, p1.y, p2.x, p2.y) ||
              this.distToSegment(proj.x, proj.y, p1.x, p1.y, p2.x, p2.y) < hitRad
            ) {
              hit = true;
              break;
            }
          }
        }
        if (hit && owner) {
          this.eliminatePlayer(enemy, owner, 'cut');
          exploded = true;
          break;
        }
      }

      if (proj.x < 40 || proj.x > WORLD_SIZE - 40 || proj.y < 40 || proj.y > WORLD_SIZE - 40) {
        exploded = true;
      }

      if (exploded || proj.ttl <= 0) {
        if (proj.kind === 'rocket' && owner && owner.isAlive) {
          const powerMult = this.isLocalHuman(owner) ? getAbilityPowerMultiplier(this.getHumanAbilityLevel(owner)) : 1;
          const rocketStampRad = Math.round(95 * powerMult * blastMult);
          if (!owner.isRemote) {
            this.stampTerritoryCircle(owner, rocketStampRad, proj.x, proj.y);
            if (this.settings.isOnline && owner.id === this.humanPlayer.id) {
              onlineClient.sendCapture({
                kind: 'circle',
                cx: proj.x,
                cy: proj.y,
                r: rocketStampRad,
                color: this.getTerritoryPaintColor(owner),
                team: owner.team
              });
            }
          }
          this.abilityRings.push({ x: proj.x, y: proj.y, radius: 16, maxRadius: Math.round(115 * powerMult * blastMult), color: '#F97316', alpha: 0.95, lineWidth: 7 });
          this.createDeathParticles(proj.x, proj.y, '#F97316');
          sound.playAbility('blast');
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateAbilityRings() {
    for (let i = this.abilityRings.length - 1; i >= 0; i--) {
      const r = this.abilityRings[i];
      r.radius += (r.maxRadius - r.radius) * 0.2 + 4;
      r.alpha -= 0.045;
      if (r.alpha <= 0 || r.radius >= r.maxRadius) {
        this.abilityRings.splice(i, 1);
      }
    }
  }
}
