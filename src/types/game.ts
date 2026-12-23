export type GameMode = 'ffa' | 'teams' | 'battle_royale' | 'duel' | 'bed_wars' | 'survival';

export type PlayModeType = 'solo' | 'local' | 'online';

export type LocalControlMode = 'touch_plus_pad' | 'all_pads';

export type OnlineGroupFormat = 'duo' | 'trio' | 'squad' | 'group';

export type TeamId = 'blue' | 'red' | 'yellow' | 'green';

export type ZoneSpeedSetting = 'relaxed' | 'normal' | 'fast' | 'turbo';
export type GameSpeedSetting = 'normal' | 'fast' | 'turbo';
export type LootDensitySetting = 'normal' | 'rich';

export interface BedState {
  team: TeamId;
  x: number;
  y: number;
  gx: number;
  gy: number;
  alive: boolean;
  brokenByName?: string;
  brokenByTeam?: TeamId;
  brokenAt?: number;
}

export interface BedBreakEvent {
  team: TeamId;
  killerName: string;
  killerTeam?: TeamId;
  timestamp: number;
}

export interface LocalPlayerConfig {
  id: number;
  name: string;
  skin: string;
  color: string;
  team: TeamId;
  abilityLevel?: number;
  heartLevel?: number;
  upgrades?: Partial<Record<string, number>>;
}

export interface LobbyRoomPlayer {
  id: string;
  name: string;
  color: string;
  skin: string;
  team?: TeamId;
  isAlive?: boolean;
  x?: number;
  y?: number;
  angle?: number;
  percentage?: number;
  kills?: number;
  lives?: number;
  speed?: number;
  invulnerable?: boolean;
  isHost?: boolean;
}

