import { GameMode, GameSpeedSetting, HeartPickup, LobbyRoomPlayer, LootDensitySetting, MoneyPickup, OnlineGroupFormat, Point, RoomChatMessage, RoomStatePayload, SafeZone, TeamId, ZoneSpeedSetting } from '../types/game';

export type CaptureSyncPayload =
  | { kind: 'init'; cx: number; cy: number; r: number; color: string; team?: TeamId }
  | { kind: 'circle'; cx: number; cy: number; r: number; color: string; team?: TeamId }
  | { kind: 'poly'; poly: Point[]; color: string; team?: TeamId };

export interface RemotePosUpdate {
  id: string;
  name?: string;
  color?: string;
  skin?: string;
  team?: TeamId;
  x: number;
  y: number;
  angle: number;
  speed?: number;
  isBoosting: boolean;
  invulnerable?: boolean;
  slowed?: boolean;
  abilityActive?: boolean;
  trail: Point[];
  percentage: number;
  kills: number;
  lives?: number;
  isAlive?: boolean;
}

export interface RemoteCaptureEvent {
  id: string;
  kind: 'init' | 'circle' | 'poly';
  cx?: number;
  cy?: number;
  r?: number;
  poly?: Point[];
  color: string;
  team?: TeamId;
}

export interface RemoteHitEvent {
  attackerId: string;
  attackerName: string;
  attackerColor: string;
  reason: 'cut' | 'ability';
}

export interface RemoteEliminatedEvent {
  id: string;
  killerId?: string;
  killerOnlineId?: string;
  killerName?: string;
  killerColor?: string;
  reason: 'cut' | 'self';
}

export interface MatchStartedPayload {
  roomCode: string;
  hostId: string;
  mode: GameMode;
  cityId: string;
  botCount: number;
  showCarRoads: boolean;
  groupFormat?: OnlineGroupFormat;
  teamsZone?: boolean;
  zoneTeams?: boolean;
  zoneSpeed?: ZoneSpeedSetting;
  gameSpeed?: GameSpeedSetting;
  startingHearts?: number;
  lootDensity?: LootDensitySetting;
  onlineContinueAfterDeath?: boolean;
  matchSeed?: number;
  matchStartTime?: number;
  serverNow?: number;
  players: LobbyRoomPlayer[];
}

export interface RemoteBedBrokenEvent {
  team: TeamId;
  killerId?: string;
  killerName: string;
  killerTeam?: TeamId;
}

export interface RemoteRoundEndedEvent {
  reason?: string;
  winningTeam?: TeamId;
  winnerName?: string;
  winnerOnlineId?: string;
  isZoneTeams?: boolean;
  survivalWave?: number;
  allHumansOut?: boolean;
}

// Compact tuple: [botId, x, y, angleMilliRad, speed*10, flagsBitmask, lives, pct*100, flatTrailCoords?]
// flags: bit0=isAlive, bit1=isBoosting, bit2=invulnerable, bit3=slowed, bit4=abilityActive
export type CompactBotTuple = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number[]?
];

export interface BotCaptureEvent {
  botId: number;
  kind: 'circle' | 'poly' | 'init';
  cx?: number;
  cy?: number;
  r?: number;
  poly?: Point[];
  color: string;
  team?: TeamId;
}

export interface RemoteBotHitEvent {
  botId: number;
  attackerOnlineId: string;
  attackerName: string;
  attackerColor: string;
}

export interface RemoteBotEliminatedEvent {
  botId: number;
  killerId?: number;
  killerOnlineId?: string;
  killerName?: string;
  killerColor?: string;
  reason: 'cut' | 'self';
}

export interface RemoteBotRespawnedEvent {
  bot: {
    id: number;
    name: string;
    x: number;
    y: number;
    angle: number;
    lives: number;
    skin: string;
    color: string;
    lightColor: string;
    darkColor: string;
    trailColor: string;
    team?: TeamId;
  };
}

export interface RemotePickupSpawnEvent {
  kind: 'coin' | 'heart';
  items: (MoneyPickup | HeartPickup)[];
}

export interface RemotePickupCollectEvent {
  kind: 'coin' | 'heart';
  id: number;
}

export interface RemoteAbilityEvent {
  id: string;
  abilityKind: string;
  x: number;
  y: number;
  angle: number;
  powerMult: number;
  blastMult: number;
  abilityLevel: number;
  color: string;
  team?: TeamId;
}

