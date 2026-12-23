/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GameEngine } from './game/GameEngine';
import { onlineClient } from './game/onlineClient';
import { GameSettings, GameStats } from './types/game';
import { StartMenu } from './components/StartMenu';
import { GameCanvas } from './components/GameCanvas';
import { HUD } from './components/HUD';
import { Minimap } from './components/Minimap';
import { GameOverModal } from './components/GameOverModal';
import { PauseMenu } from './components/PauseMenu';
import {
  CITY_BUILDINGS,
  CityBuildingId,
  EXTRA_UPGRADES,
  ExtraUpgradeId,
  MAX_ABILITY_LEVEL,
  MAX_HEART_LEVEL,
  PlayerProgress,
  canClaimDailyReward,
  getAbilityUpgradeCost,
  getBuildingUpgradeCost,
  getDailyIncome,
  getExtraUpgradeCost,
  getHeartUpgradeCost,
  loadAllPlayersProgress,
  loadPlayerProfiles,
  loadSelectedPlayerSlot,
  savePlayerProgress,
  saveSelectedPlayerSlot
} from './utils/playerProgress';
import {
  BattlePassTrack,
  SEASON_1_TIERS,
  SEASON_PREMIUM_COST,
  calculateMatchSeasonXp,
  canClaimTierReward,
  getRewardForTier
} from './utils/battlePass';

type GameState = 'MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

const initialSavedSlot = loadSelectedPlayerSlot();
const initialSavedProfiles = loadPlayerProfiles();
const initialActiveProfile = initialSavedProfiles[initialSavedSlot] || initialSavedProfiles[0];