export interface RoomChatMessage {
  id: string;
  senderId: string;
  name: string;
  color: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface FriendEntry {
  id: string;
  code: string;
  name: string;
  skin?: string;
  color?: string;
  addedAt: number;
}

export interface RoomStatePayload {
  roomCode: string;
  hostId: string;
  mode: GameMode;
  cityId: string;
  botCount: number;
  showCarRoads: boolean;
  region: string;
  started: boolean;
  groupFormat: OnlineGroupFormat;
  maxPlayers: number;
  customBannedWords: string[];
  chatHistory: RoomChatMessage[];
  players: LobbyRoomPlayer[];
  teamsZone?: boolean;
  zoneTeams?: boolean;
  zoneSpeed?: ZoneSpeedSetting;
  gameSpeed?: GameSpeedSetting;
  startingHearts?: number;
  lootDensity?: LootDensitySetting;
  onlineContinueAfterDeath?: boolean;
}

export interface TeamConfig {
  id: TeamId;
  name: string;
  nameAr: string;
  color: string;
  lightColor: string;
  darkColor: string;
  trailColor: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface SafeZone {
  x: number;
  y: number;
  radius: number;
  targetRadius: number;
  shrinkSpeed: number;
  phase: number;
  maxPhase?: number;
  startRadius?: number;
  phaseStartTime?: number;
  durationSec?: number;
  nextShrinkTime: number;
}

export interface Player {
  id: number;
  name: string;
  isBot: boolean;
  isRemote?: boolean;
  onlineId?: string;
  isAlive: boolean;
  team?: TeamId;
  color: string;
  lightColor: string;
  darkColor: string;
  trailColor: string;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  angle: number;
  targetAngle: number;
  speed: number;
  baseSpeed: number;
  isBoosting: boolean;
  trail: Point[];
  territoryCount: number;
  percentage: number;
  kills: number;
  score: number;
  skin: string;
  // Bot AI specific (High-IQ Smart Decision Engine)
  aiTimer?: number;
  aiMode?: 'expand' | 'return' | 'attack' | 'flee';
  targetX?: number;
  targetY?: number;
  aiThreatId?: number;
  aiLoopPhase?: number;
  aiLoopDirection?: number; // 1 or -1 for turn direction
  aiMaxTrailLength?: number;
  aiReturnTarget?: Point;
  aiColoringStyle?: 'arc' | 'sweep' | 'triangle' | 'hook' | 'aggressive' | 'nibbler' | 'hunter';
  aiSubPhase?: number;
  aiPhaseTimer?: number;
  // Territory bounding box for ultra-fast smooth territory clearing
  minGX?: number;
  maxGX?: number;
  minGY?: number;
  maxGY?: number;
  // Lives and health system for duel mode & bot durability
  lives?: number;
  maxLives?: number;
  invulnerableUntil?: number;
  abilityCooldownUntil?: number;
  abilityActiveUntil?: number;
  slowedUntil?: number;
  stormTimer?: number;
  inStorm?: boolean;
  eliminatedByName?: string;
  loopOrigin?: Point;
  isMasterBot?: boolean;
  respawnTime?: number;
  remoteTargetX?: number;
  remoteTargetY?: number;
  remoteTargetAngle?: number;
  remoteLastUpdateAt?: number;
}

export interface AbilityProjectile {
  id: number;
  ownerId: number;
  kind: 'rocket' | 'shuriken';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  ttl: number;
  color: string;
}

export interface AbilityEffectRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
}

export interface KillNotification {
  id: string;
  killerName: string;
  victimName: string;
  killerColor: string;
  victimColor: string;
  timestamp: number;
}

export interface GameSettings {
  mode: GameMode;
  botCount: number;
  selectedTeam: TeamId;
  playerName: string;
  playerSkin: string;
  playerColor: string;
  soundEnabled: boolean;
  showMinimap: boolean;
  cityId?: string;
  showCarRoads?: boolean;
  playType?: PlayModeType;
  localPlayerCount?: number;
  localControlMode?: LocalControlMode;
  localPlayers?: LocalPlayerConfig[];
  isOnline?: boolean;
  roomCode?: string;
  serverRegion?: string;
  onlineGroupFormat?: OnlineGroupFormat;
  initialOnlinePlayers?: LobbyRoomPlayer[];
  abilityLevel?: number;
  heartLevel?: number;
  upgrades?: Partial<Record<string, number>>;
  activeSlot?: number;
  teamsZone?: boolean;
  zoneTeams?: boolean;
  zoneSpeed?: ZoneSpeedSetting;
  gameSpeed?: GameSpeedSetting;
  startingHearts?: number;
  lootDensity?: LootDensitySetting;
  matchSeed?: number;
  matchStartTime?: number;
  serverTimeOffsetMs?: number;
  onlineHostId?: string;
  onlineContinueAfterDeath?: boolean;
}

export interface MatchPodiumPlayer {
  rank: number;
  name: string;
  kills: number;
  percentage: number;
  color: string;
  isHuman?: boolean;
}

export interface LocalPlayerResult {
  id: number;
  name: string;
  color: string;
  skin: string;
  kills: number;
  percentage: number;
  rank: number;
  isAlive: boolean;
  coinsEarned?: number;
}

export interface MoneyPickup {
  id: number;
  x: number;
  y: number;
  value: number;
  kind: 'coin' | 'bag' | 'gem';
  radius: number;
  phase: number;
}

export interface HeartPickup {
  id: number;
  x: number;
  y: number;
  phase: number;
  radius: number;
}

export interface GameStats {
  kills: number;
  maxPercentage: number;
  timeAlive: number;
  territoryCaptured: number;
  rank: number;
  totalPlayers: number;
  coinsEarned?: number;
  seasonXpEarned?: number;
  winningTeam?: TeamId;
  isVictoryRoyale?: boolean;
  isDuelVictory?: boolean;
  isFfaVictory?: boolean;
  isTeamVictory?: boolean;
  isBedWarsVictory?: boolean;
  isSurvivalVictory?: boolean;
  survivalWave?: number;
  bedStates?: Record<TeamId, boolean>;
  isLocalMultiplayer?: boolean;
  localWinnerName?: string;
  localResults?: LocalPlayerResult[];
  isOnlineMatch?: boolean;
  isManualFinish?: boolean;
  teamScores?: Record<TeamId, { pct: string; count: number }>;
  podium?: MatchPodiumPlayer[];
  isZoneTeams?: boolean;
}

export interface OnlineRoomInfo {
  code: string;
  playerCount: number;
  maxPlayers: number;
  groupFormat?: OnlineGroupFormat;
  mode: GameMode;
  cityId?: string;
  region: string;
  started?: boolean;
  ping?: number;
}

export interface RemotePlayer {
  id: string;
  name: string;
  color: string;
  lightColor: string;
  darkColor: string;
  trailColor: string;
  x: number;
  y: number;
  angle: number;
  isBoosting: boolean;
  trail: Point[];
  percentage: number;
  kills: number;
  lives: number;
  skin: string;
  isAlive: boolean;
  ping: number;
  team?: TeamId;
}
