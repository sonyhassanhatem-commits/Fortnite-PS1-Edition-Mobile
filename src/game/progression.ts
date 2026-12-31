export type QuestMetric = 'elims' | 'matches' | 'builds' | 'damage' | 'chests' | 'wins' | 'reboots';

export interface BattlePassTier {
  tier: number;
  title: string;
  rewardLabel: string;
  rewardType: 'badge' | 'title' | 'stars' | 'banner' | 'crown';
  accent: string;
}

export interface DailyQuestDef {
  id: string;
  label: string;
  metric: QuestMetric;
  goal: number;
  xpReward: number;
}

export interface DailyQuestState extends DailyQuestDef {
  progress: number;
  claimed: boolean;
}

export interface ProgressionState {
  xp: number;
  dateKey: string;
  quests: DailyQuestState[];
  totalMatches: number;
  totalWins: number;
  totalElims: number;
  totalDamage: number;
  totalBuilds: number;
  totalReboots: number;
}

export interface MatchStatsForProgression {
  xpEarned: number;
  eliminations: number;
  damageDealt: number;
  structuresBuilt: number;
  chestsOpened: number;
  victory: boolean;
  rebootsDone: number;
}

export const XP_PER_TIER = 1000;
export const MAX_PASS_TIER = 15;
const STORAGE_KEY = 'fortnite_ps1_progression_v1';

export const BATTLE_PASS_TIERS: BattlePassTier[] = [
  { tier: 1, title: 'Rookie Drop', rewardLabel: 'Recruit Emblem', rewardType: 'badge', accent: '#38bdf8' },
  { tier: 2, title: 'Storm Scout', rewardLabel: '100 V-Stars', rewardType: 'stars', accent: '#facc15' },
  { tier: 3, title: 'Wood Chopper', rewardLabel: 'Lumber Banner', rewardType: 'banner', accent: '#4ade80' },
  { tier: 4, title: 'Dusty Survivor', rewardLabel: 'Title: OG Dropper', rewardType: 'title', accent: '#60a5fa' },
  { tier: 5, title: 'Crank Specialist', rewardLabel: '200 V-Stars', rewardType: 'stars', accent: '#facc15' },
  { tier: 6, title: 'Loot Hound', rewardLabel: 'Chest Icon', rewardType: 'badge', accent: '#a78bfa' },
  { tier: 7, title: 'Canyon Drifter', rewardLabel: 'Mirage Banner', rewardType: 'banner', accent: '#fb923c' },
  { tier: 8, title: 'Headshot Ace', rewardLabel: 'Title: Beam Master', rewardType: 'title', accent: '#f87171' },
  { tier: 9, title: 'Storm Runner', rewardLabel: '300 V-Stars', rewardType: 'stars', accent: '#facc15' },
  { tier: 10, title: 'Zone Tactician', rewardLabel: 'Rift Emblem', rewardType: 'badge', accent: '#22d3ee' },
  { tier: 11, title: 'Reboot Hero', rewardLabel: 'Card Banner', rewardType: 'banner', accent: '#34d399' },
  { tier: 12, title: 'Box Fighter', rewardLabel: 'Title: Sweat Legend', rewardType: 'title', accent: '#c084fc' },
  { tier: 13, title: 'High Ground King', rewardLabel: '500 V-Stars', rewardType: 'stars', accent: '#facc15' },
  { tier: 14, title: 'PS1 Veteran', rewardLabel: '98 Classic Banner', rewardType: 'banner', accent: '#38bdf8' },
  { tier: 15, title: 'Victory Royale', rewardLabel: 'Golden Crown', rewardType: 'crown', accent: '#facc15' },
];

const QUEST_POOL: DailyQuestDef[] = [
  { id: 'q_elims_3', label: 'Get 3 eliminations', metric: 'elims', goal: 3, xpReward: 350 },
  { id: 'q_elims_6', label: 'Get 6 eliminations', metric: 'elims', goal: 6, xpReward: 600 },
  { id: 'q_matches_2', label: 'Play 2 matches', metric: 'matches', goal: 2, xpReward: 300 },
  { id: 'q_builds_15', label: 'Build 15 structures', metric: 'builds', goal: 15, xpReward: 300 },
  { id: 'q_builds_30', label: 'Build 30 structures', metric: 'builds', goal: 30, xpReward: 500 },
  { id: 'q_dmg_400', label: 'Deal 400 damage', metric: 'damage', goal: 400, xpReward: 350 },
  { id: 'q_dmg_800', label: 'Deal 800 damage', metric: 'damage', goal: 800, xpReward: 550 },
  { id: 'q_chests_3', label: 'Open 3 chests', metric: 'chests', goal: 3, xpReward: 300 },
  { id: 'q_win_1', label: 'Win 1 match', metric: 'wins', goal: 1, xpReward: 750 },
  { id: 'q_reboot_1', label: 'Reboot or revive 1 ally', metric: 'reboots', goal: 1, xpReward: 400 },
];

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function generateDailyQuests(dateKey: string): DailyQuestState[] {
  const seed = hashDateKey(dateKey);
  const picked: DailyQuestState[] = [];
  const usedMetrics = new Set<QuestMetric>();
  for (let step = 0; step < QUEST_POOL.length && picked.length < 3; step++) {
    const idx = (seed + step * 3) % QUEST_POOL.length;
    const def = QUEST_POOL[idx];
    if (usedMetrics.has(def.metric)) continue;
    usedMetrics.add(def.metric);
    picked.push({ ...def, progress: 0, claimed: false });
  }
  return picked;
}