export interface FullSyncSnapshotPayload {
  targetId?: string;
  serverNow?: number;
  gridRle: number[];
  beds?: Record<TeamId, { alive: boolean; brokenByName?: string; brokenByTeam?: TeamId }>;
  safeZone?: SafeZone;
  survivalWave?: number;
  nextSurvivalWaveAt?: number;
  coins: MoneyPickup[];
  hearts: HeartPickup[];
  bots: {
    id: number;
    x: number;
    y: number;
    angle: number;
    speed: number;
    isAlive: boolean;
    isBoosting: boolean;
    lives: number;
    percentage: number;
    kills: number;
    trail: Point[];
    color: string;
    lightColor: string;
    darkColor: string;
    trailColor: string;
    skin: string;
    name: string;
    team?: TeamId;
  }[];
  peers?: {
    onlineId: string;
    localId?: number;
    x: number;
    y: number;
    angle: number;
    isAlive: boolean;
    lives: number;
    kills: number;
    percentage: number;
    trail: Point[];
  }[];
}

export interface OnlineEventHandlers {
  onConnectionChange?: (connected: boolean) => void;
  onRoomState?: (state: RoomStatePayload, myId: string) => void;
  onMatchStarted?: (payload: MatchStartedPayload, myId: string) => void;
  onHostChanged?: (hostId: string) => void;
  onPlayerJoined?: (player: LobbyRoomPlayer) => void;
  onPlayerLeft?: (id: string) => void;
  onRemoteUpdate?: (upd: RemotePosUpdate) => void;
  onRemoteCapture?: (cap: RemoteCaptureEvent) => void;
  onRemoteHit?: (hit: RemoteHitEvent) => void;
  onRemoteEliminated?: (elim: RemoteEliminatedEvent) => void;
  onRemoteBedBroken?: (evt: RemoteBedBrokenEvent) => void;
  onRemoteRoundEnded?: (evt: RemoteRoundEndedEvent) => void;
  onRemoteBotsSync?: (bots: CompactBotTuple[], tick: number) => void;
  onRemoteBotCaptures?: (captures: BotCaptureEvent[]) => void;
  onRemoteBotHit?: (evt: RemoteBotHitEvent) => void;
  onRemoteBotEliminated?: (evt: RemoteBotEliminatedEvent) => void;
  onRemoteBotRespawned?: (evt: RemoteBotRespawnedEvent) => void;
  onRemotePickupSpawn?: (evt: RemotePickupSpawnEvent) => void;
  onRemotePickupCollect?: (evt: RemotePickupCollectEvent) => void;
  onRemoteAbility?: (evt: RemoteAbilityEvent) => void;
  onRequestFullSync?: (targetId: string) => void;
  onFullSyncSnapshot?: (snap: FullSyncSnapshotPayload) => void;
  onChatMessage?: (message: RoomChatMessage) => void;
  onChatRejected?: (reason: string) => void;
  onRoomError?: (message: string, code?: string) => void;
  onPong?: (pingMs: number) => void;
}

class OnlineMultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: OnlineEventHandlers = {};
  private pingTimer: number | null = null;
  private lastJoinPayload: Record<string, unknown> | null = null;
  public myId = '';
  public hostId = '';
  public serverTimeOffsetMs = 0;
  public roomState: RoomStatePayload | null = null;
  public chatMessages: RoomChatMessage[] = [];
  private hasPingSample = false;
  public isConnected = false;
  public pingMs = 24;

  // Brief transition buffer so packets arriving during StartMenu -> GameEngine mount are never dropped
  private pendingMatchQueue: { key: keyof OnlineEventHandlers; args: unknown[] }[] = [];

  public setHandlers(next: OnlineEventHandlers) {
    this.handlers = next;
  }

  public patchHandlers(partial: Partial<OnlineEventHandlers>) {
    this.handlers = { ...this.handlers, ...partial };
    this.flushPendingForInstalledHandlers();
  }

  public clearPendingMatchQueue() {
    this.pendingMatchQueue = [];
  }

  private dispatchOrQueue<K extends keyof OnlineEventHandlers>(key: K, ...args: unknown[]) {
    const fn = this.handlers[key] as ((...a: unknown[]) => void) | undefined;
    if (fn) {
      fn(...args);
    } else if (this.pendingMatchQueue.length < 180) {
      this.pendingMatchQueue.push({ key, args });
    }
  }

  private flushPendingForInstalledHandlers() {
    if (this.pendingMatchQueue.length === 0) return;
    const remaining: { key: keyof OnlineEventHandlers; args: unknown[] }[] = [];
    for (const item of this.pendingMatchQueue) {
      const fn = this.handlers[item.key] as ((...a: unknown[]) => void) | undefined;
      if (fn) {
        fn(...item.args);
      } else {
        remaining.push(item);
      }
    }
    this.pendingMatchQueue = remaining;
  }

  private updateServerTimeOffset(serverNow?: number) {
    if (typeof serverNow === 'number' && Number.isFinite(serverNow)) {
      const sampleOffset = serverNow - Date.now();
      this.serverTimeOffsetMs = this.serverTimeOffsetMs === 0
        ? sampleOffset
        : Math.round(this.serverTimeOffsetMs * 0.6 + sampleOffset * 0.4);
    }
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  public joinRoom(payload: {
    roomCode: string;
    name: string;
    color: string;
    skin: string;
    team?: TeamId;
    mode: GameMode;
    cityId: string;
    botCount: number;
    showCarRoads: boolean;
    region: string;
    groupFormat?: OnlineGroupFormat;
    maxPlayers?: number;
    customBannedWords?: string[];
    teamsZone?: boolean;
    zoneTeams?: boolean;
    zoneSpeed?: ZoneSpeedSetting;
    gameSpeed?: GameSpeedSetting;
    startingHearts?: number;
    lootDensity?: LootDensitySetting;
    onlineContinueAfterDeath?: boolean;
    x?: number;
    y?: number;
    lives?: number;
  }) {
    const cleanCode = payload.roomCode.trim().toUpperCase() || 'SAUDI-1';
    this.lastJoinPayload = { ...payload, roomCode: cleanCode, type: 'join_room' };

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(this.lastJoinPayload));
      return;
    }

    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return;
    }

    this.connectAndJoin();
  }

  private connectAndJoin() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    const socket = new WebSocket(this.getWsUrl());
    this.ws = socket;

    socket.onopen = () => {
      this.isConnected = true;
      this.handlers.onConnectionChange?.(true);
      if (this.lastJoinPayload) {
        socket.send(JSON.stringify(this.lastJoinPayload));
      }
      this.startPingLoop();
    };

    socket.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'joined_room') {
          this.myId = msg.playerId || this.myId;
          if (msg.hostId) this.hostId = msg.hostId;
        } else if (msg.type === 'room_state') {
          const st = msg as RoomStatePayload;
          this.roomState = st;
          if (st.hostId) this.hostId = st.hostId;
          if (Array.isArray(st.chatHistory)) {
            this.chatMessages = st.chatHistory;
          }
          this.handlers.onRoomState?.(st, this.myId);
          if (st.hostId) this.handlers.onHostChanged?.(st.hostId);
        } else if (msg.type === 'host_changed' && msg.hostId) {
          this.hostId = String(msg.hostId);
          if (this.roomState) {
            this.roomState = { ...this.roomState, hostId: this.hostId };
          }
          this.handlers.onHostChanged?.(this.hostId);
        } else if (msg.type === 'match_started') {
          const payload = msg as MatchStartedPayload;
          if (payload.hostId) this.hostId = payload.hostId;
          this.updateServerTimeOffset(payload.serverNow);
          this.pendingMatchQueue = [];
          this.handlers.onMatchStarted?.(payload, this.myId);
        } else if (msg.type === 'chat_message' && msg.message) {
          const chatMsg = msg.message as RoomChatMessage;
          if (!this.chatMessages.some(m => m.id === chatMsg.id)) {
            this.chatMessages = [...this.chatMessages.slice(-49), chatMsg];
          }
          this.handlers.onChatMessage?.(chatMsg);
        } else if (msg.type === 'chat_rejected') {
          this.handlers.onChatRejected?.(String(msg.reason || 'تم رفض الرسالة لمخالفة القوانين.'));
        } else if (msg.type === 'room_error') {
          this.handlers.onRoomError?.(String(msg.message || 'تعذر الانضمام للمجموعة'), msg.code ? String(msg.code) : undefined);
        } else if (msg.type === 'player_joined' && msg.player) {
          this.dispatchOrQueue('onPlayerJoined', msg.player as LobbyRoomPlayer);
        } else if (msg.type === 'player_left' && msg.id) {
          this.dispatchOrQueue('onPlayerLeft', String(msg.id));
        } else if (msg.type === 'remote_update' && msg.id) {
          this.dispatchOrQueue('onRemoteUpdate', msg as RemotePosUpdate);
        } else if (msg.type === 'remote_capture' && msg.id) {
          this.dispatchOrQueue('onRemoteCapture', msg as RemoteCaptureEvent);
        } else if (msg.type === 'remote_hit') {
          this.dispatchOrQueue('onRemoteHit', msg as RemoteHitEvent);
        } else if (msg.type === 'remote_eliminated' && msg.id) {
          this.dispatchOrQueue('onRemoteEliminated', msg as RemoteEliminatedEvent);
        } else if (msg.type === 'remote_bed_broken' && msg.team) {
          this.dispatchOrQueue('onRemoteBedBroken', msg as RemoteBedBrokenEvent);
        } else if (msg.type === 'round_ended') {
          this.dispatchOrQueue('onRemoteRoundEnded', msg as RemoteRoundEndedEvent);
        } else if (msg.type === 'remote_bots_sync' && Array.isArray(msg.bots)) {
          this.dispatchOrQueue('onRemoteBotsSync', msg.bots as CompactBotTuple[], Number(msg.tick || 0));
        } else if (msg.type === 'remote_bot_captures' && Array.isArray(msg.captures)) {
          this.dispatchOrQueue('onRemoteBotCaptures', msg.captures as BotCaptureEvent[]);
        } else if (msg.type === 'remote_bot_hit') {
          this.dispatchOrQueue('onRemoteBotHit', msg as RemoteBotHitEvent);
        } else if (msg.type === 'remote_bot_eliminated') {
          this.dispatchOrQueue('onRemoteBotEliminated', msg as RemoteBotEliminatedEvent);
        } else if (msg.type === 'remote_bot_respawned') {
          this.dispatchOrQueue('onRemoteBotRespawned', msg as RemoteBotRespawnedEvent);
        } else if (msg.type === 'remote_pickup_spawn') {
          this.dispatchOrQueue('onRemotePickupSpawn', msg as RemotePickupSpawnEvent);
        } else if (msg.type === 'remote_pickup_collect') {
          this.dispatchOrQueue('onRemotePickupCollect', msg as RemotePickupCollectEvent);
        } else if (msg.type === 'remote_ability') {
          this.dispatchOrQueue('onRemoteAbility', msg as RemoteAbilityEvent);
        } else if (msg.type === 'request_full_sync') {
          this.dispatchOrQueue('onRequestFullSync', String(msg.targetId || ''));
        } else if (msg.type === 'full_sync_snapshot') {
          this.updateServerTimeOffset(msg.serverNow);
          this.dispatchOrQueue('onFullSyncSnapshot', msg as FullSyncSnapshotPayload);
        } else if (msg.type === 'pong' && typeof msg.time === 'number') {
          const sample = Math.max(1, Math.min(999, Math.round(performance.now() - msg.time)));
          this.pingMs = this.hasPingSample
            ? Math.max(1, Math.round(this.pingMs * 0.45 + sample * 0.55))
            : sample;
          this.hasPingSample = true;
          if (typeof msg.srv === 'number') {
            this.updateServerTimeOffset(msg.srv + Math.round(sample * 0.5));
          }
          this.handlers.onPong?.(this.pingMs);
        }
      } catch {
        // Ignore malformed packet
      }
    };

    socket.onclose = () => {
      this.isConnected = false;
      this.hasPingSample = false;
      this.stopPingLoop();
      this.handlers.onConnectionChange?.(false);
    };

    socket.onerror = () => {
      this.isConnected = false;
      this.handlers.onConnectionChange?.(false);
    };
  }

  private startPingLoop() {
    this.stopPingLoop();
    this.send({ type: 'ping', time: performance.now() });
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN && this.ws.bufferedAmount < 8192) {
        this.send({ type: 'ping', time: performance.now() });
      }
    }, 1500);
  }

  private stopPingLoop() {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  public send(data: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  public updateLobbyPlayer(data: { name?: string; color?: string; skin?: string; team?: TeamId }) {
    this.send({ type: 'update_lobby_player', ...data });
  }

  public updateRoomSettings(data: {
    mode?: GameMode;
    cityId?: string;
    botCount?: number;
    showCarRoads?: boolean;
    groupFormat?: OnlineGroupFormat;
    maxPlayers?: number;
    teamsZone?: boolean;
    zoneTeams?: boolean;
    zoneSpeed?: ZoneSpeedSetting;
    gameSpeed?: GameSpeedSetting;
    startingHearts?: number;
    lootDensity?: LootDensitySetting;
    onlineContinueAfterDeath?: boolean;
  }) {
    this.send({ type: 'update_room_settings', ...data });
  }

  public updateBannedWords(words: string[]) {
    this.send({ type: 'update_banned_words', words });
  }

  public sendChat(text: string) {
    this.send({ type: 'chat', text });
  }

  public returnToLobby() {
    this.pendingMatchQueue = [];
    this.send({ type: 'return_to_lobby' });
  }

  public startMatch(data: {
    mode: GameMode;
    cityId: string;
    botCount: number;
    showCarRoads: boolean;
    groupFormat?: OnlineGroupFormat;
    maxPlayers?: number;
    teamsZone?: boolean;
    zoneTeams?: boolean;
    zoneSpeed?: ZoneSpeedSetting;
    gameSpeed?: GameSpeedSetting;
    startingHearts?: number;
    lootDensity?: LootDensitySetting;
    onlineContinueAfterDeath?: boolean;
  }) {
    this.pendingMatchQueue = [];
    this.send({ type: 'start_match', ...data });
  }

  public sendClientReady() {
    this.send({ type: 'client_ready' });
  }

  public sendFullSyncSnapshot(snapshot: FullSyncSnapshotPayload) {
    this.send({ type: 'full_sync_snapshot', ...snapshot });
  }

  public sendPosition(data: {
    x: number;
    y: number;
    angle: number;
    speed?: number;
    isBoosting: boolean;
    invulnerable?: boolean;
    slowed?: boolean;
    abilityActive?: boolean;
    trail: Point[];
    percentage: number;
    kills: number;
    lives: number;
    isAlive: boolean;
    name?: string;
    color?: string;
    skin?: string;
    team?: TeamId;
  }) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (this.ws.bufferedAmount > 24576) return;
    this.ws.send(JSON.stringify({ type: 'update_pos', ...data }));
  }

  public sendCapture(payload: CaptureSyncPayload) {
    this.send({ type: 'capture_area', ...payload });
  }

  public sendBotsSync(bots: CompactBotTuple[], tick: number) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (this.ws.bufferedAmount > 49152) return;
    this.ws.send(JSON.stringify({ type: 'bots_sync', bots, tick }));
  }

  public sendBotCaptures(captures: BotCaptureEvent[]) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || captures.length === 0) return;
    this.ws.send(JSON.stringify({ type: 'bot_captures', captures }));
  }

  public sendBotHit(botId: number, killerName: string, killerColor: string) {
    this.send({ type: 'bot_hit', botId, killerName, killerColor });
  }

  public sendBotEliminated(evt: RemoteBotEliminatedEvent) {
    this.send({ type: 'bot_eliminated', ...evt });
  }

  public sendBotRespawned(bot: RemoteBotRespawnedEvent['bot']) {
    this.send({ type: 'bot_respawned', bot });
  }

  public sendPickupSpawn(kind: 'coin' | 'heart', items: (MoneyPickup | HeartPickup)[]) {
    if (items.length === 0) return;
    this.send({ type: 'pickup_spawn', kind, items });
  }

  public sendPickupCollect(kind: 'coin' | 'heart', id: number) {
    this.send({ type: 'pickup_collect', kind, id });
  }

  public sendUseAbility(evt: Omit<RemoteAbilityEvent, 'id'>) {
    this.send({ type: 'use_ability', ...evt });
  }

  public sendPlayerHit(
    targetOnlineId: string,
    killerName: string,
    killerColor: string,
    reason: 'cut' | 'ability' = 'cut',
    isBotKiller: boolean = false
  ) {
    this.send({ type: 'player_hit', targetOnlineId, killerName, killerColor, reason, isBotKiller });
  }

  public sendEliminated(
    killerName: string,
    killerColor: string,
    reason: 'cut' | 'self' = 'cut',
    killerOnlineId?: string
  ) {
    this.send({ type: 'player_eliminated', killerName, killerColor, reason, killerOnlineId });
  }

  public sendBedBroken(team: TeamId, killerName: string, killerTeam?: TeamId) {
    this.send({ type: 'bed_broken', team, killerName, killerTeam });
  }

  public sendRoundEnded(evt: RemoteRoundEndedEvent) {
    this.send({ type: 'round_ended', ...evt });
  }

  public leaveRoom() {
    this.pendingMatchQueue = [];
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'leave_room' }));
    }
    this.roomState = null;
    this.chatMessages = [];
    this.lastJoinPayload = null;
    this.stopPingLoop();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.isConnected = false;
    this.myId = '';
    this.hostId = '';
  }
}

export const onlineClient = new OnlineMultiplayerClient();