const DEFAULT_SETTINGS: GameSettings = {
  mode: 'teams', // Start in requested teams mode or ffa
  botCount: 1000, // Requested 1000 bots!
  selectedTeam: initialActiveProfile?.team || 'blue',
  playerName: initialActiveProfile?.name || `لاعب ${initialSavedSlot + 1}`,
  playerSkin: initialActiveProfile?.skin || 'classic',
  playerColor: initialActiveProfile?.color || '#3B82F6',
  soundEnabled: true,
  showMinimap: true,
  cityId: 'all',
  activeSlot: initialSavedSlot
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [lastStats, setLastStats] = useState<GameStats | null>(null);
  const [allProgress, setAllProgress] = useState<PlayerProgress[]>(() => loadAllPlayersProgress());
  const progress = allProgress[Math.max(0, Math.min(3, settings.activeSlot ?? 0))] || allProgress[0];

  const engineRef = useRef<GameEngine | null>(null);

  useEffect(() => {
    allProgress.forEach((p, idx) => savePlayerProgress(p, idx));
  }, [allProgress]);

  const updateSlotProgress = useCallback(
    (playerSlot: number, updater: (prev: PlayerProgress) => PlayerProgress) => {
      const safeSlot = Math.max(0, Math.min(3, playerSlot));
      setAllProgress(prev => prev.map((p, idx) => (idx === safeSlot ? updater(p) : p)));
    },
    []
  );

  const handleAddCoins = useCallback((amount: number, playerSlot: number = 0) => {
    if (amount <= 0) return;
    updateSlotProgress(playerSlot, prev => ({
      ...prev,
      coins: prev.coins + amount,
      lifetimeCoins: prev.lifetimeCoins + amount
    }));
  }, [updateSlotProgress]);

  const handleUnlockSkin = useCallback((skinId: string, price: number, playerSlot: number = 0): boolean => {
    const safeSlot = Math.max(0, Math.min(3, playerSlot));
    const target = allProgress[safeSlot] || allProgress[0];
    if (target.unlockedSkins.includes(skinId)) return true;
    if (target.coins < price) return false;
    updateSlotProgress(safeSlot, prev => {
      if (prev.unlockedSkins.includes(skinId) || prev.coins < price) return prev;
      return {
        ...prev,
        coins: prev.coins - price,
        unlockedSkins: [...prev.unlockedSkins, skinId]
      };
    });
    return true;
  }, [allProgress, updateSlotProgress]);

  const handleUpgradeBuilding = useCallback((buildingId: CityBuildingId, playerSlot: number = 0) => {
    const cfg = CITY_BUILDINGS.find(b => b.id === buildingId);
    if (!cfg) return;
    updateSlotProgress(playerSlot, prev => {
      const currLvl = prev.buildings[buildingId] || 0;
      if (currLvl >= cfg.maxLevel) return prev;
      const cost = getBuildingUpgradeCost(cfg, currLvl);
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        buildings: {
          ...prev.buildings,
          [buildingId]: currLvl + 1
        }
      };
    });
  }, [updateSlotProgress]);

  const handleUnlockStage = useCallback((stageId: string, price: number, playerSlot: number = 0): boolean => {
    const safeSlot = Math.max(0, Math.min(3, playerSlot));
    const target = allProgress[safeSlot] || allProgress[0];
    if (price <= 0 || target.unlockedStages?.includes(stageId)) return true;
    if (target.coins < price) return false;
    updateSlotProgress(safeSlot, prev => {
      if (prev.unlockedStages?.includes(stageId) || prev.coins < price) return prev;
      return {
        ...prev,
        coins: prev.coins - price,
        unlockedStages: [...(prev.unlockedStages || []), stageId]
      };
    });
    return true;
  }, [allProgress, updateSlotProgress]);

  const handleUpgradeAbility = useCallback((playerSlot: number = 0) => {
    updateSlotProgress(playerSlot, prev => {
      const curr = prev.abilityLevel || 0;
      if (curr >= MAX_ABILITY_LEVEL) return prev;
      const cost = getAbilityUpgradeCost(curr);
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        abilityLevel: curr + 1
      };
    });
  }, [updateSlotProgress]);

  const handleUpgradeHeart = useCallback((playerSlot: number = 0) => {
    updateSlotProgress(playerSlot, prev => {
      const curr = prev.heartLevel || 0;
      if (curr >= MAX_HEART_LEVEL) return prev;
      const cost = getHeartUpgradeCost(curr);
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        heartLevel: curr + 1
      };
    });
  }, [updateSlotProgress]);

  const handleUpgradeExtra = useCallback((upgradeId: ExtraUpgradeId, playerSlot: number = 0) => {
    const cfg = EXTRA_UPGRADES.find(u => u.id === upgradeId);
    if (!cfg) return;
    updateSlotProgress(playerSlot, prev => {
      const currLvl = prev.upgrades?.[upgradeId] || 0;
      if (currLvl >= cfg.maxLevel) return prev;
      const cost = getExtraUpgradeCost(cfg, currLvl);
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        upgrades: {
          ...prev.upgrades,
          [upgradeId]: currLvl + 1
        }
      };
    });
  }, [updateSlotProgress]);

  const handleClaimDaily = useCallback((playerSlot: number = 0): number => {
    const safeSlot = Math.max(0, Math.min(3, playerSlot));
    const target = allProgress[safeSlot] || allProgress[0];
    const now = Date.now();
    if (!canClaimDailyReward(target, now)) return 0;
    const income = getDailyIncome(target.buildings);
    updateSlotProgress(safeSlot, prev => {
      if (!canClaimDailyReward(prev, now)) return prev;
      const actualIncome = getDailyIncome(prev.buildings);
      return {
        ...prev,
        coins: prev.coins + actualIncome,
        lifetimeCoins: prev.lifetimeCoins + actualIncome,
        lastDailyClaimAt: now,
        totalDailyClaims: prev.totalDailyClaims + 1
      };
    });
    return income;
  }, [allProgress, updateSlotProgress]);

  const handleUnlockSeasonPremium = useCallback((playerSlot: number = 0): boolean => {
    const safeSlot = Math.max(0, Math.min(3, playerSlot));
    const target = allProgress[safeSlot] || allProgress[0];
    if (target.seasonPremiumUnlocked) return true;
    if (target.coins < SEASON_PREMIUM_COST) return false;
    updateSlotProgress(safeSlot, prev => {
      if (prev.seasonPremiumUnlocked || prev.coins < SEASON_PREMIUM_COST) return prev;
      return {
        ...prev,
        coins: prev.coins - SEASON_PREMIUM_COST,
        seasonPremiumUnlocked: true
      };
    });
    return true;
  }, [allProgress, updateSlotProgress]);

  const handleClaimSeasonReward = useCallback(
    (tier: number, track: BattlePassTrack, playerSlot: number = 0): boolean => {
      const safeSlot = Math.max(0, Math.min(3, playerSlot));
      const target = allProgress[safeSlot] || allProgress[0];
      if (!canClaimTierReward(target, tier, track)) return false;
      const reward = getRewardForTier(tier, track);
      if (!reward) return false;

      updateSlotProgress(safeSlot, prev => {
        if (!canClaimTierReward(prev, tier, track)) return prev;
        const nextClaimedFree =
          track === 'free'
            ? Array.from(new Set([...(prev.seasonClaimedFree || []), tier]))
            : [...(prev.seasonClaimedFree || [])];
        const nextClaimedPremium =
          track === 'premium'
            ? Array.from(new Set([...(prev.seasonClaimedPremium || []), tier]))
            : [...(prev.seasonClaimedPremium || [])];
        const coinsAdd = reward.type === 'coins' ? reward.coins || 0 : 0;
        const nextSkins =
          reward.type === 'skin' && reward.skinId && !prev.unlockedSkins.includes(reward.skinId)
            ? [...prev.unlockedSkins, reward.skinId]
            : prev.unlockedSkins;
        return {
          ...prev,
          coins: prev.coins + coinsAdd,
          lifetimeCoins: prev.lifetimeCoins + coinsAdd,
          unlockedSkins: nextSkins,
          seasonClaimedFree: nextClaimedFree,
          seasonClaimedPremium: nextClaimedPremium
        };
      });
      return true;
    },
    [allProgress, updateSlotProgress]
  );

  const handleClaimAllSeasonRewards = useCallback(
    (playerSlot: number = 0): number => {
      const safeSlot = Math.max(0, Math.min(3, playerSlot));
      const target = allProgress[safeSlot] || allProgress[0];
      let claimedCount = 0;
      for (const row of SEASON_1_TIERS) {
        if (canClaimTierReward(target, row.tier, 'free')) claimedCount++;
        if (canClaimTierReward(target, row.tier, 'premium')) claimedCount++;
      }
      if (claimedCount === 0) return 0;

      updateSlotProgress(safeSlot, prev => {
        const nextFree = new Set(prev.seasonClaimedFree || []);
        const nextPrem = new Set(prev.seasonClaimedPremium || []);
        const nextSkins = new Set(prev.unlockedSkins || []);
        let coinsAdd = 0;
        for (const row of SEASON_1_TIERS) {
          if (canClaimTierReward(prev, row.tier, 'free')) {
            nextFree.add(row.tier);
            if (row.free.type === 'coins') coinsAdd += row.free.coins || 0;
            if (row.free.type === 'skin' && row.free.skinId) nextSkins.add(row.free.skinId);
          }
          if (canClaimTierReward(prev, row.tier, 'premium')) {
            nextPrem.add(row.tier);
            if (row.premium.type === 'coins') coinsAdd += row.premium.coins || 0;
            if (row.premium.type === 'skin' && row.premium.skinId) nextSkins.add(row.premium.skinId);
          }
        }
        return {
          ...prev,
          coins: prev.coins + coinsAdd,
          lifetimeCoins: prev.lifetimeCoins + coinsAdd,
          unlockedSkins: Array.from(nextSkins),
          seasonClaimedFree: Array.from(nextFree),
          seasonClaimedPremium: Array.from(nextPrem)
        };
      });
      return claimedCount;
    },
    [allProgress, updateSlotProgress]
  );

  // Initialize or reset Game Engine
  const startGame = (newSettings: GameSettings) => {
    const soloSlot = Math.max(0, Math.min(3, newSettings.activeSlot ?? loadSelectedPlayerSlot()));
    saveSelectedPlayerSlot(soloSlot);
    const soloProg = allProgress[soloSlot] || progress;
    const enrichedLocals = newSettings.localPlayers?.map((lp, idx) => ({
      ...lp,
      abilityLevel: lp.abilityLevel ?? allProgress[idx]?.abilityLevel ?? 0,
      heartLevel: lp.heartLevel ?? allProgress[idx]?.heartLevel ?? 0,
      upgrades: lp.upgrades ?? allProgress[idx]?.upgrades
    }));
    const mergedSettings: GameSettings = {
      ...newSettings,
      activeSlot: soloSlot,
      localPlayers: enrichedLocals,
      abilityLevel: newSettings.abilityLevel ?? soloProg.abilityLevel,
      heartLevel: newSettings.heartLevel ?? soloProg.heartLevel,
      upgrades: newSettings.upgrades ?? soloProg.upgrades
    };
    setSettings(mergedSettings);
    if (!engineRef.current) {
      engineRef.current = new GameEngine(mergedSettings);
    } else {
      engineRef.current.reset(mergedSettings);
    }

    engineRef.current.onCoinCollect = (amount, _total, playerSlot = soloSlot) => {
      handleAddCoins(amount, playerSlot);
    };

    engineRef.current.onGameOver = (stats) => {
      const seasonXpEarned = calculateMatchSeasonXp(stats);
      updateSlotProgress(soloSlot, prev => ({
        ...prev,
        seasonXp: (prev.seasonXp || 0) + seasonXpEarned
      }));
      setLastStats({ ...stats, seasonXpEarned });
      setGameState('GAME_OVER');
    };

    setGameState('PLAYING');
  };

  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;

  const handlePause = useCallback(() => {
    if (gameStateRef.current === 'PLAYING' && engineRef.current) {
      engineRef.current.isPaused = true;
      setGameState('PAUSED');
    }
  }, []);

  const handleResume = useCallback(() => {
    if (gameStateRef.current === 'PAUSED' && engineRef.current) {
      engineRef.current.isPaused = false;
      setGameState('PLAYING');
    }
  }, []);

  const handleRestart = useCallback(() => {
    if (engineRef.current) {
      const soloSlot = Math.max(0, Math.min(3, settings.activeSlot ?? 0));
      const soloProg = allProgress[soloSlot] || progress;
      const updatedLocals = settings.localPlayers?.map((lp, idx) => ({
        ...lp,
        abilityLevel: allProgress[idx]?.abilityLevel ?? lp.abilityLevel ?? 0,
        heartLevel: allProgress[idx]?.heartLevel ?? lp.heartLevel ?? 0,
        upgrades: allProgress[idx]?.upgrades ?? lp.upgrades
      }));
      if (settings.isOnline && onlineClient.isConnected && onlineClient.roomState) {
        if (onlineClient.roomState.hostId === onlineClient.myId) {
          onlineClient.startMatch({
            mode: settings.mode === 'duel' ? 'ffa' : settings.mode,
            cityId: settings.cityId || 'all',
            botCount: settings.botCount,
            showCarRoads: Boolean(settings.showCarRoads),
            groupFormat: settings.onlineGroupFormat,
            teamsZone: settings.teamsZone,
            zoneTeams: settings.zoneTeams,
            zoneSpeed: settings.zoneSpeed,
            gameSpeed: settings.gameSpeed,
            startingHearts: settings.startingHearts,
            lootDensity: settings.lootDensity,
            onlineContinueAfterDeath: settings.onlineContinueAfterDeath ?? true
          });
          return;
        }
      }
      engineRef.current.reset({
        ...settings,
        activeSlot: soloSlot,
        localPlayers: updatedLocals,
        abilityLevel: soloProg.abilityLevel,
        heartLevel: soloProg.heartLevel,
        upgrades: soloProg.upgrades
      });
      setGameState('PLAYING');
    }
  }, [settings, allProgress, progress]);

  const handleFinishMatch = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.finishMatch();
    }
  }, []);

  const handleBackToMenu = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.isRunning = false;
      engineRef.current.disconnectOnline();
    }
    // Keep the online group & chat intact until the user explicitly clicks "Leave Group"
    if (settings.isOnline && onlineClient.isConnected && onlineClient.roomState) {
      onlineClient.returnToLobby();
    }
    setGameState('MENU');
  }, [settings.isOnline]);

  // Listen for host restarting a fresh round while peers are still on GameOver screen
  useEffect(() => {
    if (gameState !== 'GAME_OVER' || !settings.isOnline) return;
    onlineClient.patchHandlers({
      onMatchStarted: (payload) => {
        const soloSlot = Math.max(0, Math.min(3, settings.activeSlot ?? 0));
        const soloProg = allProgress[soloSlot] || progress;
        startGame({
          ...settings,
          mode: payload.mode,
          botCount: payload.botCount,
          cityId: payload.cityId,
          showCarRoads: payload.showCarRoads,
          onlineGroupFormat: payload.groupFormat || settings.onlineGroupFormat,
          initialOnlinePlayers: payload.players,
          abilityLevel: soloProg.abilityLevel,
          heartLevel: soloProg.heartLevel,
          upgrades: soloProg.upgrades,
          teamsZone: payload.teamsZone ?? settings.teamsZone,
          zoneTeams: payload.zoneTeams ?? settings.zoneTeams,
          zoneSpeed: payload.zoneSpeed ?? settings.zoneSpeed,
          gameSpeed: payload.gameSpeed ?? settings.gameSpeed,
          startingHearts: payload.startingHearts ?? settings.startingHearts,
          lootDensity: payload.lootDensity ?? settings.lootDensity,
          onlineContinueAfterDeath: payload.onlineContinueAfterDeath ?? settings.onlineContinueAfterDeath ?? true,
          matchSeed: payload.matchSeed,
          matchStartTime: payload.matchStartTime,
          serverTimeOffsetMs: onlineClient.serverTimeOffsetMs,
          onlineHostId: payload.hostId
        });
      }
    });
    return () => {
      if (gameStateRef.current !== 'MENU') {
        onlineClient.patchHandlers({ onMatchStarted: undefined });
      }
    };
  }, [gameState, settings, allProgress, progress]);

  return (
    <main className="w-screen h-screen overflow-hidden bg-slate-950 font-sans select-none text-slate-100">
      {gameState === 'MENU' && (
        <StartMenu
          settings={settings}
          progress={progress}
          allProgress={allProgress}
          onSelectActiveSlot={(slot) => {
            const safeSlot = Math.max(0, Math.min(3, slot));
            saveSelectedPlayerSlot(safeSlot);
            setSettings(prev => ({ ...prev, activeSlot: safeSlot }));
          }}
          onUnlockSkin={handleUnlockSkin}
          onUnlockStage={handleUnlockStage}
          onUpgradeBuilding={handleUpgradeBuilding}
          onUpgradeAbility={handleUpgradeAbility}
          onUpgradeHeart={handleUpgradeHeart}
          onUpgradeExtra={handleUpgradeExtra}
          onClaimDaily={handleClaimDaily}
          onUnlockSeasonPremium={handleUnlockSeasonPremium}
          onClaimSeasonReward={handleClaimSeasonReward}
          onClaimAllSeasonRewards={handleClaimAllSeasonRewards}
          onStart={startGame}
        />
      )}

      {(gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'GAME_OVER') && engineRef.current && (
        <div className="relative w-full h-full">
          {/* Canvas Engine */}
          <GameCanvas
            engine={engineRef.current}
            onPause={handlePause}
          />

          {/* Game HUD */}
          <HUD
            engine={engineRef.current}
            onPause={handlePause}
            onFinishMatch={handleFinishMatch}
          />

          {/* Minimap */}
          {settings.showMinimap && (
            <Minimap engine={engineRef.current} />
          )}

          {/* Pause Menu Modal */}
          {gameState === 'PAUSED' && (
            <PauseMenu
              onResume={handleResume}
              onRestart={handleRestart}
              onFinishMatch={handleFinishMatch}
              onHome={handleBackToMenu}
            />
          )}

          {/* Game Over Modal */}
          {gameState === 'GAME_OVER' && lastStats && (
            <GameOverModal
              stats={lastStats}
              mode={settings.mode}
              onPlayAgain={handleRestart}
              onHome={handleBackToMenu}
            />
          )}
        </div>
      )}
    </main>
  );
}