export function createInitialProgression(dateKey: string = getTodayDateKey()): ProgressionState {
  return {
    xp: 0,
    dateKey,
    quests: generateDailyQuests(dateKey),
    totalMatches: 0,
    totalWins: 0,
    totalElims: 0,
    totalDamage: 0,
    totalBuilds: 0,
    totalReboots: 0,
  };
}

export function ensureDailyQuests(state: ProgressionState, todayKey: string = getTodayDateKey()): ProgressionState {
  if (state.dateKey === todayKey && Array.isArray(state.quests) && state.quests.length > 0) {
    return state;
  }
  return {
    ...state,
    dateKey: todayKey,
    quests: generateDailyQuests(todayKey),
  };
}

export function getBattlePassStatus(xp: number): {
  tier: number;
  maxTier: number;
  xpIntoTier: number;
  xpNeeded: number;
  progressPct: number;
  nextReward: BattlePassTier;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const rawTier = Math.floor(safeXp / XP_PER_TIER) + 1;
  const tier = Math.min(MAX_PASS_TIER, rawTier);
  const xpIntoTier = tier >= MAX_PASS_TIER ? XP_PER_TIER : safeXp % XP_PER_TIER;
  const progressPct = Math.min(100, Math.round((xpIntoTier / XP_PER_TIER) * 100));
  const nextReward = BATTLE_PASS_TIERS[Math.min(BATTLE_PASS_TIERS.length - 1, tier - 1)];
  return {
    tier,
    maxTier: MAX_PASS_TIER,
    xpIntoTier,
    xpNeeded: XP_PER_TIER,
    progressPct,
    nextReward,
  };
}

export function recordMatchProgression(
  prevState: ProgressionState,
  stats: MatchStatsForProgression,
  todayKey: string = getTodayDateKey()
): {
  state: ProgressionState;
  xpAdded: number;
  tierBefore: number;
  tierAfter: number;
  leveledUp: boolean;
} {
  const base = ensureDailyQuests(prevState, todayKey);
  const tierBefore = getBattlePassStatus(base.xp).tier;
  const xpAdded = Math.max(0, Math.round(stats.xpEarned));
  const updatedQuests = base.quests.map((q) => {
    if (q.claimed) return q;
    let delta = 0;
    switch (q.metric) {
      case 'elims':
        delta = stats.eliminations;
        break;
      case 'matches':
        delta = 1;
        break;
      case 'builds':
        delta = stats.structuresBuilt;
        break;
      case 'damage':
        delta = Math.round(stats.damageDealt);
        break;
      case 'chests':
        delta = stats.chestsOpened;
        break;
      case 'wins':
        delta = stats.victory ? 1 : 0;
        break;
      case 'reboots':
        delta = stats.rebootsDone;
        break;
    }
    return { ...q, progress: Math.min(q.goal, q.progress + Math.max(0, delta)) };
  });

  const nextState: ProgressionState = {
    ...base,
    xp: base.xp + xpAdded,
    quests: updatedQuests,
    totalMatches: base.totalMatches + 1,
    totalWins: base.totalWins + (stats.victory ? 1 : 0),
    totalElims: base.totalElims + Math.max(0, stats.eliminations),
    totalDamage: base.totalDamage + Math.max(0, Math.round(stats.damageDealt)),
    totalBuilds: base.totalBuilds + Math.max(0, stats.structuresBuilt),
    totalReboots: base.totalReboots + Math.max(0, stats.rebootsDone),
  };
  const tierAfter = getBattlePassStatus(nextState.xp).tier;
  return {
    state: nextState,
    xpAdded,
    tierBefore,
    tierAfter,
    leveledUp: tierAfter > tierBefore,
  };
}

export function claimQuestReward(
  prevState: ProgressionState,
  questId: string
): { state: ProgressionState; awardedXp: number } {
  const target = prevState.quests.find((q) => q.id === questId);
  if (!target || target.claimed || target.progress < target.goal) {
    return { state: prevState, awardedXp: 0 };
  }
  const nextState: ProgressionState = {
    ...prevState,
    xp: prevState.xp + target.xpReward,
    quests: prevState.quests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
  };
  return { state: nextState, awardedXp: target.xpReward };
}

export function loadProgression(): ProgressionState {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgression(today);
    const parsed = JSON.parse(raw) as Partial<ProgressionState>;
    const merged: ProgressionState = {
      ...createInitialProgression(today),
      ...parsed,
      quests: Array.isArray(parsed.quests) ? parsed.quests : generateDailyQuests(today),
    };
    return ensureDailyQuests(merged, today);
  } catch {
    return createInitialProgression(today);
  }
}

export function saveProgression(state: ProgressionState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
