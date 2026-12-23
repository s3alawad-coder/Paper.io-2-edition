import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  FriendEntry,
  GameMode,
  GameSettings,
  GameSpeedSetting,
  LocalControlMode,
  LocalPlayerConfig,
  LootDensitySetting,
  OnlineGroupFormat,
  OnlineRoomInfo,
  PlayModeType,
  RoomChatMessage,
  RoomStatePayload,
  TeamId,
  ZoneSpeedSetting
} from '../types/game';
import { FFA_COLORS, getRandomColorTheme, SKIN_CATEGORIES, SkinCategory, SKINS, TEAMS } from '../utils/colors';
import { ALL_STAGES, CAR_ROADS_CITY, WORLD_COUNTRIES, WorldRegion, getCityThemeById } from '../utils/countries';
import { PWAInstallButton } from './PWAInstallButton';
import {
  Play,
  Users,
  Trophy,
  Sparkles,
  Volume2,
  VolumeX,
  Swords,
  ShieldAlert,
  Dices,
  Globe,
  Search,
  Car,
  Building2,
  Coins,
  Lock,
  Check,
  Gamepad2,
  Wifi,
  RefreshCw,
  Copy,
  LogOut,
  Crown,
  User,
  MessageSquare,
  UserPlus,
  Ban,
  Send,
  Trash2,
  SlidersHorizontal
} from 'lucide-react';
import { sound } from '../utils/audio';
import {
  CityBuildingId,
  DEFAULT_PLAYER_PROFILES,
  ExtraUpgradeId,
  PlayerProgress,
  TOTAL_MAX_UPGRADES,
  UpgradeCategoryTab,
  canClaimDailyReward,
  getAbilityCooldownMultiplier,
  getCityLevel,
  getDailyIncome,
  getTotalUpgradeCount,
  loadPlayerProfiles,
  loadSelectedPlayerSlot,
  savePlayerProfiles,
  saveSelectedPlayerSlot
} from '../utils/playerProgress';
import {
  CHAT_RULES_AR,
  DEFAULT_BANNED_WORDS,
  findBlockedWord,
  loadCustomBannedWords,
  saveCustomBannedWords
} from '../utils/chatModeration';
import {
  getOrCreateMyFriendCode,
  loadFriendsList,
  saveFriendsList
} from '../utils/socialStorage';
import { ShapePreview } from './ShapePreview';
import { CityUpgradeModal } from './CityUpgradeModal';
import { BattlePassModal } from './BattlePassModal';
import {
  BattlePassTrack,
  getClaimableRewardCount,
  getSeasonTier
} from '../utils/battlePass';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import { MatchStartedPayload, onlineClient } from '../game/onlineClient';
import heroBannerImg from '../assets/images/hero_banner_1795945814390.jpg';

interface StartMenuProps {
  settings: GameSettings;
  progress: PlayerProgress;
  allProgress?: PlayerProgress[];
  onSelectActiveSlot?: (slot: number) => void;
  onUnlockSkin: (skinId: string, price: number, playerSlot?: number) => boolean;
  onUnlockStage: (stageId: string, price: number, playerSlot?: number) => boolean;
  onUpgradeBuilding: (buildingId: CityBuildingId, playerSlot?: number) => void;
  onUpgradeAbility: (playerSlot?: number) => void;
  onUpgradeHeart: (playerSlot?: number) => void;
  onUpgradeExtra: (upgradeId: ExtraUpgradeId, playerSlot?: number) => void;
  onClaimDaily: (playerSlot?: number) => number;
  onUnlockSeasonPremium?: (playerSlot?: number) => boolean;
  onClaimSeasonReward?: (tier: number, track: BattlePassTrack, playerSlot?: number) => boolean;
  onClaimAllSeasonRewards?: (playerSlot?: number) => number;
  onStart: (settings: GameSettings) => void;
}

type StageFilterTab = 'all' | 'small' | 'themed' | 'unlocked' | WorldRegion;

const STAGE_FILTER_TABS: { id: StageFilterTab; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'small', label: 'مراحل صغيرة ⚡' },
  { id: 'themed', label: 'مراحل مميزة 🎨' },
  { id: 'unlocked', label: 'المفتوحة ✓' },
  { id: 'arab', label: 'العالم العربي' },
  { id: 'asia', label: 'آسيا' },
  { id: 'europe', label: 'أوروبا' },
  { id: 'americas', label: 'الأمريكتين' },
  { id: 'africa', label: 'أفريقيا' }
];

const DEFAULT_LOCAL_PLAYERS: LocalPlayerConfig[] = DEFAULT_PLAYER_PROFILES;

const ONLINE_GROUP_FORMATS: {
  id: OnlineGroupFormat;
  label: string;
  sub: string;
  maxPlayers: number;
  icon: string;
}[] = [
  { id: 'duo', label: 'ثنائي (ديوان)', sub: '2 لاعبين فقط', maxPlayers: 2, icon: '👥' },
  { id: 'trio', label: 'ثلاثي', sub: '3 لاعبين', maxPlayers: 3, icon: '🔺' },
  { id: 'squad', label: 'رباعي', sub: '4 لاعبين', maxPlayers: 4, icon: '🛡️' },
  { id: 'group', label: 'جماعي مع الأصدقاء', sub: 'حتى 16 لاعب', maxPlayers: 16, icon: '🌐' }
];

function formatGroupBadge(fmt?: OnlineGroupFormat): string {
  switch (fmt) {
    case 'duo': return 'ثنائي';
    case 'trio': return 'ثلاثي';
    case 'squad': return 'رباعي';
    default: return 'جماعي';
  }
}

const polygonToSvgPoints = (polygon: [number, number][]): string =>
  polygon.map(([x, y]) => `${(8 + x * 84).toFixed(1)},${(8 + y * 84).toFixed(1)}`).join(' ');

function readConnectedGamepads(): { index: number; id: string }[] {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
  const list: { index: number; id: string }[] = [];
  const pads = navigator.getGamepads();
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (pad && pad.connected && (pad.axes.length >= 2 || pad.buttons.length >= 1)) {
      list.push({ index: pad.index, id: pad.id || `Gamepad ${pad.index + 1}` });
    }
  }
  return list;
}

function generateRandomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ARAB-${suffix}`;
}

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[^0-9]/g, '');
}

export const StartMenu: React.FC<StartMenuProps> = ({
  settings,
  progress,
  allProgress,
  onSelectActiveSlot,
  onUnlockSkin,
  onUnlockStage,
  onUpgradeBuilding,
  onUpgradeAbility,
  onUpgradeHeart,
  onUpgradeExtra,
  onClaimDaily,
  onUnlockSeasonPremium,
  onClaimSeasonReward,
  onClaimAllSeasonRewards,
  onStart
}) => {
  const [playType, setPlayType] = useState<PlayModeType>(
    settings.playType || (settings.isOnline ? 'online' : (settings.localPlayerCount || 1) > 1 ? 'local' : 'solo')
  );
  const [mode, setMode] = useState<GameMode>(settings.mode);
  const [botCount, setBotCount] = useState<number>(settings.botCount);
  const [botCountText, setBotCountText] = useState<string>(String(settings.botCount));
  const [cityId, setCityId] = useState<string>(settings.cityId || 'all');
  const [showCarRoads, setShowCarRoads] = useState<boolean>(settings.showCarRoads ?? (settings.cityId === 'city_roads'));
  const [stageFilter, setStageFilter] = useState<StageFilterTab>('all');
  const [cityQuery, setCityQuery] = useState<string>('');
  const [skinCategoryFilter, setSkinCategoryFilter] = useState<'all' | SkinCategory>('all');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(sound.isEnabled());
  const [teamsZone, setTeamsZone] = useState<boolean>(settings.teamsZone ?? false);
  const [zoneTeams, setZoneTeams] = useState<boolean>(settings.zoneTeams ?? false);
  const [zoneSpeed, setZoneSpeed] = useState<ZoneSpeedSetting>(settings.zoneSpeed ?? 'normal');
  const [gameSpeed, setGameSpeed] = useState<GameSpeedSetting>(settings.gameSpeed ?? 'normal');
  const [startingHearts, setStartingHearts] = useState<number>(settings.startingHearts ?? 1);
  const [lootDensity, setLootDensity] = useState<LootDensitySetting>(settings.lootDensity ?? 'normal');
  const [onlineContinueAfterDeath, setOnlineContinueAfterDeath] = useState<boolean>(settings.onlineContinueAfterDeath ?? true);

  // Solo / Online selected player profile slot (0..3 => Player 1..4)
  const [selectedSoloSlot, setSelectedSoloSlot] = useState<number>(
    () => Math.max(0, Math.min(3, settings.activeSlot ?? loadSelectedPlayerSlot()))
  );

  const selectSoloSlot = useCallback((idx: number) => {
    const safe = Math.max(0, Math.min(3, idx));
    setSelectedSoloSlot(safe);
    setModalSlot(safe);
    saveSelectedPlayerSlot(safe);
    onSelectActiveSlot?.(safe);
  }, [onSelectActiveSlot]);

  // Local Split-Screen State (2..4 players) & Shared Persistent Player Profiles (1..4)
  const initialLocalCount = settings.localPlayerCount && settings.localPlayerCount >= 2 ? settings.localPlayerCount : 2;
  const [localPlayerCount, setLocalPlayerCount] = useState<number>(initialLocalCount);
  const [localPlayerCountText, setLocalPlayerCountText] = useState<string>(String(initialLocalCount));
  const [localControlMode, setLocalControlMode] = useState<LocalControlMode>(
    settings.localControlMode || ((settings.localPlayerCount || 2) === 2 ? 'touch_plus_pad' : 'all_pads')
  );
  const [localConfigs, setLocalConfigs] = useState<LocalPlayerConfig[]>(() => {
    const saved = loadPlayerProfiles();
    if (settings.localPlayers && settings.localPlayers.length >= 2) {
      return saved.map((prof, idx) => settings.localPlayers![idx] || prof);
    }
    return saved;
  });
  const [editingLocalSlot, setEditingLocalSlot] = useState<number>(0);
  const [connectedPads, setConnectedPads] = useState<{ index: number; id: string }[]>(() => readConnectedGamepads());
  const [padWarning, setPadWarning] = useState<string | null>(null);

  useEffect(() => {
    savePlayerProfiles(localConfigs);
  }, [localConfigs]);

  const activeSlotIndex = playType === 'local' ? editingLocalSlot : selectedSoloSlot;
  const activeLocalSlot = localConfigs[activeSlotIndex] || localConfigs[0] || DEFAULT_LOCAL_PLAYERS[0];
  const activeName = activeLocalSlot.name;
  const activeSkin = activeLocalSlot.skin;
  const activeTeam = activeLocalSlot.team;
  const isTeamBased = mode === 'teams' || mode === 'bed_wars' || (mode === 'battle_royale' && zoneTeams);
  const activeColor = isTeamBased ? TEAMS[activeTeam].color : activeLocalSlot.color;
  const activeProgress = (allProgress && allProgress[activeSlotIndex]) || progress;

  // Online Multiplayer State (group persists across matches until explicitly left)
  const [roomCode, setRoomCode] = useState<string>(onlineClient.roomState?.roomCode || settings.roomCode || 'SAUDI-1');
  const [serverRegion, setServerRegion] = useState<string>(settings.serverRegion || 'me');
  const [groupFormat, setGroupFormat] = useState<OnlineGroupFormat>(
    onlineClient.roomState?.groupFormat || settings.onlineGroupFormat || 'duo'
  );
  const initialOnlineMax = onlineClient.roomState?.maxPlayers || (
    (onlineClient.roomState?.groupFormat || settings.onlineGroupFormat || 'duo') === 'duo'
      ? 2
      : (onlineClient.roomState?.groupFormat || settings.onlineGroupFormat) === 'trio'
      ? 3
      : (onlineClient.roomState?.groupFormat || settings.onlineGroupFormat) === 'squad'
      ? 4
      : 16
  );
  const [onlineMaxPlayers, setOnlineMaxPlayers] = useState<number>(initialOnlineMax);
  const [onlineMaxPlayersText, setOnlineMaxPlayersText] = useState<string>(String(initialOnlineMax));
  const [onlineRooms, setOnlineRooms] = useState<OnlineRoomInfo[]>([]);
  const [activeOnlineClients, setActiveOnlineClients] = useState<number>(0);
  const [roomsLoading, setRoomsLoading] = useState<boolean>(false);
  const [roomState, setRoomState] = useState<RoomStatePayload | null>(onlineClient.roomState);
  const [myOnlineId, setMyOnlineId] = useState<string>(onlineClient.myId);
  const [isOnlineConnected, setIsOnlineConnected] = useState<boolean>(onlineClient.isConnected);
  const [onlinePing, setOnlinePing] = useState<number>(onlineClient.pingMs);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  // Friends & Moderated Room Chat State
  const [myFriendCode] = useState<string>(() => getOrCreateMyFriendCode());
  const [friends, setFriends] = useState<FriendEntry[]>(() => loadFriendsList());
  const [friendNameInput, setFriendNameInput] = useState<string>('');
  const [friendCodeInput, setFriendCodeInput] = useState<string>('');
  const [friendNotice, setFriendNotice] = useState<string | null>(null);
  const [copiedFriendCode, setCopiedFriendCode] = useState<boolean>(false);
  const [customBannedWords, setCustomBannedWords] = useState<string[]>(() => loadCustomBannedWords());
  const [newBannedWordInput, setNewBannedWordInput] = useState<string>('');
  const [showBannedWordsEditor, setShowBannedWordsEditor] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>(() => onlineClient.chatMessages || []);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatError, setChatError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveFriendsList(friends);
  }, [friends]);

  useEffect(() => {
    saveCustomBannedWords(customBannedWords);
  }, [customBannedWords]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chatMessages.length]);

  const [showCityModal, setShowCityModal] = useState<boolean>(false);
  const [showBattlePassModal, setShowBattlePassModal] = useState<boolean>(false);
  const [modalTab, setModalTab] = useState<UpgradeCategoryTab>('city');
  const [modalSlot, setModalSlot] = useState<number>(0);
  const [skinNotice, setSkinNotice] = useState<string | null>(null);
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  // Poll Gamepads for live local split-screen validation
  useEffect(() => {
    const syncPads = () => setConnectedPads(readConnectedGamepads());
    syncPads();
    window.addEventListener('gamepadconnected', syncPads);
    window.addEventListener('gamepaddisconnected', syncPads);
    const timer = window.setInterval(syncPads, 300);
    return () => {
      window.removeEventListener('gamepadconnected', syncPads);
      window.removeEventListener('gamepaddisconnected', syncPads);
      clearInterval(timer);
    };
  }, []);

  const twoPlayerPrefRef = useRef<LocalControlMode>(
    settings.localPlayerCount === 2 && settings.localControlMode
      ? settings.localControlMode
      : 'touch_plus_pad'
  );

  // Keep localControlMode locked to 'all_pads' when 3 or 4 players are chosen,
  // and restore 2P touch_plus_pad preference when returning to 2 players
  useEffect(() => {
    if (localPlayerCount >= 3) {
      if (localControlMode !== 'all_pads') {
        setLocalControlMode('all_pads');
      }
    } else if (localPlayerCount === 2) {
      setLocalControlMode(twoPlayerPrefRef.current);
    }
  }, [localPlayerCount]);

  // Prevent Duel 1v1 mode when playing Local Split-Screen or Online Multiplayer
  useEffect(() => {
    if (playType !== 'solo' && mode === 'duel') {
      setMode('ffa');
    }
  }, [playType, mode]);

  const requiredPadsForLocal =
    playType !== 'local'
      ? 0
      : localPlayerCount >= 3
      ? localPlayerCount
      : localControlMode === 'all_pads'
      ? 2
      : 1;

  const isLocalPadRequirementMet = connectedPads.length >= requiredPadsForLocal;

  const fetchOnlineRooms = useCallback(() => {
    setRoomsLoading(true);
    Promise.all([
      fetch('/api/online/rooms').then(r => r.json()).catch(() => null),
      fetch('/api/online/status').then(r => r.json()).catch(() => null)
    ])
      .then(([roomsData, statusData]) => {
        if (Array.isArray(roomsData)) {
          setOnlineRooms(roomsData);
        } else if (roomsData && Array.isArray(roomsData.rooms)) {
          setOnlineRooms(roomsData.rooms);
        }
        if (statusData) {
          const count = typeof statusData.onlinePlayers === 'number'
            ? statusData.onlinePlayers
            : typeof statusData.activeClients === 'number'
            ? statusData.activeClients
            : 0;
          setActiveOnlineClients(count);
        }
      })
      .finally(() => setRoomsLoading(false));
  }, []);

  useEffect(() => {
    fetchOnlineRooms();
    if (playType === 'online') {
      const id = window.setInterval(fetchOnlineRooms, 4500);
      return () => clearInterval(id);
    }
  }, [playType, fetchOnlineRooms]);

  // Wire OnlineMultiplayerClient callbacks while in StartMenu
  const latestLaunchRef = useRef({
    activeName,
    activeSkin,
    activeColor,
    activeTeam,
    activeSlotIndex,
    activeProgress,
    localConfigs,
    soundEnabled,
    teamsZone,
    zoneTeams,
    zoneSpeed,
    gameSpeed,
    startingHearts,
    lootDensity,
    onlineContinueAfterDeath,
    serverRegion,
    groupFormat,
    onStart
  });
  latestLaunchRef.current = {
    activeName,
    activeSkin,
    activeColor,
    activeTeam,
    activeSlotIndex,
    activeProgress,
    localConfigs,
    soundEnabled,
    teamsZone,
    zoneTeams,
    zoneSpeed,
    gameSpeed,
    startingHearts,
    lootDensity,
    onlineContinueAfterDeath,
    serverRegion,
    groupFormat,
    onStart
  };

  useEffect(() => {
    onlineClient.setHandlers({
      onConnectionChange: (connected) => {
        setIsOnlineConnected(connected);
        if (!connected) {
          setRoomState(null);
        }
      },
      onRoomState: (state, id) => {
        setRoomState(state);
        setOnlineError(null);
        if (id) setMyOnlineId(id);
        if (Array.isArray(state.chatHistory)) {
          setChatMessages(state.chatHistory);
        }
        if (state.groupFormat) {
          setGroupFormat(state.groupFormat);
        }
        if (typeof state.maxPlayers === 'number') {
          setOnlineMaxPlayers(state.maxPlayers);
          setOnlineMaxPlayersText(String(state.maxPlayers));
        }
        // Sync non-host preview settings from room host
        if (id && state.hostId !== id) {
          setMode(state.mode);
          setCityId(state.cityId);
          setBotCount(state.botCount);
          setBotCountText(String(state.botCount));
          setShowCarRoads(state.showCarRoads);
          if (typeof state.teamsZone === 'boolean') setTeamsZone(state.teamsZone);
          if (typeof state.zoneTeams === 'boolean') setZoneTeams(state.zoneTeams);
          if (state.zoneSpeed) setZoneSpeed(state.zoneSpeed);
          if (state.gameSpeed) setGameSpeed(state.gameSpeed);
          if (typeof state.startingHearts === 'number') setStartingHearts(state.startingHearts);
          if (state.lootDensity) setLootDensity(state.lootDensity);
          if (typeof state.onlineContinueAfterDeath === 'boolean') setOnlineContinueAfterDeath(state.onlineContinueAfterDeath);
        }
      },
      onChatMessage: (msg) => {
        setChatMessages(prev => (prev.some(m => m.id === msg.id) ? prev : [...prev.slice(-49), msg]));
      },
      onChatRejected: (reason) => {
        sound.playHit();
        setChatError(reason);
      },
      onRoomError: (message) => {
        sound.playHit();
        setOnlineError(message);
      },
      onPong: (ms) => setOnlinePing(ms),
      onMatchStarted: (payload: MatchStartedPayload) => {
        const snap = latestLaunchRef.current;
        const resolvedTeam = snap.activeTeam;
        const matchIsTeam =
          payload.mode === 'teams' ||
          payload.mode === 'bed_wars' ||
          (payload.mode === 'battle_royale' && Boolean(payload.zoneTeams ?? snap.zoneTeams));
        sound.playUpgrade();
        snap.onStart({
          mode: payload.mode,
          botCount: payload.botCount,
          selectedTeam: resolvedTeam,
          playerName: snap.activeName.trim() || `لاعب ${snap.activeSlotIndex + 1}`,
          playerSkin: snap.activeSkin,
          playerColor: matchIsTeam ? TEAMS[resolvedTeam].color : snap.activeColor,
          soundEnabled: snap.soundEnabled,
          showMinimap: true,
          cityId: payload.cityId,
          showCarRoads: payload.showCarRoads,
          playType: 'online',
          isOnline: true,
          roomCode: payload.roomCode,
          serverRegion: snap.serverRegion,
          onlineGroupFormat: payload.groupFormat || snap.groupFormat,
          initialOnlinePlayers: payload.players,
          activeSlot: snap.activeSlotIndex,
          localPlayers: snap.localConfigs,
          abilityLevel: snap.activeProgress.abilityLevel,
          heartLevel: snap.activeProgress.heartLevel,
          upgrades: snap.activeProgress.upgrades,
          teamsZone: payload.teamsZone ?? snap.teamsZone,
          zoneTeams: payload.zoneTeams ?? snap.zoneTeams,
          zoneSpeed: payload.zoneSpeed ?? snap.zoneSpeed,
          gameSpeed: payload.gameSpeed ?? snap.gameSpeed,
          startingHearts: payload.startingHearts ?? snap.startingHearts,
          lootDensity: payload.lootDensity ?? snap.lootDensity,
          onlineContinueAfterDeath: payload.onlineContinueAfterDeath ?? snap.onlineContinueAfterDeath,
          matchSeed: payload.matchSeed,
          matchStartTime: payload.matchStartTime,
          serverTimeOffsetMs: onlineClient.serverTimeOffsetMs,
          onlineHostId: payload.hostId
        });
      }
    });
    return () => {
      onlineClient.patchHandlers({
        onConnectionChange: undefined,
        onRoomState: undefined,
        onChatMessage: undefined,
        onChatRejected: undefined,
        onRoomError: undefined,
        onPong: undefined,
        onMatchStarted: undefined
      });
    };
  }, []);

  const isOnlineHost = Boolean(roomState && myOnlineId && roomState.hostId === myOnlineId);

  const joinOnlineRoom = useCallback((overrideCode?: string) => {
    const cleanCode = (overrideCode ?? roomCode).trim().toUpperCase() || 'SAUDI-1';
    setRoomCode(cleanCode);
    setOnlineError(null);
    sound.playClick();
    const effectiveMode: GameMode = mode === 'duel' ? 'ffa' : mode;
    const joinIsTeam =
      effectiveMode === 'teams' ||
      effectiveMode === 'bed_wars' ||
      (effectiveMode === 'battle_royale' && zoneTeams);
    onlineClient.joinRoom({
      roomCode: cleanCode,
      name: activeName.trim() || `لاعب ${activeSlotIndex + 1}`,
      color: joinIsTeam ? TEAMS[activeTeam].color : activeColor,
      skin: activeSkin,
      team: activeTeam,
      mode: effectiveMode,
      cityId,
      botCount,
      showCarRoads,
      region: serverRegion,
      groupFormat,
      maxPlayers: onlineMaxPlayers,
      customBannedWords,
      teamsZone,
      zoneTeams,
      zoneSpeed,
      gameSpeed,
      startingHearts,
      lootDensity,
      onlineContinueAfterDeath
    });
    setTimeout(fetchOnlineRooms, 350);
  }, [roomCode, mode, activeName, activeSlotIndex, activeTeam, activeColor, activeSkin, cityId, botCount, showCarRoads, serverRegion, groupFormat, onlineMaxPlayers, customBannedWords, teamsZone, zoneTeams, zoneSpeed, gameSpeed, startingHearts, lootDensity, onlineContinueAfterDeath, fetchOnlineRooms]);

  const leaveOnlineRoom = useCallback(() => {
    sound.playClick();
    onlineClient.leaveRoom();
    setRoomState(null);
    setChatMessages([]);
    setChatError(null);
    setOnlineError(null);
    setIsOnlineConnected(false);
    setTimeout(fetchOnlineRooms, 250);
  }, [fetchOnlineRooms]);

  const isInOnlineRoom = Boolean(roomState);

  const activeBlockedWords = useMemo(() => {
    return Array.from(new Set([...(roomState?.customBannedWords || []), ...customBannedWords]));
  }, [roomState?.customBannedWords, customBannedWords]);

  const handleAddFriend = useCallback((name: string, code?: string, skin?: string, color?: string) => {
    const cleanName = name.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 18);
    if (!cleanName) {
      sound.playHit();
      setFriendNotice('اكتب اسم الصديق أولاً');
      return;
    }
    const cleanCode = (code || '').trim().toUpperCase() || `PIO-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const alreadyExists = friends.some(
      f => f.code === cleanCode || f.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (alreadyExists) {
      sound.playClick();
      setFriendNotice(`"${cleanName}" موجود بالفعل في قائمة أصدقائك ✓`);
      return;
    }
    sound.playUpgrade();
    setFriends(prev => [
      {
        id: 'fr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        code: cleanCode,
        name: cleanName,
        skin,
        color,
        addedAt: Date.now()
      },
      ...prev
    ]);
    setFriendNameInput('');
    setFriendCodeInput('');
    setFriendNotice(`تمت إضافة "${cleanName}" إلى قائمة الأصدقاء!`);
    setTimeout(() => setFriendNotice(null), 2600);
  }, [friends]);

  const handleRemoveFriend = useCallback((friendId: string) => {
    sound.playClick();
    setFriends(prev => prev.filter(f => f.id !== friendId));
  }, []);

  const handleSendChat = useCallback(() => {
    const clean = chatInput.replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (!clean) return;
    const blocked = findBlockedWord(clean, activeBlockedWords);
    if (blocked) {
      sound.playHit();
      setChatError(`🚫 ممنوع السب أو الشتم! الكلمة المخالفة: "${blocked}" — التزم بقوانين المجموعة.`);
      return;
    }
    setChatError(null);
    sound.playClick();
    onlineClient.sendChat(clean);
    setChatInput('');
  }, [chatInput, activeBlockedWords]);

  const handleAddBannedWord = useCallback(() => {
    const clean = newBannedWordInput.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 30);
    if (clean.length < 2) return;
    if (customBannedWords.includes(clean)) {
      setNewBannedWordInput('');
      return;
    }
    sound.playClick();
    const next = [...customBannedWords, clean].slice(0, 60);
    setCustomBannedWords(next);
    setNewBannedWordInput('');
    if (isOnlineHost && roomState) {
      onlineClient.updateBannedWords(next);
    }
  }, [newBannedWordInput, customBannedWords, isOnlineHost, roomState]);

  const handleRemoveBannedWord = useCallback((word: string) => {
    sound.playClick();
    const next = customBannedWords.filter(w => w !== word);
    setCustomBannedWords(next);
    if (isOnlineHost && roomState) {
      onlineClient.updateBannedWords(next);
    }
  }, [customBannedWords, isOnlineHost, roomState]);

  // Sync lobby player customizations if already inside an online room (do NOT depend on roomState object to prevent feedback loop!)
  useEffect(() => {
    if (playType === 'online' && isInOnlineRoom) {
      onlineClient.updateLobbyPlayer({
        name: activeName.trim() || `لاعب ${activeSlotIndex + 1}`,
        color: isTeamBased ? TEAMS[activeTeam].color : activeColor,
        skin: activeSkin,
        team: activeTeam
      });
    }
  }, [playType, isInOnlineRoom, activeName, activeSlotIndex, activeColor, activeSkin, activeTeam, mode, isTeamBased]);

  // Sync host room settings if host changes map/mode/bots/groupFormat/mode-settings while in lobby
  useEffect(() => {
    if (playType === 'online' && isOnlineHost) {
      const effectiveMode: GameMode = mode === 'duel' ? 'ffa' : mode;
      onlineClient.updateRoomSettings({
        mode: effectiveMode,
        cityId,
        botCount,
        showCarRoads,
        groupFormat,
        maxPlayers: onlineMaxPlayers,
        teamsZone,
        zoneTeams,
        zoneSpeed,
        gameSpeed,
        startingHearts,
        lootDensity,
        onlineContinueAfterDeath
      });
    }
  }, [playType, isOnlineHost, mode, cityId, botCount, showCarRoads, groupFormat, onlineMaxPlayers, teamsZone, zoneTeams, zoneSpeed, gameSpeed, startingHearts, lootDensity, onlineContinueAfterDeath]);

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim();
    return ALL_STAGES.filter(c => {
      if (stageFilter === 'small') {
        if (c.stageCategory !== 'small' && !(c.sizeScale !== undefined && c.sizeScale < 0.75)) return false;
      } else if (stageFilter === 'themed') {
        if (c.stageCategory !== 'themed') return false;
      } else if (stageFilter === 'unlocked') {
        const price = c.price || 0;
        if (price > 0 && !(activeProgress.unlockedStages || []).includes(c.id)) return false;
      } else if (stageFilter !== 'all') {
        if (c.region !== stageFilter) return false;
      }
      if (q && !c.countryAr.includes(q) && !c.cityAr.includes(q)) return false;
      return true;
    });
  }, [stageFilter, cityQuery, activeProgress.unlockedStages]);

  const filteredSkins = useMemo(() => {
    if (skinCategoryFilter === 'all') return SKINS;
    return SKINS.filter(s => s.category === skinCategoryFilter);
  }, [skinCategoryFilter]);

  const selectedCity = useMemo(() => getCityThemeById(cityId), [cityId]);

  // If the user switches to a player slot that has not bought the current paid stage, revert to Open Arena ('all')
  useEffect(() => {
    if (playType === 'online' && isInOnlineRoom && !isOnlineHost) return;
    if (
      selectedCity?.price &&
      selectedCity.price > 0 &&
      !(activeProgress.unlockedStages || []).includes(selectedCity.id)
    ) {
      setCityId('all');
    }
  }, [selectedCity, activeProgress.unlockedStages, playType, isInOnlineRoom, isOnlineHost]);

  const updateLocalSlot = (slotIdx: number, patch: Partial<LocalPlayerConfig>) => {
    setLocalConfigs(prev =>
      prev.map((cfg, i) => (i === slotIdx ? { ...cfg, ...patch } : cfg))
    );
  };

  const handleStartGame = useCallback(() => {
    if (playType === 'local') {
      const currentPads = readConnectedGamepads();
      setConnectedPads(currentPads);
      const req = localPlayerCount >= 3 ? localPlayerCount : localControlMode === 'all_pads' ? 2 : 1;
      if (currentPads.length < req) {
        sound.playHit();
        setPadWarning(
          localPlayerCount >= 3
            ? `يجب توصيل ${localPlayerCount} وحدات تحكم للعب بـ ${localPlayerCount} لاعبين أوف لاين (المتصل الآن: ${currentPads.length})`
            : localControlMode === 'all_pads'
            ? `يجب توصيل وحدتي تحكم (المتصل الآن: ${currentPads.length})`
            : 'يرجى توصيل وحدة تحكم واحدة للاعب الثاني (اللاعب الأول باللمس، والثاني بوحدة تحكم)'
        );
        return;
      }
      setPadWarning(null);
      sound.playClick();
      const activeLocals = localConfigs.slice(0, localPlayerCount).map((c, idx) => {
        const slotProg = (allProgress && allProgress[idx]) || progress;
        return {
          ...c,
          id: idx + 1,
          name: c.name.trim() || `لاعب ${idx + 1}`,
          color: isTeamBased ? TEAMS[c.team].color : c.color,
          abilityLevel: slotProg.abilityLevel || 0,
          heartLevel: slotProg.heartLevel || 0,
          upgrades: slotProg.upgrades
        };
      });
      onStart({
        mode: mode === 'duel' ? 'ffa' : mode,
        botCount,
        selectedTeam: activeLocals[0].team,
        playerName: activeLocals[0].name,
        playerSkin: activeLocals[0].skin,
        playerColor: activeLocals[0].color,
        soundEnabled,
        showMinimap: true,
        cityId,
        showCarRoads,
        playType: 'local',
        localPlayerCount,
        localControlMode: localPlayerCount >= 3 ? 'all_pads' : localControlMode,
        localPlayers: activeLocals,
        isOnline: false,
        abilityLevel: activeLocals[0].abilityLevel,
        heartLevel: activeLocals[0].heartLevel,
        upgrades: activeLocals[0].upgrades,
        teamsZone,
        zoneTeams,
        zoneSpeed,
        gameSpeed,
        startingHearts,
        lootDensity
      });
      return;
    }

    if (playType === 'online') {
      if (!roomState) {
        joinOnlineRoom();
        return;
      }
      if (isOnlineHost) {
        sound.playClick();
        onlineClient.startMatch({
          mode: mode === 'duel' ? 'ffa' : mode,
          cityId,
          botCount,
          showCarRoads,
          groupFormat,
          maxPlayers: onlineMaxPlayers,
          teamsZone,
          zoneTeams,
          zoneSpeed,
          gameSpeed,
          startingHearts,
          lootDensity,
          onlineContinueAfterDeath
        });
      } else if (roomState.started) {
        // Late join into already running match
        sound.playClick();
        const roomIsTeam =
          roomState.mode === 'teams' ||
          roomState.mode === 'bed_wars' ||
          (roomState.mode === 'battle_royale' && Boolean(roomState.zoneTeams ?? zoneTeams));
        onStart({
          mode: roomState.mode,
          botCount: roomState.botCount,
          selectedTeam: activeTeam,
          playerName: activeName.trim() || `لاعب ${selectedSoloSlot + 1}`,
          playerSkin: activeSkin,
          playerColor: roomIsTeam ? TEAMS[activeTeam].color : activeLocalSlot.color,
          soundEnabled,
          showMinimap: true,
          cityId: roomState.cityId,
          showCarRoads: roomState.showCarRoads,
          playType: 'online',
          isOnline: true,
          roomCode: roomState.roomCode,
          serverRegion,
          onlineGroupFormat: roomState.groupFormat || groupFormat,
          initialOnlinePlayers: roomState.players,
          activeSlot: selectedSoloSlot,
          localPlayers: localConfigs,
          abilityLevel: activeProgress.abilityLevel,
          heartLevel: activeProgress.heartLevel,
          upgrades: activeProgress.upgrades,
          teamsZone: roomState.teamsZone ?? teamsZone,
          zoneTeams: roomState.zoneTeams ?? zoneTeams,
          zoneSpeed: roomState.zoneSpeed ?? zoneSpeed,
          gameSpeed: roomState.gameSpeed ?? gameSpeed,
          startingHearts: roomState.startingHearts ?? startingHearts,
          lootDensity: roomState.lootDensity ?? lootDensity,
          onlineContinueAfterDeath: roomState.onlineContinueAfterDeath ?? onlineContinueAfterDeath,
          onlineHostId: roomState.hostId,
          serverTimeOffsetMs: onlineClient.serverTimeOffsetMs
        });
      } else {
        sound.playHit();
      }
      return;
    }

    // Solo mode (uses chosen player slot 1..4 with all its collected coins, skins, abilities, and hearts)
    sound.playClick();
    onStart({
      mode,
      botCount: mode === 'duel' ? 1 : botCount,
      selectedTeam: activeTeam,
      playerName: activeName.trim() || `لاعب ${selectedSoloSlot + 1}`,
      playerSkin: activeSkin,
      playerColor: isTeamBased ? TEAMS[activeTeam].color : activeLocalSlot.color,
      soundEnabled,
      showMinimap: true,
      cityId,
      showCarRoads,
      playType: 'solo',
      localPlayerCount: 1,
      activeSlot: selectedSoloSlot,
      localPlayers: localConfigs,
      isOnline: false,
      abilityLevel: activeProgress.abilityLevel,
      heartLevel: activeProgress.heartLevel,
      upgrades: activeProgress.upgrades,
      teamsZone,
      zoneTeams,
      zoneSpeed,
      gameSpeed,
      startingHearts,
      lootDensity
    });
  }, [
    playType,
    localPlayerCount,
    localControlMode,
    localConfigs,
    selectedSoloSlot,
    activeLocalSlot,
    activeName,
    activeSkin,
    activeTeam,
    activeProgress,
    mode,
    botCount,
    soundEnabled,
    cityId,
    showCarRoads,
    allProgress,
    progress,
    roomState,
    isOnlineHost,
    serverRegion,
    groupFormat,
    onlineMaxPlayers,
    isTeamBased,
    teamsZone,
    zoneTeams,
    zoneSpeed,
    gameSpeed,
    startingHearts,
    lootDensity,
    onlineContinueAfterDeath,
    joinOnlineRoom,
    onStart
  ]);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useControllerMenuNav({
    containerRef: menuContainerRef,
    enabled: !showCityModal && !showBattlePassModal,
    onStart: handleStartGame,
    defaultFocusSelector: '[data-start-cta="true"]'
  });

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sound.setEnabled(next);
  };

  const activeSkinDef = SKINS.find(s => s.id === activeSkin) || SKINS[0];
  const dailyIncome = getDailyIncome(activeProgress.buildings);
  const cityLevel = getCityLevel(activeProgress.buildings);
  const totalUpgrades = getTotalUpgradeCount(activeProgress);
  const dailyReady = canClaimDailyReward(activeProgress);
  const seasonTier = getSeasonTier(activeProgress.seasonXp || 0);
  const seasonClaimable = getClaimableRewardCount(activeProgress);

  const botOptions = playType === 'solo' ? [1, 10, 50, 150, 500, 1000] : [0, 1, 50, 150, 500, 1000];

  return (
    <div
      ref={menuContainerRef}
      className="relative w-full h-full min-h-screen bg-slate-950 flex flex-col items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      {/* Background Decor & Floating Arcade Shapes */}
      <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none animate-pulse-slow" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl pointer-events-none animate-pulse-slow" />

      {/* Install App / iOS Guide (Top Left) */}
      <div className="absolute top-5 left-5 z-20">
        <PWAInstallButton />
      </div>

      {/* Sound Toggle (Top Right) */}
      <button
        onClick={toggleSound}
        className="absolute top-5 right-5 p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 hover:scale-105 active:scale-95 transition-all z-20 shadow-lg cursor-pointer"
        title="كتم / تشغيل الصوت"
      >
        {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>

      {/* Main Container */}
      <div className="relative z-10 w-full max-w-xl flex flex-col items-center my-auto py-4">
        {/* App Hero Banner & Logo Card */}
        <div className="animate-fade-up relative w-full rounded-3xl overflow-hidden border border-slate-700/80 shadow-2xl mb-3 bg-slate-900">
          <img
            src={heroBannerImg}
            alt="Paper.io 2 Arena"
            referrerPolicy="no-referrer"
            className="w-full h-36 sm:h-44 object-cover object-center opacity-85 animate-hero-pan"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-slate-950/35" />

          <div className="absolute inset-0 flex flex-col items-center justify-end p-3.5 sm:p-4 text-center">
            <div className="flex items-center justify-center gap-3 mb-1.5">
              <div className="animate-float-slow w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.45)] bg-sky-600 shrink-0 transition-transform duration-300 hover:scale-105">
                <img
                  src="/assets/aistudio/IMG_0938_6ee1231f.jpeg"
                  alt="Paper.io 2 Gold Edition"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="text-right" dir="rtl">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-400/40 text-indigo-200 text-[10px] font-bold mb-1 backdrop-blur-sm">
                  <Sparkles size={11} className="animate-pulse text-amber-300" />
                  <span>فردي · أوف لاين 4 شاشات · أونلاين جماعي</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-none flex items-center gap-1.5" dir="ltr">
                  <span>PAPER</span>
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-amber-400 to-red-400">.IO 2</span>
                </h1>
              </div>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-200/90 font-medium drop-shadow">
              العب لوحدك أو أوف لاين حتى 4 شاشات أو أونلاين مع أخوك وأصدقائك!
            </p>
          </div>
        </div>

        {/* Wallet & City/Powers Quick Bar */}
        <div
          className="animate-fade-up w-full flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-2.5 mb-3 shadow-lg"
          style={{ animationDelay: '80ms' }}
          dir="rtl"
        >
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 font-mono font-black text-sm">
              <Coins size={16} className="text-amber-400" />
              <span>{activeProgress.coins.toLocaleString()}</span>
            </div>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              {`رصيد لاعب ${activeSlotIndex + 1} (${activeName.trim() || `لاعب ${activeSlotIndex + 1}`})`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setModalSlot(activeSlotIndex);
                setShowBattlePassModal(true);
              }}
              className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-black text-xs sm:text-sm border transition-all cursor-pointer active:scale-95 whitespace-nowrap shadow-md ${
                seasonClaimable > 0
                  ? 'bg-gradient-to-r from-pink-500 via-fuchsia-500 to-amber-400 text-white border-yellow-200 shadow-pink-500/35'
                  : 'bg-gradient-to-r from-pink-600/35 via-purple-600/35 to-cyan-600/35 hover:from-pink-600/55 hover:to-cyan-600/55 text-pink-100 border-fuchsia-400/55'
              }`}
            >
              <Crown size={15} className="text-yellow-300 fill-yellow-300" />
              <span>الموسم 1 · باتل باس</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-slate-950/55 text-yellow-200">
                Lv.{seasonTier}
              </span>
              {seasonClaimable > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-400 text-slate-950 text-[10px] font-black animate-bounce">
                  +{seasonClaimable}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setModalSlot(activeSlotIndex);
                setModalTab('combat');
                setShowCityModal(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm border bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border-rose-400/45 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <span>⚡❤️</span>
              <span>90 تطوير</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-slate-950/60 text-amber-300">
                {totalUpgrades}/{TOTAL_MAX_UPGRADES}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setModalSlot(activeSlotIndex);
                setModalTab('city');
                setShowCityModal(true);
              }}
              className={`relative flex items-center gap-2 px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm border transition-all cursor-pointer active:scale-95 whitespace-nowrap ${
                dailyReady
                  ? 'bg-gradient-to-r from-emerald-500 to-amber-400 text-slate-950 border-amber-200 shadow-lg shadow-emerald-500/20'
                  : 'bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 border-indigo-400/40'
              }`}
            >
              <Building2 size={16} />
              <span>{`مدينة ${activeSlotIndex + 1} (${cityLevel})`}</span>
              <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded-lg ${dailyReady ? 'bg-slate-950/20 font-black' : 'bg-slate-900/70 text-emerald-300'}`}>
                +{dailyIncome}/يوم
              </span>
              {dailyReady && (
                <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black animate-bounce">
                  استلم!
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 3D Character Shape Preview */}
        <div
          className="animate-fade-up relative mb-3 flex flex-col items-center"
          style={{ animationDelay: '150ms' }}
        >
          <div className="relative flex items-center justify-center transition-transform duration-300 hover:scale-110">
            <div
              className="absolute inset-1 rounded-full blur-xl opacity-45 animate-pulse-slow pointer-events-none"
              style={{ backgroundColor: activeColor }}
            />
            <ShapePreview skin={activeSkin} color={activeColor} size={90} spin />
          </div>
          <span className="text-xs text-slate-300 font-bold">
            {`شخصية لاعب ${activeSlotIndex + 1} (${activeName.trim() || `لاعب ${activeSlotIndex + 1}`}): `}
            {activeSkinDef.icon} {activeSkinDef.name}
          </span>
          <div
            className="mt-2 w-full max-w-md rounded-2xl bg-slate-900/90 border border-indigo-500/35 px-3.5 py-2 text-right shadow-lg space-y-1"
            dir="rtl"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                <span>⚡ القدرة الخاصة:</span>
                <span className="text-white">{activeSkinDef.abilityName}</span>
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-cyan-300">
                تجهيز {Math.round(activeSkinDef.cooldownSec * getAbilityCooldownMultiplier(activeProgress.abilityLevel) * 10) / 10}ث
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">{activeSkinDef.abilityDesc}</p>
            <p className="text-[11px] text-emerald-300 font-semibold">
              ✨ الميزة الدائمة: {activeSkinDef.passiveDesc}
            </p>
          </div>
        </div>

        {/* Main Settings Card */}
        <div className="w-full bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4">
          {/* 0. PLAY TYPE SELECTOR: SOLO / LOCAL OFFLINE (2-4P) / ONLINE */}
          <div dir="rtl">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-black text-slate-200">نوع اللعب الجماعي</label>
              <span className="text-[10px] font-mono text-cyan-300 flex items-center gap-1">
                <Gamepad2 size={12} />
                <span>وحدات التحكم المتصلة: {connectedPads.length}</span>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setPlayType('solo');
                  setPadWarning(null);
                  if (botCount < 1) {
                    setBotCount(1);
                    setBotCountText('1');
                  }
                }}
                className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border transition-all cursor-pointer ${
                  playType === 'solo'
                    ? 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white border-white/50 shadow-lg'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <User size={18} className="mb-1 text-sky-300" />
                <span className="text-xs font-black">فردي</span>
                <span className="text-[10px] opacity-80">شاشة واحدة</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setPlayType('local');
                  setPadWarning(null);
                }}
                className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border transition-all cursor-pointer ${
                  playType === 'local'
                    ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-slate-950 border-amber-200 shadow-lg'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Gamepad2 size={18} className="mb-1" />
                <span className="text-xs font-black">لوكل أوف لاين</span>
                <span className="text-[10px] font-bold opacity-85">2 - 4 شاشات</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setPlayType('online');
                  setPadWarning(null);
                  fetchOnlineRooms();
                }}
                className={`relative flex flex-col items-center justify-center p-2.5 rounded-2xl border transition-all cursor-pointer ${
                  playType === 'online'
                    ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-slate-950 border-emerald-200 shadow-lg'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Wifi size={18} className="mb-1" />
                <span className="text-xs font-black">أونلاين</span>
                <span className="text-[10px] font-bold opacity-85">
                  {roomState ? `محفوظة: ${roomState.roomCode} ✓` : 'مع أصدقائك 🌐'}
                </span>
              </button>
            </div>
          </div>

          {/* SOLO & ONLINE PLAYER PROFILE SELECTOR (PLAYER 1..4 WITH SAVED COINS, SKINS, HEARTS & ABILITIES) */}
          {playType !== 'local' && (
            <div className="bg-indigo-500/10 border border-indigo-400/35 rounded-2xl p-3 space-y-2" dir="rtl">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-black text-indigo-200">
                  👤 اختر اللاعب للعب به (بأمواله، شخصياته، قلوبه وقدراته):
                </span>
                <span className="text-[10px] font-bold text-amber-300">
                  ملف لاعب {selectedSoloSlot + 1} مفعّل ✓
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {localConfigs.map((cfg, idx) => {
                  const isSelected = selectedSoloSlot === idx;
                  const slotColor = isTeamBased ? TEAMS[cfg.team].color : cfg.color;
                  const slotProg = (allProgress && allProgress[idx]) || progress;
                  const slotSkinDef = SKINS.find(s => s.id === cfg.skin) || SKINS[0];
                  return (
                    <button
                      key={cfg.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        sound.playClick();
                        selectSoloSlot(idx);
                        setSkinNotice(null);
                      }}
                      className={`p-2 rounded-xl border text-right transition-all cursor-pointer flex flex-col gap-1 ${
                        isSelected
                          ? 'bg-slate-900 border-amber-300 ring-2 ring-amber-300/80 text-white shadow-md'
                          : 'bg-slate-900/55 border-slate-700/70 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 w-full">
                        <span className="w-3.5 h-3.5 rounded-xs shrink-0" style={{ backgroundColor: slotColor }} />
                        <span className="text-xs shrink-0">{slotSkinDef.icon}</span>
                        <div className="min-w-0 flex-1 leading-tight">
                          <div className="text-[11px] font-black truncate">{cfg.name}</div>
                          <div className="text-[9px] text-slate-400">
                            {isSelected ? '✓ حساب مفعّل' : `الحساب ${idx + 1}`}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[9px] font-mono bg-slate-950/65 px-1.5 py-0.5 rounded-md">
                        <span className="text-amber-300">💰{slotProg.coins}</span>
                        <span className="text-rose-300">❤️{1 + slotProg.heartLevel} · ⚡{slotProg.abilityLevel}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* LOCAL OFFLINE SPLIT-SCREEN SETUP (2-4 PLAYERS & CONTROLLER RULES) */}
          {playType === 'local' && (
            <div className="bg-amber-500/10 border border-amber-400/40 rounded-2xl p-3 space-y-3" dir="rtl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-300">
                  📺 إعداد الشاشات ووحدات التحكم (أوف لاين)
                </span>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-lg border font-bold ${
                    isLocalPadRequirementMet
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                      : 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                  }`}
                >
                  متصل {connectedPads.length} / مطلوب {requiredPadsForLocal} 🎮
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/65 border border-slate-700/70 rounded-xl px-2.5 py-1.5">
                <span className="text-[11px] font-bold text-slate-200">
                  عدد اللاعبين بالكتابة (من 2 إلى 4):
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={localPlayerCountText}
                    data-no-enter-start="true"
                    onChange={e => {
                      const clean = normalizeDigits(e.target.value);
                      setLocalPlayerCountText(clean);
                      if (clean !== '') {
                        const val = Math.max(2, Math.min(4, parseInt(clean, 10)));
                        setLocalPlayerCount(val);
                        setPadWarning(null);
                        if (editingLocalSlot >= val) setEditingLocalSlot(0);
                      }
                    }}
                    onBlur={() => {
                      const parsed = parseInt(localPlayerCountText, 10);
                      const clamped = Number.isNaN(parsed) ? 2 : Math.max(2, Math.min(4, parsed));
                      setLocalPlayerCount(clamped);
                      setLocalPlayerCountText(String(clamped));
                      if (editingLocalSlot >= clamped) setEditingLocalSlot(0);
                    }}
                    placeholder="2-4"
                    className="w-16 px-2 py-1 rounded-lg bg-slate-950 border border-amber-400/50 text-amber-300 font-mono font-black text-xs text-center focus:outline-none focus:border-amber-300"
                  />
                  <span className="text-[11px] text-amber-300 font-bold">لاعبين</span>
                </div>
              </div>

              {/* Number of Split Screens: 2, 3, or 4 */}
              <div className="grid grid-cols-3 gap-1.5">
                {[2, 3, 4].map(cnt => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setLocalPlayerCount(cnt);
                      setLocalPlayerCountText(String(cnt));
                      setPadWarning(null);
                      if (editingLocalSlot >= cnt) setEditingLocalSlot(0);
                    }}
                    className={`py-2 px-2 rounded-xl border text-xs font-black transition-all cursor-pointer ${
                      localPlayerCount === cnt
                        ? 'bg-amber-400 text-slate-950 border-white shadow-md'
                        : 'bg-slate-900/70 text-slate-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {cnt} لاعبين ({cnt} شاشات)
                  </button>
                ))}
              </div>

              {/* Control Method Selector for 2 Players vs Mandatory All-Pads for 3-4 Players */}
              {localPlayerCount === 2 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      twoPlayerPrefRef.current = 'touch_plus_pad';
                      setLocalControlMode('touch_plus_pad');
                      setPadWarning(null);
                    }}
                    className={`p-2 rounded-xl border text-right transition-all cursor-pointer ${
                      localControlMode === 'touch_plus_pad'
                        ? 'bg-indigo-600/40 border-indigo-300 text-white shadow'
                        : 'bg-slate-900/60 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-black">👆 إصبع + 🎮 وحدة تحكم</div>
                    <div className="text-[10px] text-slate-300 mt-0.5">
                      لاعب 1 بإصبعه (لمس/ماوس) · لاعب 2 بوحدة تحكم (يتطلب 1 يد)
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      twoPlayerPrefRef.current = 'all_pads';
                      setLocalControlMode('all_pads');
                      setPadWarning(null);
                    }}
                    className={`p-2 rounded-xl border text-right transition-all cursor-pointer ${
                      localControlMode === 'all_pads'
                        ? 'bg-indigo-600/40 border-indigo-300 text-white shadow'
                        : 'bg-slate-900/60 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-black">🎮🎮 وحدتي تحكم</div>
                    <div className="text-[10px] text-slate-300 mt-0.5">
                      كلا اللاعبين بوحدات تحكم (يتطلب 2 يد تحكم)
                    </div>
                  </button>
                </div>
              ) : (
                <div className="p-2 rounded-xl bg-slate-900/80 border border-indigo-400/40 text-[11px] text-indigo-200 flex items-center gap-2">
                  <Gamepad2 size={16} className="text-amber-300 shrink-0" />
                  <span>
                    في اللعب بـ <strong>{localPlayerCount} لاعبين</strong>، يجب أن يلعب{' '}
                    <strong>الجميع بوحدات تحكم</strong> (مطلوب {localPlayerCount} وحدات تحكم متصلة).
                  </span>
                </div>
              )}

              {/* Connected controllers feedback & missing pad prompt */}
              {!isLocalPadRequirementMet ? (
                <div className="p-2 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[11px] font-bold">
                  ⚠️ وصل الآن {connectedPads.length} من أصل {requiredPadsForLocal} وحدة تحكم مطلوبة. اضغط أي زر في وحدة التحكم لتظهر فوراً!
                </div>
              ) : (
                <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
                  ✅ جميع وحدات التحكم جاهزة! {localPlayerCount === 2 && localControlMode === 'touch_plus_pad'
                    ? 'لاعب 1 يلعب بإصبعه/الماوس ولاعب 2 باليد #1.'
                    : `كل لاعب متصل بوحدة تحكم مستقلة (1 إلى ${localPlayerCount}).`}
                </div>
              )}

              {padWarning && (
                <div className="p-2 rounded-xl bg-rose-600/30 border border-rose-300 text-white text-xs font-bold">
                  {padWarning}
                </div>
              )}

              {/* Local Player Slots Tabs to customize each player */}
              <div>
                <div className="text-[11px] text-slate-300 font-bold mb-1">
                  اختر لاعباً لتعديل اسمه وشكله ولونه أدناه:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {localConfigs.slice(0, localPlayerCount).map((cfg, idx) => {
                    const padLabel =
                      localPlayerCount === 2 && localControlMode === 'touch_plus_pad' && idx === 0
                        ? '👆 لمس'
                        : `🎮 يد ${localPlayerCount === 2 && localControlMode === 'touch_plus_pad' ? 1 : idx + 1}`;
                    const isEditing = editingLocalSlot === idx;
                    const slotColor = isTeamBased ? TEAMS[cfg.team].color : cfg.color;
                    const slotProg = (allProgress && allProgress[idx]) || progress;
                    return (
                      <button
                        key={cfg.id}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setEditingLocalSlot(idx);
                          setSkinNotice(null);
                        }}
                        className={`p-1.5 rounded-xl border text-right transition-all cursor-pointer flex flex-col gap-1 ${
                          isEditing
                            ? 'bg-slate-900 border-amber-300 ring-1 ring-amber-300 text-white'
                            : 'bg-slate-900/50 border-slate-700/70 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 w-full">
                          <span className="w-3.5 h-3.5 rounded-xs shrink-0" style={{ backgroundColor: slotColor }} />
                          <div className="min-w-0 flex-1 leading-tight">
                            <div className="text-[11px] font-bold truncate">{cfg.name}</div>
                            <div className="text-[9px] text-slate-400">{padLabel}</div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[9px] font-mono bg-slate-950/60 px-1.5 py-0.5 rounded-md">
                          <span className="text-amber-300">💰{slotProg.coins}</span>
                          <span className="text-rose-300">❤️{1 + slotProg.heartLevel} · ⚡{slotProg.abilityLevel}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ONLINE MULTIPLAYER ROOM LOBBY, GROUP FORMAT, FRIENDS & MODERATED CHAT */}
          {playType === 'online' && (
            <div className="bg-emerald-500/10 border border-emerald-400/40 rounded-2xl p-3 space-y-3" dir="rtl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-emerald-300">
                  <Wifi size={15} />
                  <span>مجموعة الأونلاين والأصدقاء (تبقى محفوظة بعد اللعب)</span>
                </div>
                <span className="text-[10px] font-mono text-emerald-200 bg-slate-900/70 px-2 py-0.5 rounded-lg border border-emerald-500/30">
                  {activeOnlineClients > 0 ? `${activeOnlineClients} متصل الآن` : 'خادم مباشر 🌐'}
                </span>
              </div>

              {/* Group Size / Play Style Choices: Duo (Diwan), Trio, Squad, Group + Custom Player Count Input */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-200">
                  <span>نوع المجموعة وعدد اللاعبين:</span>
                  {roomState && !isOnlineHost ? (
                    <span className="text-[10px] text-amber-300">يحدده المضيف ({onlineMaxPlayers} لاعبين)</span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-emerald-200">اكتب عدد اللاعبين (2–50):</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={onlineMaxPlayersText}
                        data-no-enter-start="true"
                        onChange={e => {
                          const clean = normalizeDigits(e.target.value);
                          setOnlineMaxPlayersText(clean);
                          if (clean !== '') {
                            const minAllowed = Math.max(2, roomState?.players.length || 2);
                            const val = Math.max(minAllowed, Math.min(50, parseInt(clean, 10)));
                            setOnlineMaxPlayers(val);
                            setGroupFormat(val === 2 ? 'duo' : val === 3 ? 'trio' : val === 4 ? 'squad' : 'group');
                          }
                        }}
                        onBlur={() => {
                          const minAllowed = Math.max(2, roomState?.players.length || 2);
                          const parsed = parseInt(onlineMaxPlayersText, 10);
                          const clamped = Number.isNaN(parsed) ? minAllowed : Math.max(minAllowed, Math.min(50, parsed));
                          setOnlineMaxPlayers(clamped);
                          setOnlineMaxPlayersText(String(clamped));
                          setGroupFormat(clamped === 2 ? 'duo' : clamped === 3 ? 'trio' : clamped === 4 ? 'squad' : 'group');
                        }}
                        placeholder="2-50"
                        className="w-16 px-2 py-0.5 rounded-lg bg-slate-950 border border-emerald-400/60 text-emerald-300 font-mono font-black text-xs text-center focus:outline-none focus:border-amber-300"
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ONLINE_GROUP_FORMATS.map(fmt => {
                    const isSelected = groupFormat === fmt.id;
                    const disabledByGuest = Boolean(roomState && !isOnlineHost);
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        disabled={disabledByGuest}
                        onClick={() => {
                          sound.playClick();
                          setGroupFormat(fmt.id);
                          const minAllowed = Math.max(fmt.maxPlayers, roomState?.players.length || 2);
                          const nextMax = fmt.id === 'group' ? Math.max(minAllowed, 16) : Math.max(fmt.maxPlayers, roomState?.players.length || 2);
                          setOnlineMaxPlayers(nextMax);
                          setOnlineMaxPlayersText(String(nextMax));
                        }}
                        className={`p-2 rounded-xl border text-right transition-all flex flex-col gap-0.5 ${
                          disabledByGuest ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'
                        } ${
                          isSelected
                            ? 'bg-emerald-500/25 border-emerald-300 text-white ring-1 ring-emerald-300/70 shadow'
                            : 'bg-slate-900/65 border-slate-700/70 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-[11px] font-black flex items-center gap-1">
                          <span>{fmt.icon}</span>
                          <span className="truncate">{fmt.label}</span>
                        </div>
                        <div className="text-[9px] text-emerald-200/85">
                          {fmt.id === 'group' && onlineMaxPlayers > 4 ? `حتى ${onlineMaxPlayers} لاعب` : fmt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {onlineError && (
                <div className="p-2 rounded-xl bg-rose-600/25 border border-rose-400/60 text-rose-100 text-xs font-bold text-center">
                  ⚠️ {onlineError}
                </div>
              )}

              {/* Room Code & Join / Create Controls OR Preserved Lobby */}
              {!roomState ? (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    <input
                      type="text"
                      value={roomCode}
                      onChange={e => setRoomCode(e.target.value.toUpperCase())}
                      placeholder="كود الغرفة (مثال: SAUDI-1)"
                      maxLength={16}
                      dir="ltr"
                      data-no-enter-start="true"
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.stopPropagation();
                          joinOnlineRoom();
                        }
                      }}
                      className="flex-1 min-w-[130px] px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs font-bold uppercase focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setRoomCode(generateRandomRoomCode());
                      }}
                      className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold cursor-pointer"
                      title="توليد كود غرفة عشوائي"
                    >
                      <Dices size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => joinOnlineRoom()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer transition-all active:scale-95"
                    >
                      دخول / إنشاء المجموعة
                    </button>
                  </div>

                  {/* Active Rooms List from Server */}
                  <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                      <span>المجموعات النشطة الآن</span>
                      <button
                        type="button"
                        onClick={fetchOnlineRooms}
                        className="flex items-center gap-1 text-emerald-300 hover:text-emerald-200 cursor-pointer"
                      >
                        <RefreshCw size={12} className={roomsLoading ? 'animate-spin' : ''} />
                        <span>تحديث</span>
                      </button>
                    </div>
                    {onlineRooms.length === 0 ? (
                      <div className="text-[11px] text-slate-400 text-center py-2">
                        لا توجد مجموعات مفتوحة حالياً — أنشئ مجموعتك بالكود أعلاه وأرسله لأصدقائك!
                      </div>
                    ) : (
                      <div className="space-y-1 max-h-28 overflow-y-auto">
                        {onlineRooms.map(r => (
                          <button
                            key={r.code}
                            type="button"
                            onClick={() => joinOnlineRoom(r.code)}
                            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/70 text-xs transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2 font-mono font-bold text-white">
                              <span>{r.code}</span>
                              <span className="text-[9px] font-sans px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                {formatGroupBadge(r.groupFormat)}
                              </span>
                              {r.started && (
                                <span className="text-[9px] font-sans px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                  جارية الآن
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-emerald-300 font-mono">
                              👥 {r.playerCount}/{r.maxPlayers} · انضمام
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                /* Joined Room Lobby View (Preserved After Match Ends) */
                <div className="bg-slate-950/75 border border-emerald-400/50 rounded-xl p-2.5 space-y-2.5">
                  <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-200 flex items-center justify-between gap-2">
                    <span>🔒 المجموعة محفوظة دائماً بعد كل جولة ولن تخرج إلا عند الضغط على مغادرة المجموعة.</span>
                    <span className="font-mono text-[10px] shrink-0 text-amber-300">
                      {formatGroupBadge(roomState.groupFormat)} ({roomState.players.length}/{roomState.maxPlayers})
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-xs font-black text-white">المجموعة:</span>
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                        {roomState.roomCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(roomState.roomCode).catch(() => {});
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 1800);
                        }}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Copy size={11} />
                        <span>{copiedCode ? 'تم النسخ!' : 'نسخ الكود'}</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-400">
                        {isOnlineConnected ? `${onlinePing}ms` : '...'}
                      </span>
                      <button
                        type="button"
                        onClick={leaveOnlineRoom}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/50 text-rose-100 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                      >
                        <LogOut size={11} />
                        <span>مغادرة المجموعة</span>
                      </button>
                    </div>
                  </div>

                  {/* Connected Lobby Roster with Add Friend button */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-300">
                      الأعضاء في المجموعة ({roomState.players.length}/{roomState.maxPlayers}):
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {roomState.players.map(rp => {
                        const rpSkin = SKINS.find(s => s.id === rp.skin);
                        const isMe = rp.id === myOnlineId;
                        const isFriend = friends.some(
                          f => f.name.trim().toLowerCase() === rp.name.trim().toLowerCase()
                        );
                        return (
                          <div
                            key={rp.id}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-xs gap-1.5 ${
                              isMe
                                ? 'bg-indigo-600/25 border-indigo-400/60 text-white'
                                : 'bg-slate-900/70 border-slate-700/60 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 truncate min-w-0">
                              <span className="w-3 h-3 rounded-xs shrink-0" style={{ backgroundColor: rp.color }} />
                              <span>{rpSkin?.icon || '🟦'}</span>
                              <span className="font-bold truncate">{rp.name}</span>
                              {isMe && <span className="text-[9px] text-indigo-300 shrink-0">(أنت)</span>}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {rp.isHost && (
                                <span className="text-[10px] text-amber-300 font-bold flex items-center gap-0.5">
                                  <Crown size={11} />
                                  <span>المضيف</span>
                                </span>
                              )}
                              {!isMe && (
                                <button
                                  type="button"
                                  onClick={() => handleAddFriend(rp.name, undefined, rp.skin, rp.color)}
                                  className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold border flex items-center gap-0.5 cursor-pointer ${
                                    isFriend
                                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                                      : 'bg-sky-500/20 hover:bg-sky-500/35 border-sky-400/50 text-sky-200'
                                  }`}
                                >
                                  <UserPlus size={10} />
                                  <span>{isFriend ? 'صديق ✓' : 'إضافة صديق'}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {!isOnlineHost && !roomState.started && (
                    <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-lg px-2.5 py-1.5 text-center font-semibold">
                      ⏳ بانتظار المضيف لبدء الجولة للجميع (أرسل الكود لصديقك لينضم الآن!)
                    </div>
                  )}
                </div>
              )}

              {/* ADD FRIENDS & FRIENDS LIST SECTION */}
              <div className="bg-slate-950/70 border border-sky-500/35 rounded-xl p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-sky-300">
                    <UserPlus size={14} />
                    <span>إضافة أصدقاء ({friends.length})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400">كودك:</span>
                    <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-200">
                      {myFriendCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(myFriendCode).catch(() => {});
                        setCopiedFriendCode(true);
                        setTimeout(() => setCopiedFriendCode(false), 1800);
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-slate-200 cursor-pointer"
                    >
                      {copiedFriendCode ? 'تم ✓' : 'نسخ'}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <input
                    type="text"
                    value={friendNameInput}
                    onChange={e => setFriendNameInput(e.target.value)}
                    placeholder="اسم الصديق"
                    maxLength={18}
                    data-no-enter-start="true"
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        handleAddFriend(friendNameInput, friendCodeInput);
                      }
                    }}
                    className="flex-1 min-w-[110px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-sky-400"
                  />
                  <input
                    type="text"
                    value={friendCodeInput}
                    onChange={e => setFriendCodeInput(e.target.value.toUpperCase())}
                    placeholder="كود الصديق (اختياري)"
                    maxLength={14}
                    dir="ltr"
                    data-no-enter-start="true"
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        handleAddFriend(friendNameInput, friendCodeInput);
                      }
                    }}
                    className="w-36 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-[11px] uppercase focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddFriend(friendNameInput, friendCodeInput)}
                    className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    + إضافة صديق
                  </button>
                </div>

                {friendNotice && (
                  <div className="text-[11px] text-sky-200 bg-sky-500/15 border border-sky-400/35 rounded-lg px-2 py-1 text-center font-semibold">
                    {friendNotice}
                  </div>
                )}

                {friends.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-28 overflow-y-auto">
                    {friends.map(fr => {
                      const inSameRoom = Boolean(
                        roomState?.players.some(p => p.name.trim().toLowerCase() === fr.name.trim().toLowerCase())
                      );
                      return (
                        <div
                          key={fr.id}
                          className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-[11px] gap-1"
                        >
                          <div className="flex items-center gap-1.5 truncate min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: fr.color || (inSameRoom ? '#10B981' : '#38BDF8') }}
                            />
                            <span className="font-bold text-white truncate">{fr.name}</span>
                            <span className="font-mono text-[9px] text-slate-400 shrink-0">{fr.code}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {inSameRoom ? (
                              <span className="text-[9px] font-bold text-emerald-300">بالمجموعة ✓</span>
                            ) : roomState ? (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(roomState.roomCode).catch(() => {});
                                  setFriendNotice(`تم نسخ كود الغرفة (${roomState.roomCode}) لإرساله إلى ${fr.name}!`);
                                  setTimeout(() => setFriendNotice(null), 2200);
                                }}
                                className="px-1.5 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 text-[9px] font-bold cursor-pointer"
                              >
                                دعوة 📋
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => handleRemoveFriend(fr.id)}
                              className="p-1 rounded text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                              title="حذف الصديق"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* MESSAGES, ANTI-SWEARING RULES & CUSTOM BANNED WORDS PANEL */}
              <div className="bg-slate-950/75 border border-amber-400/35 rounded-xl p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                    <MessageSquare size={14} />
                    <span>الرسائل وقوانين المجموعة</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setShowBannedWordsEditor(prev => !prev);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
                      showBannedWordsEditor
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                        : 'bg-slate-900 border-slate-700 text-amber-200 hover:bg-slate-800'
                    }`}
                  >
                    <Ban size={11} />
                    <span>تحديد الكلمات الممنوعة ({activeBlockedWords.length} مضافة)</span>
                  </button>
                </div>

                {/* Mandatory Anti-Swearing Rules Banner */}
                <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-400/30 space-y-0.5">
                  <div className="text-[11px] font-black text-amber-300 flex items-center gap-1">
                    <ShieldAlert size={13} />
                    <span>قوانين الدردشة (ممنوع السب والشتم):</span>
                  </div>
                  {CHAT_RULES_AR.map((rule, idx) => (
                    <div key={idx} className="text-[10px] text-amber-100/90 leading-snug">
                      • {rule}
                    </div>
                  ))}
                </div>

                {/* Custom Banned Words Manager */}
                {showBannedWordsEditor && (
                  <div className="p-2 rounded-lg bg-slate-900/90 border border-rose-400/40 space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-slate-300">
                      <span className="font-bold text-rose-200">
                        🛡️ الكلمات الممنوعة (تُمنع تلقائياً في الرسائل):
                      </span>
                      <span className="font-mono text-slate-400">
                        +{DEFAULT_BANNED_WORDS.length} كلمة سب محظورة تلقائياً
                      </span>
                    </div>

                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newBannedWordInput}
                        onChange={e => setNewBannedWordInput(e.target.value)}
                        placeholder="أضف كلمة ممنوعة جديدة..."
                        maxLength={30}
                        data-no-enter-start="true"
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                            handleAddBannedWord();
                          }
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs focus:outline-none focus:border-rose-400"
                      />
                      <button
                        type="button"
                        onClick={handleAddBannedWord}
                        className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-black text-xs cursor-pointer"
                      >
                        منع الكلمة
                      </button>
                    </div>

                    {activeBlockedWords.length === 0 ? (
                      <div className="text-[10px] text-slate-400">
                        لم تضف كلمات إضافية بعد — الحماية التلقائية ضد السب مفعّلة دائماً.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                        {activeBlockedWords.map(word => {
                          const canRemove = customBannedWords.includes(word);
                          return (
                            <span
                              key={word}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-bold"
                            >
                              <span>{word}</span>
                              {canRemove && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveBannedWord(word)}
                                  className="text-rose-300 hover:text-white cursor-pointer"
                                  title="إزالة"
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Room Messages Feed & Input */}
                {!roomState ? (
                  <div className="text-[11px] text-slate-400 text-center py-2 bg-slate-900/50 rounded-lg border border-slate-800">
                    ادخل أو أنشئ مجموعة لتبدأ إرسال الرسائل مع أصدقائك 💬
                  </div>
                ) : (
                  <>
                    <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 h-32 overflow-y-auto space-y-1.5">
                      {chatMessages.length === 0 ? (
                        <div className="text-[11px] text-slate-500 text-center py-6">
                          لا توجد رسائل بعد — ابدأ المحادثة بأسلوب محترم!
                        </div>
                      ) : (
                        chatMessages.map(msg => (
                          <div
                            key={msg.id}
                            className={`text-[11px] rounded-lg px-2 py-1 leading-snug ${
                              msg.isSystem
                                ? 'bg-amber-500/15 border border-amber-400/30 text-amber-200 font-semibold'
                                : 'bg-slate-800/75 text-slate-100'
                            }`}
                          >
                            {!msg.isSystem && (
                              <span className="inline-flex items-center gap-1 font-black ml-1.5" style={{ color: msg.color }}>
                                <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: msg.color }} />
                                {msg.name}:
                              </span>
                            )}
                            <span className="break-words">{msg.text}</span>
                          </div>
                        ))
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    {chatError && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-rose-600/25 border border-rose-400 text-rose-100 text-[11px] font-bold">
                        {chatError}
                      </div>
                    )}

                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={e => {
                          setChatInput(e.target.value);
                          if (chatError) setChatError(null);
                        }}
                        placeholder="اكتب رسالة محترمة لأصدقائك..."
                        maxLength={200}
                        data-no-enter-start="true"
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                            handleSendChat();
                          }
                        }}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-emerald-400"
                      />
                      <button
                        type="button"
                        onClick={handleSendChat}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Send size={13} />
                        <span>إرسال</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 1. Player Name (for selected player slot 1..4) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 text-right">
              {`اسم لاعب ${activeSlotIndex + 1}`}
            </label>
            <input
              type="text"
              value={activeName}
              onChange={e => {
                updateLocalSlot(activeSlotIndex, { name: e.target.value });
              }}
              placeholder="اكتب اسمك هنا..."
              maxLength={15}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-800/80 border border-slate-700/80 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 text-right transition-colors text-sm"
            />
          </div>

          {/* 2. Mode Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 text-right">
              اختر نمط اللعبة
            </label>
            <div className="grid grid-cols-2 gap-2">
              {/* FFA Mode */}
              <button
                type="button"
                onClick={() => setMode('ffa')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-right transition-all ${
                  mode === 'ffa'
                    ? 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white border-white/40 shadow-lg'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs sm:text-sm">
                  <Trophy size={16} className="text-amber-400" />
                  <span>طور سادة</span>
                </div>
                <span className="text-[10px] text-slate-300 mt-0.5">الجميع ضد الجميع</span>
              </button>

              {/* Teams Mode */}
              <button
                type="button"
                onClick={() => setMode('teams')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-right transition-all ${
                  mode === 'teams'
                    ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white border-white/40 shadow-lg'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs sm:text-sm">
                  <Users size={16} className="text-cyan-400" />
                  <span>طور الفرق</span>
                </div>
                <span className="text-[10px] text-slate-300 mt-0.5">4 فرق متعاونة</span>
              </button>

              {/* Bed Wars Mode */}
              <button
                type="button"
                onClick={() => setMode('bed_wars')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-right transition-all ${
                  mode === 'bed_wars'
                    ? 'bg-gradient-to-br from-rose-600 to-orange-600 text-white border-white/40 shadow-lg ring-2 ring-rose-300'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs sm:text-sm">
                  <span className="text-base leading-none">🛏️</span>
                  <span>تحدي Bed Wars</span>
                </div>
                <span className="text-[10px] text-rose-100 mt-0.5">احمِ سريرك واكسر أسرّة الخصوم</span>
              </button>

              {/* Battle Royale Mode */}
              <button
                type="button"
                onClick={() => setMode('battle_royale')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-right transition-all ${
                  mode === 'battle_royale'
                    ? 'bg-gradient-to-br from-purple-600 to-pink-600 text-white border-white/40 shadow-lg ring-2 ring-purple-400'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs sm:text-sm">
                  <ShieldAlert size={16} className="text-pink-400" />
                  <span>باتل رويال</span>
                </div>
                <span className="text-[10px] text-pink-200 mt-0.5">الزون تصغر · البقاء للأقوى</span>
              </button>

              {/* Survival Mode */}
              <button
                type="button"
                onClick={() => setMode('survival')}
                className={`${playType !== 'solo' ? 'col-span-2 ' : ''}flex flex-col items-center justify-center p-2.5 rounded-2xl border text-right transition-all ${
                  mode === 'survival'
                    ? 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white border-white/40 shadow-lg ring-2 ring-emerald-300'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs sm:text-sm">
                  <span className="text-base leading-none">🌿</span>
                  <span>طور البقاء على قيد الحياة</span>
                </div>
                <span className="text-[10px] text-emerald-100 mt-0.5">موجات متصاعدة · فرصة واحدة بلا عودة</span>
              </button>

              {/* 1v1 Duel Mode (Solo only) */}
              {playType === 'solo' && (
                <button
                  type="button"
                  onClick={() => setMode('duel')}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-right transition-all ${
                    mode === 'duel'
                      ? 'bg-gradient-to-br from-amber-600 to-red-600 text-white border-white/40 shadow-lg ring-2 ring-amber-400'
                      : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-xs sm:text-sm">
                    <Swords size={16} className="text-amber-300" />
                    <span>تحدي 1 ضد 1 (Duel)</span>
                  </div>
                  <span className="text-[10px] text-amber-200 mt-0.5">مبارزة لاعب ضد الماستر!</span>
                </button>
              )}
            </div>
          </div>

          {/* Mode Description Banner */}
          {mode === 'teams' && (
            <div className="space-y-2">
              <div className="p-2.5 rounded-xl bg-blue-950/40 border border-blue-500/40 text-blue-200 text-xs flex items-center gap-2">
                <span className="text-lg">🛡️</span>
                <span>
                  <strong>قوانين طور الفرق:</strong> لكل لاعب وبوت فرصة واحدة فقط واللي يخسر ما يرجع،{' '}
                  {teamsZone
                    ? 'مع زون تصغّر المكان (1 ← 20) حتى يبقى فريق واحد صامد!'
                    : 'والتلوين مفتوح لا نهائي حتى تصلوا إلى 100%!'}
                </span>
              </div>

              {/* Single Optional Shrinking Zone Switch inside Teams Mode */}
              <button
                type="button"
                role="switch"
                aria-checked={teamsZone}
                disabled={isInOnlineRoom && !isOnlineHost}
                onClick={() => {
                  sound.playClick();
                  setTeamsZone(prev => !prev);
                }}
                className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  teamsZone
                    ? 'bg-gradient-to-r from-purple-600/35 to-indigo-600/35 border-purple-400 text-white shadow-md'
                    : 'bg-slate-900/65 border-slate-700/70 text-slate-300 hover:bg-slate-800'
                }`}
                dir="rtl"
              >
                <div className="flex items-center gap-2 text-right">
                  <span className="text-base leading-none">🟣</span>
                  <div>
                    <div className="text-xs font-black">زون تصغير المكان (اختياري)</div>
                    <div className="text-[10px] opacity-80">
                      {teamsZone ? 'مفعّل: المكان يصغر تدريجياً (زون 1 ← 20)' : 'مطفأ: الساحة مفتوحة بدون زون'}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black shrink-0 ${
                    teamsZone ? 'bg-purple-500 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {teamsZone ? 'مفعّل ✓' : 'مطفأ'}
                </span>
              </button>
            </div>
          )}

          {mode === 'bed_wars' && (
            <div className="p-2.5 rounded-xl bg-rose-950/45 border border-rose-500/50 text-rose-100 text-xs flex items-center gap-2">
              <span className="text-lg">🛏️</span>
              <span>
                <strong>قوانين Bed Wars:</strong> لكل فريق مقر أساسي وسرير بنفس لونه؛ تعود لمقرّك ما دام سريرك صامداً، وإذا لوّن منافس مكان سريرك ينكسر ولا عودة بعد ذلك!
              </span>
            </div>
          )}

          {mode === 'survival' && (
            <div className="p-2.5 rounded-xl bg-emerald-950/45 border border-emerald-500/50 text-emerald-100 text-xs flex items-center gap-2">
              <span className="text-lg">🌿</span>
              <span>
                <strong>قوانين البقاء على قيد الحياة:</strong> فرصة واحدة فقط بلا عودة! تتصاعد موجات الخطر كل 20 ثانية مع زيادة سرعة البوتات وإسقاط قلوب وعملات للناجين!
              </span>
            </div>
          )}

          {mode === 'battle_royale' && (
            <div className="p-2.5 rounded-xl bg-purple-950/40 border border-purple-500/40 text-purple-200 text-xs flex items-center gap-2">
              <span className="text-lg">⚡</span>
              <span>
                <strong>قوانين باتل رويال (الزون):</strong> العاصفة الدائرية تتقلص تدريجياً عبر 20 مرحلة، واللي يخسر ما يرجع! الفائز هو المربع الأخير الصامد.
              </span>
            </div>
          )}

          {mode === 'duel' && (
            <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2">
              <span className="text-lg">👑</span>
              <span>
                <strong>تحدي الماستر:</strong> أنت ضد روبوت الماستر الأسطوري ذو الذكاء العالي. اقطع خطه أو سيطر على 40% من الساحة لتفوز!
              </span>
            </div>
          )}

          {/* 2.5 Per-Mode Tailored Settings ("ضبط إعدادات على حسب الطور") */}
          {(() => {
            const settingsLocked = Boolean(playType === 'online' && isInOnlineRoom && !isOnlineHost);
            const showZoneSpeed = mode === 'battle_royale' || (mode === 'teams' && teamsZone);
            const showStartingHearts = mode !== 'duel';
            const modeSettingLabel =
              mode === 'ffa'
                ? 'إعدادات طور سادة'
                : mode === 'teams'
                ? 'إعدادات طور الفرق'
                : mode === 'bed_wars'
                ? 'إعدادات Bed Wars'
                : mode === 'battle_royale'
                ? 'إعدادات الباتل رويال (الزون)'
                : mode === 'survival'
                ? 'إعدادات طور البقاء'
                : 'إعدادات تحدي 1 ضد 1';
            return (
              <div className="bg-slate-800/45 border border-slate-700/65 rounded-2xl p-3 space-y-2.5" dir="rtl">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-indigo-200">
                    <SlidersHorizontal size={14} className="text-indigo-400" />
                    <span>{modeSettingLabel}</span>
                  </div>
                  {settingsLocked && (
                    <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-400/35 px-2 py-0.5 rounded-lg">
                      🔒 يتحكم بها المضيف
                    </span>
                  )}
                </div>

                {/* Battle Royale Team vs Solo style */}
                {mode === 'battle_royale' && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-300">نظام اللعب في باتل رويال:</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={settingsLocked}
                        onClick={() => {
                          sound.playClick();
                          setZoneTeams(false);
                        }}
                        className={`py-1.5 px-2.5 rounded-xl border text-xs font-black transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                          !zoneTeams
                            ? 'bg-purple-600/35 border-purple-400 text-white shadow'
                            : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        ⚡ فردي (الكل ضد الكل)
                      </button>
                      <button
                        type="button"
                        disabled={settingsLocked}
                        onClick={() => {
                          sound.playClick();
                          setZoneTeams(true);
                        }}
                        className={`py-1.5 px-2.5 rounded-xl border text-xs font-black transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                          zoneTeams
                            ? 'bg-indigo-600/35 border-indigo-400 text-white shadow'
                            : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        🛡️ أفرقة الزون (4 فرق)
                      </button>
                    </div>
                  </div>
                )}

                {/* Zone Shrink Speed (when Battle Royale OR Teams+Zone) */}
                {showZoneSpeed && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-300">سرعة تقلص الزون:</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'relaxed', label: 'هادئة 🐢' },
                          { id: 'normal', label: 'عادية ⚖️' },
                          { id: 'fast', label: 'سريعة ⚡' },
                          { id: 'turbo', label: 'تربو 🚀' }
                        ] as { id: ZoneSpeedSetting; label: string }[]
                      ).map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={settingsLocked}
                          onClick={() => {
                            sound.playClick();
                            setZoneSpeed(opt.id);
                          }}
                          className={`py-1.5 px-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                            zoneSpeed === opt.id
                              ? 'bg-purple-500/35 border-purple-300 text-white shadow-sm'
                              : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Game Speed + Loot Density + Starting Hearts grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {/* Movement / Match Speed */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-300">سرعة اللعب:</div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'normal', label: 'عادية' },
                          { id: 'fast', label: 'سريعة ⚡' },
                          { id: 'turbo', label: 'تربو 🔥' }
                        ] as { id: GameSpeedSetting; label: string }[]
                      ).map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={settingsLocked}
                          onClick={() => {
                            sound.playClick();
                            setGameSpeed(opt.id);
                          }}
                          className={`py-1.5 px-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                            gameSpeed === opt.id
                              ? 'bg-cyan-500/30 border-cyan-300 text-white shadow-sm'
                              : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Loot Density */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-300">العملات والقلوب في الساحة:</div>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: 'normal', label: 'عادي 💰' },
                          { id: 'rich', label: 'وفير 💎' }
                        ] as { id: LootDensitySetting; label: string }[]
                      ).map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={settingsLocked}
                          onClick={() => {
                            sound.playClick();
                            setLootDensity(opt.id);
                          }}
                          className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                            lootDensity === opt.id
                              ? 'bg-amber-500/30 border-amber-300 text-amber-100 shadow-sm'
                              : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Starting Hearts */}
                {showStartingHearts && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] font-bold text-slate-300">قلوب البداية في الجولة:</span>
                    <div className="grid grid-cols-3 gap-1.5 min-w-[175px]">
                      {[1, 2, 3].map(cnt => (
                        <button
                          key={cnt}
                          type="button"
                          disabled={settingsLocked}
                          onClick={() => {
                            sound.playClick();
                            setStartingHearts(cnt);
                          }}
                          className={`py-1 px-2 rounded-xl border text-xs font-black transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                            startingHearts === cnt
                              ? 'bg-rose-500/35 border-rose-300 text-white shadow-sm'
                              : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {'❤️'.repeat(cnt)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {playType === 'online' && (
                  <div className="flex items-center justify-between gap-2 bg-sky-500/10 border border-sky-400/35 rounded-xl px-2.5 py-2">
                    <div className="text-right">
                      <div className="text-[11px] font-black text-sky-200">
                        إكمال الجولة بعد موت اللاعب (أونلاين)
                      </div>
                      <div className="text-[10px] text-slate-300">
                        {onlineContinueAfterDeath
                          ? mode === 'ffa'
                            ? 'مفعّل: يعود اللاعب للساحة تلقائياً بعد الإقصاء حتى يحسم الفائز'
                            : 'مفعّل: يدخل اللاعب وضع المشاهدة حتى تنتهي الجولة'
                          : 'معطّل: تنتهي جولتك فوراً عند الموت (عدا حرب الأسرة قبل كسر السرير)'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={onlineContinueAfterDeath}
                      disabled={settingsLocked}
                      onClick={() => {
                        sound.playClick();
                        setOnlineContinueAfterDeath(v => !v);
                      }}
                      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                        onlineContinueAfterDeath ? 'bg-sky-500' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${
                          onlineContinueAfterDeath ? 'left-0.5' : 'left-5'
                        }`}
                      />
                    </button>
                  </div>
                )}
                {mode === 'duel' && (
                  <div className="text-[10px] text-amber-200/90 bg-amber-500/10 border border-amber-400/30 rounded-lg px-2 py-1">
                    ❤️ قلوب المبارزة ثابتة (3 قلوب كحد أدنى لك وللماستر) لتحقيق توازن التحدي.
                  </div>
                )}
              </div>
            );
          })()}

          {/* 3. Team Selector (if teams/bed_wars) or Color Palette */}
          {isTeamBased ? (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 text-right">
                {`فريق لاعب ${activeSlotIndex + 1} (4 فرق)`}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(TEAMS) as TeamId[]).map(tKey => {
                  const team = TEAMS[tKey];
                  const isSelected = activeTeam === tKey;
                  return (
                    <button
                      key={tKey}
                      type="button"
                      onClick={() => {
                        updateLocalSlot(activeSlotIndex, { team: tKey });
                      }}
                      className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border transition-all ${
                        isSelected
                          ? 'border-white bg-slate-800 scale-102 shadow-lg ring-2'
                          : 'border-slate-700/60 bg-slate-800/40 hover:bg-slate-800/70'
                      }`}
                      style={{
                        borderColor: isSelected ? team.color : undefined,
                        boxShadow: isSelected ? `0 0 16px ${team.color}50` : undefined
                      }}
                    >
                      <span className="w-5 h-5 rounded-md shadow-sm" style={{ backgroundColor: team.color }} />
                      <span className="text-xs font-bold text-slate-200">{team.nameAr}</span>
                      <span className="text-[10px] text-slate-400">{team.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-1.5 px-0.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    const rand = getRandomColorTheme(Math.floor(Math.random() * 360));
                    updateLocalSlot(activeSlotIndex, { color: rand.color });
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/40 text-[11px] font-bold text-indigo-200 transition-all cursor-pointer shadow-sm active:scale-95"
                >
                  <Dices size={13} className="text-amber-300" />
                  <span>لون عشوائي 🎲</span>
                </button>
                <label className="text-xs font-semibold text-slate-300">
                  {`لون لاعب ${activeSlotIndex + 1}`}
                </label>
              </div>
              <div className="flex flex-wrap gap-2 justify-center">
                {FFA_COLORS.map(c => {
                  const isSelected = activeColor === c.color;
                  return (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => {
                        updateLocalSlot(activeSlotIndex, { color: c.color });
                      }}
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg transition-transform ${
                        isSelected ? 'scale-115 ring-2 ring-white ring-offset-2 ring-offset-slate-900 shadow-md' : 'hover:scale-105 opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.color }}
                      aria-label="Select color"
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* 3.5 World Cities, Purchasable Stages & Small Arenas Selector */}
          <div className="bg-slate-800/45 border border-slate-700/60 rounded-2xl p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setCityId('all');
                    setStageNotice(null);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
                    cityId === 'all'
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  <Globe size={12} />
                  <span>كل الدول 🌍</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setCityId(CAR_ROADS_CITY.id);
                    setShowCarRoads(true);
                    setStageNotice(null);
                    if (!isTeamBased && playType !== 'local') {
                      updateLocalSlot(activeSlotIndex, { color: CAR_ROADS_CITY.primaryColor });
                    }
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
                    cityId === CAR_ROADS_CITY.id
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-sm'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  <Car size={12} className="text-amber-400" />
                  <span>طرق السيارات 🚗</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                {selectedCity && (
                  selectedCity.isRoadNetwork ? (
                    <svg viewBox="0 0 100 100" className="w-6 h-6 shrink-0 drop-shadow rounded-md bg-slate-950 border border-amber-400/70">
                      <path d="M22 6 V94 M50 6 V94 M78 6 V94 M6 22 H94 M6 50 H94 M6 78 H94" stroke="#64748B" strokeWidth="10" />
                      <path d="M22 6 V94 M50 6 V94 M78 6 V94 M6 22 H94 M6 50 H94 M6 78 H94" stroke="#F8FAFC" strokeWidth="1.5" strokeDasharray="5 4" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 100 100" className="w-6 h-6 shrink-0 drop-shadow">
                      <polygon
                        points={polygonToSvgPoints(selectedCity.polygon)}
                        fill={selectedCity.primaryColor}
                        fillOpacity={0.45}
                        stroke={selectedCity.borderColor}
                        strokeWidth={6}
                        strokeLinejoin="round"
                      />
                    </svg>
                  )
                )}
                <span>
                  {selectedCity
                    ? selectedCity.isRoadNetwork
                      ? '🛣️ شكل المنطقة: طرق وشوارع السيارات'
                      : `${selectedCity.flag} ${selectedCity.cityAr} (${selectedCity.countryAr})${
                          (selectedCity.sizeScale ?? 1) < 0.75 ? ' ⚡ صغيرة' : ''
                        }`
                    : 'اختر مرحلة أو دولة أو خريطة صغيرة'}
                </span>
              </div>
            </div>

            {/* Toggle for small car streets & traffic */}
            <div className="flex items-center justify-between bg-slate-900/60 border border-slate-700/50 rounded-xl px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShowCarRoads(!showCarRoads);
                }}
                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  showCarRoads
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
                }`}
              >
                {showCarRoads ? 'مفعّلة ✓' : 'معطّلة'}
              </button>
              <span className="text-[11px] font-semibold text-slate-300">
                🛣️ إظهار طرق صغيرة وحركة سيارات داخل المدينة
              </span>
            </div>

            {stageNotice && (
              <div className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-200 text-[11px] text-center font-semibold">
                {stageNotice}
              </div>
            )}

            {/* Search & Stage Filter */}
            <div className="flex flex-col gap-1.5">
              <div className="relative">
                <Search size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={cityQuery}
                  onChange={e => setCityQuery(e.target.value)}
                  placeholder="ابحث عن مرحلة صغيرة أو دولة أو حلبة..."
                  className="w-full pr-8 pl-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/70 text-xs text-white placeholder-slate-500 text-right focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex gap-1 overflow-x-auto pb-0.5">
                {STAGE_FILTER_TABS.map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStageFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      stageFilter === tab.id
                        ? tab.id === 'small'
                          ? 'bg-cyan-500 text-slate-950'
                          : tab.id === 'themed'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-indigo-600 text-white'
                        : 'bg-slate-900/70 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Stages & Cities Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
              {filteredCities.map(c => {
                const price = c.price || 0;
                const isUnlocked = price === 0 || (activeProgress.unlockedStages || []).includes(c.id);
                const canBuy = !isUnlocked && activeProgress.coins >= price;
                const isSelected = cityId === c.id;
                const isSmallStage = (c.sizeScale ?? 1) < 0.75;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      if (isUnlocked) {
                        sound.playClick();
                        setCityId(c.id);
                        setStageNotice(null);
                        if (!isTeamBased && playType !== 'local') {
                          updateLocalSlot(activeSlotIndex, { color: c.primaryColor });
                        }
                      } else if (canBuy) {
                        const ok = onUnlockStage(c.id, price, activeSlotIndex);
                        if (ok) {
                          sound.playUpgrade();
                          setCityId(c.id);
                          setStageNotice(null);
                          if (!isTeamBased && playType !== 'local') {
                            updateLocalSlot(activeSlotIndex, { color: c.primaryColor });
                          }
                        }
                      } else {
                        sound.playHit();
                        setStageNotice(`تحتاج ${price - activeProgress.coins} 💰 إضافية لشراء مرحلة "${c.cityAr}"!`);
                      }
                    }}
                    className={`relative flex flex-col items-center p-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 border-white ring-1 ring-white/60 shadow-md'
                        : isUnlocked
                        ? 'bg-slate-900/50 border-slate-700/50 hover:bg-slate-800/80'
                        : canBuy
                        ? 'bg-amber-500/10 border-amber-500/50 hover:bg-amber-500/20'
                        : 'bg-slate-950/60 border-slate-800/80 opacity-85'
                    }`}
                  >
                    {isSmallStage && (
                      <span className="absolute top-1 left-1 px-1 py-0.2 rounded bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-[8px] font-black leading-tight">
                        صغيرة⚡
                      </span>
                    )}
                    <svg viewBox="0 0 100 100" className="w-8 h-8 mb-0.5 drop-shadow-sm">
                      <polygon
                        points={polygonToSvgPoints(c.polygon)}
                        fill={c.primaryColor}
                        fillOpacity={isSelected ? 0.55 : 0.35}
                        stroke={c.borderColor}
                        strokeWidth={5.5}
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="flex items-center gap-1 text-[11px] font-bold text-slate-100 truncate max-w-full">
                      <span>{c.flag}</span>
                      <span className="truncate">{c.cityAr}</span>
                    </div>
                    <span className="text-[9px] text-slate-400 truncate max-w-full">{c.countryAr}</span>
                    {price > 0 && !isUnlocked ? (
                      <span className={`mt-0.5 text-[9px] font-mono font-bold flex items-center gap-0.5 ${canBuy ? 'text-amber-300' : 'text-slate-400'}`}>
                        <Lock size={9} />
                        <span>{price} 💰</span>
                      </span>
                    ) : (
                      <span className="mt-0.5 text-[9px] text-emerald-400 flex items-center gap-0.5">
                        {isSelected ? <Check size={9} /> : null}
                        <span>{price === 0 ? 'مجاني' : 'مفتوح'}</span>
                      </span>
                    )}
                    <div className="flex w-full h-1 rounded-full overflow-hidden mt-1">
                      {c.flagColors.map((hex, idx) => (
                        <span key={idx} className="flex-1 h-full" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Character Shapes Selector (48 skins across 4 categories) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-mono text-amber-300">
                💰 {activeProgress.coins} متاح (لاعب {activeSlotIndex + 1})
              </span>
              <label className="text-xs font-semibold text-slate-300">
                {`شخصيات لاعب ${activeSlotIndex + 1} (${SKINS.length} شخصية: حيوانات · أكل · أشكال · أبطال)`}
              </label>
            </div>
            {/* Character Category Filter Tabs */}
            <div className="flex gap-1 overflow-x-auto pb-1.5">
              {SKIN_CATEGORIES.map(cat => {
                const count = cat.id === 'all' ? SKINS.length : SKINS.filter(s => s.category === cat.id).length;
                const active = skinCategoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setSkinCategoryFilter(cat.id);
                    }}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-400'
                        : 'bg-slate-900/70 text-slate-300 border-slate-700/60 hover:text-white'
                    }`}
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.label}</span>
                    <span className="font-mono text-[9px] opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>
            {skinNotice && (
              <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-200 text-[11px] text-center font-semibold">
                {skinNotice}
              </div>
            )}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
              {filteredSkins.map(s => {
                const isBattlePassSkin = s.battlePassTier !== undefined;
                const isUnlocked = isBattlePassSkin
                  ? activeProgress.unlockedSkins.includes(s.id)
                  : s.price === 0 || activeProgress.unlockedSkins.includes(s.id);
                const isSelected = activeSkin === s.id;
                const canBuy = !isBattlePassSkin && !isUnlocked && activeProgress.coins >= s.price;

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (isUnlocked) {
                        sound.playClick();
                        updateLocalSlot(activeSlotIndex, { skin: s.id });
                        setSkinNotice(null);
                      } else if (isBattlePassSkin) {
                        sound.playClick();
                        setModalSlot(activeSlotIndex);
                        setShowBattlePassModal(true);
                      } else if (canBuy) {
                        const ok = onUnlockSkin(s.id, s.price, activeSlotIndex);
                        if (ok) {
                          sound.playUpgrade();
                          updateLocalSlot(activeSlotIndex, { skin: s.id });
                          setSkinNotice(null);
                        }
                      } else {
                        sound.playHit();
                        setSkinNotice(`تحتاج ${s.price - activeProgress.coins} 💰 إضافية لفتح "${s.name}" — اجمع من الساحة أو استلم دخل المدينة!`);
                      }
                    }}
                    className={`relative flex flex-col items-center gap-0.5 py-1.5 px-1 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                      isSelected
                        ? 'border-indigo-400 bg-indigo-500/25 text-white ring-1 ring-indigo-300/60'
                        : isUnlocked
                        ? isBattlePassSkin
                          ? 'border-fuchsia-400/60 bg-fuchsia-500/15 text-pink-100 hover:bg-fuchsia-500/25'
                          : 'border-slate-700/60 bg-slate-800/50 text-slate-300 hover:bg-slate-800 hover:text-white'
                        : isBattlePassSkin
                        ? 'border-fuchsia-500/45 bg-gradient-to-b from-fuchsia-950/60 to-purple-950/60 text-pink-200 hover:border-yellow-300/70'
                        : canBuy
                        ? 'border-amber-500/50 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                        : 'border-slate-800 bg-slate-900/70 text-slate-500 opacity-85'
                    }`}
                  >
                    <ShapePreview skin={s.id} color={activeColor} size={38} />
                    <span className="text-[10px] font-bold truncate max-w-full">{s.name}</span>
                    <span className="text-[9px] text-amber-300/90 truncate max-w-full">⚡ {s.abilityName}</span>
                    {isUnlocked ? (
                      <span className="text-[9px] text-emerald-400 flex items-center gap-0.5">
                        {isSelected ? <Check size={9} /> : null}
                        <span>{isBattlePassSkin ? 'الموسم 1 ✓' : s.price === 0 ? 'مجاني' : 'مفتوح'}</span>
                      </span>
                    ) : isBattlePassSkin ? (
                      <span className="text-[9px] font-bold flex items-center gap-0.5 text-yellow-200">
                        <Crown size={9} className="text-yellow-300" />
                        <span>{`موسم 1 · Lv.${s.battlePassTier}`}</span>
                      </span>
                    ) : (
                      <span className={`text-[9px] font-mono font-bold flex items-center gap-0.5 ${canBuy ? 'text-amber-300' : 'text-slate-400'}`}>
                        <Lock size={9} />
                        <span>{s.price} 💰</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Custom Bot Count Selector (1 to 1000 exact count by typing/slider/presets, plus 0 PvP in Local/Online; Hidden in 1v1 duel) */}
          {mode !== 'duel' && (
            <div className="space-y-2 bg-slate-800/35 border border-slate-700/50 rounded-2xl p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={botCountText}
                    data-no-enter-start="true"
                    onChange={e => {
                      const clean = normalizeDigits(e.target.value);
                      setBotCountText(clean);
                      if (clean !== '') {
                        const minVal = playType === 'solo' ? 1 : 0;
                        const parsed = parseInt(clean, 10);
                        const clamped = Math.max(minVal, Math.min(1000, parsed));
                        setBotCount(clamped);
                        if (parsed > 1000) {
                          setBotCountText('1000');
                        }
                      }
                    }}
                    onBlur={() => {
                      const minVal = playType === 'solo' ? 1 : 0;
                      const parsed = parseInt(botCountText, 10);
                      const clamped = Number.isNaN(parsed) ? minVal : Math.max(minVal, Math.min(1000, parsed));
                      setBotCount(clamped);
                      setBotCountText(String(clamped));
                    }}
                    placeholder="1-1000"
                    className="w-24 px-2.5 py-1 rounded-xl bg-slate-900 border border-indigo-400/60 text-amber-300 font-mono font-black text-sm text-center focus:outline-none focus:border-amber-400"
                  />
                  <span className="text-xs font-bold text-amber-400">
                    {botCount === 0 ? 'بدون بوتات (PvP ⚔️)' : `روبوت ${botCount === 1000 ? '⚡ (أقصى عدد)' : ''}`}
                  </span>
                </div>
                <label className="text-xs font-semibold text-slate-300 text-right">
                  اكتب عدد الروبوتات ({playType === 'solo' ? 'من 1 إلى 1000' : 'من 0 إلى 1000'})
                </label>
              </div>

              {/* Exact 1..1000 Range Slider */}
              <div className="space-y-1">
                <input
                  type="range"
                  min={playType === 'solo' ? 1 : 0}
                  max={1000}
                  step={1}
                  value={botCount}
                  onChange={e => {
                    const val = Number(e.target.value);
                    setBotCount(val);
                    setBotCountText(String(val));
                  }}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-400 px-0.5" dir="ltr">
                  <span>{playType === 'solo' ? '1' : '0'}</span>
                  <span>250</span>
                  <span>500</span>
                  <span>750</span>
                  <span>1000</span>
                </div>
              </div>

              {/* Quick Presets */}
              <div className="grid grid-cols-6 gap-1.5">
                {botOptions.map(cnt => {
                  const isSelected = botCount === cnt;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        setBotCount(cnt);
                        setBotCountText(String(cnt));
                      }}
                      className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                        isSelected
                          ? cnt === 1000
                            ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-300'
                            : 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-700/60'
                      }`}
                    >
                      {cnt === 0 ? '0 (PvP)' : cnt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Start Game Button */}
          <button
            type="button"
            data-start-cta="true"
            onClick={handleStartGame}
            disabled={
              (playType === 'local' && !isLocalPadRequirementMet) ||
              (playType === 'online' && Boolean(roomState) && !isOnlineHost && !roomState?.started)
            }
            className={`relative overflow-hidden w-full py-3.5 px-6 rounded-2xl font-black text-base flex items-center justify-center gap-2 shadow-lg transition-all ${
              (playType === 'local' && !isLocalPadRequirementMet) ||
              (playType === 'online' && Boolean(roomState) && !isOnlineHost && !roomState?.started)
                ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                : 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500 hover:from-emerald-400 hover:to-teal-300 text-slate-950 shadow-emerald-500/30 hover:shadow-emerald-400/45 hover:-translate-y-0.5 active:scale-98 cursor-pointer'
            }`}
          >
            <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-shimmer" />
            <Play size={18} className="relative fill-current" />
            <span className="relative">
              {playType === 'local'
                ? isLocalPadRequirementMet
                  ? `بدء لعب ${localPlayerCount} لاعبين (${localPlayerCount} شاشات)!`
                  : `وصّل ${requiredPadsForLocal - connectedPads.length} وحدة تحكم للبدء`
                : playType === 'online'
                ? !roomState
                  ? 'دخول / إنشاء غرفة الأونلاين'
                  : isOnlineHost
                  ? `بدء الجولة الأونلاين (${roomState.players.length} لاعبين)!`
                  : roomState.started
                  ? 'انضمام للجولة الجارية الآن!'
                  : 'في انتظار المضيف لبدء الجولة...'
                : `بدء التحدي الآن (${activeName.trim() || `لاعب ${selectedSoloSlot + 1}`})!`}
            </span>
          </button>
        </div>

        {/* Controls Info Footer */}
        <div className="mt-3 text-center text-xs text-slate-500 space-y-0.5">
          <p>🎮 اللعب الفردي: اختر أي لاعب (1–4) بفلوسه وقدراته · يد التحكم، اللمس، الماوس، أو WASD / الأسهم</p>
          <p>📺 اللعب المحلي: 2 لاعبين (إصبع + يد أو يدين) · 3-4 لاعبين (جميعهم بوحدات تحكم)</p>
        </div>
      </div>

      {showCityModal && (
        <CityUpgradeModal
          progress={(allProgress && allProgress[modalSlot]) || activeProgress}
          initialTab={modalTab}
          playerLabel={localConfigs[modalSlot]?.name || `لاعب ${modalSlot + 1}`}
          playerSlots={localConfigs
            .slice(0, playType === 'local' ? localPlayerCount : 4)
            .map((cfg, idx) => ({
              index: idx,
              name: cfg.name.trim() || `لاعب ${idx + 1}`,
              color: isTeamBased ? TEAMS[cfg.team].color : cfg.color,
              coins: ((allProgress && allProgress[idx]) || progress).coins
            }))}
          activeSlot={modalSlot}
          onSelectSlot={(s) => {
            setModalSlot(s);
            if (playType === 'local') {
              setEditingLocalSlot(s);
            } else {
              selectSoloSlot(s);
            }
          }}
          onUpgradeBuilding={(bId) => onUpgradeBuilding(bId, modalSlot)}
          onUpgradeAbility={() => onUpgradeAbility(modalSlot)}
          onUpgradeHeart={() => onUpgradeHeart(modalSlot)}
          onUpgradeExtra={(uId) => onUpgradeExtra(uId, modalSlot)}
          onClaimDaily={() => onClaimDaily(modalSlot)}
          onClose={() => setShowCityModal(false)}
        />
      )}

      {showBattlePassModal && (
        <BattlePassModal
          progress={(allProgress && allProgress[modalSlot]) || activeProgress}
          activeColor={localConfigs[modalSlot]?.color || activeColor}
          activeSkin={localConfigs[modalSlot]?.skin || activeSkin}
          activeSlot={modalSlot}
          playerSlots={localConfigs
            .slice(0, playType === 'local' ? localPlayerCount : 4)
            .map((cfg, idx) => ({
              index: idx,
              name: cfg.name.trim() || `لاعب ${idx + 1}`,
              color: isTeamBased ? TEAMS[cfg.team].color : cfg.color,
              coins: ((allProgress && allProgress[idx]) || progress).coins
            }))}
          onSelectSlot={(s) => {
            setModalSlot(s);
            if (playType === 'local') {
              setEditingLocalSlot(s);
            } else {
              selectSoloSlot(s);
            }
          }}
          onUnlockPremium={() => (onUnlockSeasonPremium ? onUnlockSeasonPremium(modalSlot) : false)}
          onClaimReward={(tier, track) =>
            onClaimSeasonReward ? onClaimSeasonReward(tier, track, modalSlot) : false
          }
          onClaimAll={() => (onClaimAllSeasonRewards ? onClaimAllSeasonRewards(modalSlot) : 0)}
          onEquipSkin={(skinId) => {
            updateLocalSlot(modalSlot, { skin: skinId });
          }}
          onClose={() => setShowBattlePassModal(false)}
        />
      )}
    </div>
  );
};
