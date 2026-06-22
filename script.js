/* =====================================================================
   ASCEND — RPG ENGINE
   A self-improvement RPG inspired by Solo Leveling + Habitica.
   Sections:
     1. Data definitions (classes, skills, bosses, pets, items, seasons...)
     2. State + persistence
     3. Audio
     4. Core game math (XP, rank, reputation)
     5. Render functions (per panel)
     6. Game systems (quests, skills, bosses, dungeons, pets, season, arcade)
     7. Event handlers + init
   ===================================================================== */

(() => {
"use strict";

/* =====================================================================
   1. DATA DEFINITIONS
   ===================================================================== */

const RANKS = ["E", "D", "C", "B", "A", "S", "SS", "SSS"];
const RANK_LEVEL_THRESHOLDS = [1, 10, 20, 35, 50, 70, 90, 100];

const REPUTATION_TIERS = ["Novice", "Student", "Fighter", "Warrior", "Master", "Legend", "Myth"];
const REPUTATION_THRESHOLDS = [0, 5, 15, 30, 50, 80, 120]; // total quests completed

const CLASSES = {
  athlete: {
    name: "Athlete", icon: "🏃",
    desc: "Bonus Strength gains. Builds Energy faster.",
    passive: "STR XP +15%, Energy regen +1/day",
    statBonus: { strength: 1.15 },
    quests: [
      { id: "ath_q1", name: "50 Pushups", xp: 18, coins: 8, stat: "strength", diff: "medium" },
      { id: "ath_q2", name: "5K Run", xp: 30, coins: 15, stat: "strength", diff: "hard" },
      { id: "ath_q3", name: "Stretch 10 minutes", xp: 10, coins: 4, stat: "strength", diff: "easy" }
    ]
  },
  programmer: {
    name: "Programmer", icon: "💻",
    desc: "Bonus Intelligence gains. Profession ladder unlocked first.",
    passive: "INT XP +15%, Coin gain from coding quests +10%",
    statBonus: { intelligence: 1.15 },
    quests: [
      { id: "prog_q1", name: "Code for 1 hour", xp: 22, coins: 12, stat: "intelligence", diff: "medium" },
      { id: "prog_q2", name: "Solve a coding problem", xp: 18, coins: 10, stat: "intelligence", diff: "medium" },
      { id: "prog_q3", name: "Read documentation", xp: 12, coins: 6, stat: "intelligence", diff: "easy" }
    ]
  },
  scientist: {
    name: "Scientist", icon: "🔬",
    desc: "Bonus Perception gains. Better minigame rewards.",
    passive: "PER XP +15%, Arcade rewards +10%",
    statBonus: { perception: 1.15 },
    quests: [
      { id: "sci_q1", name: "Study for 1 hour", xp: 20, coins: 10, stat: "intelligence", diff: "medium" },
      { id: "sci_q2", name: "Learn a new fact", xp: 8, coins: 4, stat: "perception", diff: "easy" },
      { id: "sci_q3", name: "Run an experiment / analysis", xp: 25, coins: 14, stat: "perception", diff: "hard" }
    ]
  },
  entrepreneur: {
    name: "Entrepreneur", icon: "💼",
    desc: "Bonus Coin gains across the board.",
    passive: "Coins +20% from all quests",
    statBonus: {},
    coinMult: 1.2,
    quests: [
      { id: "ent_q1", name: "Work on your project 1hr", xp: 20, coins: 16, stat: "intelligence", diff: "medium" },
      { id: "ent_q2", name: "Reach out to a contact", xp: 12, coins: 10, stat: "perception", diff: "easy" },
      { id: "ent_q3", name: "Plan next week's goals", xp: 15, coins: 8, stat: "intelligence", diff: "easy" }
    ]
  },
  artist: {
    name: "Artist", icon: "🎨",
    desc: "Bonus Mood from quests. Unique cosmetic flavor.",
    passive: "Mood gain from quests +25%",
    statBonus: {},
    moodMult: 1.25,
    quests: [
      { id: "art_q1", name: "Create for 30 minutes", xp: 18, coins: 9, stat: "perception", diff: "medium" },
      { id: "art_q2", name: "Study a master's work", xp: 12, coins: 6, stat: "intelligence", diff: "easy" },
      { id: "art_q3", name: "Finish a piece", xp: 28, coins: 16, stat: "perception", diff: "hard" }
    ]
  }
};

const DAILY_QUEST_TEMPLATES = [
  { id: "d_wake", name: "Wake up before 8 AM", icon: "🌅", xp: 10, coins: 5, stat: "perception", diff: "easy" },
  { id: "d_water", name: "Drink 2L of water", icon: "💧", xp: 8, coins: 4, stat: "perception", diff: "easy" },
  { id: "d_exercise", name: "Exercise 20+ minutes", icon: "💪", xp: 20, coins: 10, stat: "strength", diff: "medium" },
  { id: "d_read", name: "Read 15+ minutes", icon: "📖", xp: 15, coins: 8, stat: "intelligence", diff: "easy" },
  { id: "d_meditate", name: "Meditate 10 minutes", icon: "🧘", xp: 14, coins: 7, stat: "perception", diff: "easy" },
  { id: "d_nosugar", name: "No junk food today", icon: "🥗", xp: 16, coins: 8, stat: "strength", diff: "medium" },
  { id: "d_plan", name: "Plan tomorrow before bed", icon: "📝", xp: 10, coins: 5, stat: "intelligence", diff: "easy" }
];

const SKILL_TREE = {
  strength: {
    icon: "💪", name: "Strength",
    nodes: [
      { id: "str_pushups", name: "Pushups", desc: "+2% STR XP per level", maxLevel: 5, icon: "🤜" },
      { id: "str_pullups", name: "Pullups", desc: "+2% STR XP per level", maxLevel: 5, icon: "🏋️" },
      { id: "str_running", name: "Running", desc: "+2% Energy regen per level", maxLevel: 5, icon: "🏃" },
      { id: "str_stretching", name: "Stretching", desc: "+1% injury-free streak bonus", maxLevel: 5, icon: "🧎" }
    ]
  },
  intelligence: {
    icon: "🧠", name: "Intelligence",
    nodes: [
      { id: "int_reading", name: "Reading", desc: "+2% INT XP per level", maxLevel: 5, icon: "📚" },
      { id: "int_programming", name: "Programming", desc: "+2% coin from coding quests", maxLevel: 5, icon: "💻" },
      { id: "int_memory", name: "Memory", desc: "+2% Arcade memory score", maxLevel: 5, icon: "🧩" },
      { id: "int_languages", name: "Languages", desc: "+2% INT XP per level", maxLevel: 5, icon: "🗣️" }
    ]
  },
  perception: {
    icon: "👁️", name: "Perception",
    nodes: [
      { id: "per_meditation", name: "Meditation", desc: "+2% Mood gain per level", maxLevel: 5, icon: "🧘" },
      { id: "per_focus", name: "Focus", desc: "+2% Focus Timer rewards", maxLevel: 5, icon: "🎯" },
      { id: "per_observation", name: "Observation", desc: "+2% Reaction Test score", maxLevel: 5, icon: "🔍" }
    ]
  }
};

const BOSSES = [
  { id: "boss_procrastination", name: "Procrastination", icon: "🐌", maxHp: 150, desc: "Feeds on delay. Each completed quest strikes it down.", weekly: false },
  { id: "boss_laziness", name: "Laziness", icon: "🛋️", maxHp: 200, desc: "Heavy and slow. Strength quests hit hardest.", weekly: false },
  { id: "boss_chaos", name: "Chaos", icon: "🌀", maxHp: 250, desc: "Disorder incarnate. Only consistency defeats it.", weekly: false },
  { id: "boss_socialmedia", name: "Social Media Addiction", icon: "📱", maxHp: 180, desc: "Whispers for 'just five more minutes'.", weekly: false }
];

const WEEKLY_BOSS_POOL = [
  { id: "wb_doubt", name: "The Doubt", icon: "👹", maxHp: 120, desc: "This week's challenger. Defeat it before reset." },
  { id: "wb_fatigue", name: "Fatigue Wraith", icon: "👻", maxHp: 140, desc: "Drains your will. Rest and discipline weaken it." },
  { id: "wb_temptation", name: "Temptation", icon: "😈", maxHp: 130, desc: "Always offering the easy way out." }
];

const PET_SPECIES = {
  wolf: { name: "Wolf", icon: "🐺", evoIcons: ["🐺", "🐺", "🐺‍⬛"], evoNames: ["Wolf Pup", "Grey Wolf", "Shadow Wolf"] },
  dragon: { name: "Dragon", icon: "🐲", evoIcons: ["🥚", "🐲", "🐉"], evoNames: ["Dragon Egg", "Young Dragon", "Ancient Dragon"] },
  fox: { name: "Fox", icon: "🦊", evoIcons: ["🦊", "🦊", "🦊"], evoNames: ["Fox Kit", "Swift Fox", "Spirit Fox"] },
  shadowcat: { name: "Shadow Cat", icon: "🐈‍⬛", evoIcons: ["🐈‍⬛", "🐈‍⬛", "🐈‍⬛"], evoNames: ["Shadow Kitten", "Shadow Cat", "Phantom Cat"] }
};

const ITEMS = {
  book_of_knowledge: { name: "Book of Knowledge", icon: "📕", rarity: "rare", effect: "INT XP +20% for 24h", drop: 0.10 },
  energy_drink: { name: "Energy Drink", icon: "🥤", rarity: "common", effect: "+25 Energy instantly", drop: 0.22 },
  iron_discipline: { name: "Iron Discipline", icon: "⛓️", rarity: "epic", effect: "All XP +15% for 24h", drop: 0.05 },
  focus_potion: { name: "Focus Potion", icon: "🧪", rarity: "rare", effect: "Arcade scores +20% for 24h", drop: 0.10 },
  motivation_orb: { name: "Motivation Orb", icon: "🔮", rarity: "common", effect: "+20 Motivation instantly", drop: 0.22 },
  legendary_hourglass: { name: "Hourglass of Mastery", icon: "⏳", rarity: "legendary", effect: "Double XP for 1 hour", drop: 0.015 },
  sleep_draught: { name: "Sleep Draught", icon: "🌙", rarity: "common", effect: "+25 Sleep instantly", drop: 0.22 },
  coin_pouch: { name: "Coin Pouch", icon: "💰", rarity: "rare", effect: "+50 Coins instantly", drop: 0.10 }
};

const SEASONS = [
  { id: "summer_awakening_2026", name: "Summer Awakening 2026", icon: "☀️", monthIndex: [5,6,7], titleReward: "The Awakened" },
  { id: "winter_discipline", name: "Winter Discipline", icon: "❄️", monthIndex: [11,0,1], titleReward: "Iron-Willed" },
  { id: "autumn_ascension", name: "Autumn Ascension", icon: "🍂", monthIndex: [8,9,10], titleReward: "The Ascendant" },
  { id: "spring_renewal", name: "Spring Renewal", icon: "🌸", monthIndex: [2,3,4], titleReward: "Renewed Spirit" }
];

const SEASON_TIER_REWARDS = [
  "5 Coins","10 Coins","Energy Drink","15 Coins","Focus Potion",
  "20 Coins","Motivation Orb","25 Coins","Book of Knowledge","Title Unlock",
  "30 Coins","Iron Discipline","40 Coins","Sleep Draught","Legendary Hourglass"
];

const PROFESSIONS = {
  programmer: { name: "Programmer", icon: "💻", ladder: ["Junior","Middle","Senior","Expert","Master","Legend"] },
  athlete: { name: "Athlete", icon: "🏃", ladder: ["Rookie","Amateur","Competitor","Pro","Elite","Champion"] },
  scientist: { name: "Scientist", icon: "🔬", ladder: ["Apprentice","Analyst","Researcher","Specialist","Authority","Luminary"] },
  entrepreneur: { name: "Entrepreneur", icon: "💼", ladder: ["Founder","Operator","Builder","Executive","Mogul","Visionary"] },
  artist: { name: "Artist", icon: "🎨", ladder: ["Sketcher","Apprentice","Artisan","Virtuoso","Master","Icon"] }
};

const DUNGEON_TEMPLATES = [
  { id: "dg_noskip", name: "30 Days No Skip", icon: "🔥", desc: "Complete at least one quest every day for 30 days.", floors: 30 },
  { id: "dg_reading", name: "Reading Challenge", icon: "📚", desc: "Read every day for a week.", floors: 7 },
  { id: "dg_workout", name: "Workout Marathon", icon: "🏋️", desc: "Train every day for two weeks.", floors: 14 }
];

const WORLD_EVENTS = [
  { id: "ev_productivity", name: "Productivity Day", icon: "⚡", desc: "+50% XP from all quests today.", effect: { xpMult: 1.5 }, weight: 3 },
  { id: "ev_knowledge", name: "Knowledge Week", icon: "🧠", desc: "+50% Intelligence gains this week.", effect: { intMult: 1.5 }, weight: 2 },
  { id: "ev_lazy", name: "Lazy Day", icon: "😴", desc: "-20% rewards today. Push through it.", effect: { rewardMult: 0.8 }, weight: 2 },
  { id: "ev_calm", name: "Calm Skies", icon: "🌤️", desc: "No notable distortions today.", effect: {}, weight: 5 }
];

const TITLES_POOL = [
  "The Awakened","Iron-Willed","The Ascendant","Renewed Spirit",
  "Shadow Walker","Daybreak Hunter","The Relentless","Quiet Storm",
  "First Light","The Unbroken"
];

const HABIT_COLORS = ["#7B5CFF","#3DDCFF","#F5C242","#FF6B4A","#4ADE80","#B264F2","#FF8FB1","#9AA3BD"];
const HABIT_ICONS = ["⭐","🔥","💧","🧠","💪","🎯","📖","🎨","💻","🧘","🌱","⚡"];

const DIFFICULTY_MULT = { easy: 1, medium: 1.5, hard: 2.2, epic: 3.2 };
const DIFFICULTY_BASE_XP = { easy: 8, medium: 15, hard: 25, epic: 40 };
const DIFFICULTY_BASE_COIN = { easy: 4, medium: 8, hard: 14, epic: 22 };

/* =====================================================================
   2. STATE + PERSISTENCE
   ===================================================================== */

const SAVE_KEY = "ascend_rpg_save_v1";
const todayStr = () => new Date().toISOString().slice(0, 10);

function defaultState() {
  return {
    meta: { version: 1, createdAt: Date.now(), lastSeenDate: todayStr(), soundOn: true },
    character: {
      name: "Hunter",
      class: null,
      level: 1,
      xp: 0,
      prestige: 0,
      coins: 50,
      skillPoints: 0,
      titles: [],
      activeTitle: "",
      questsCompletedTotal: 0,
      streak: 0,
      longestStreak: 0,
      lastCompletionDate: null
    },
    stats: {
      strength: 1,
      intelligence: 1,
      perception: 1
    },
    vitals: {
      health: 100,
      energy: 100,
      mood: 80,
      motivation: 80,
      sleep: 80
    },
    skills: {}, // nodeId -> level
    dailyQuests: {}, // date -> { questId: true }
    customHabits: [], // {id, name, category, difficulty, color, icon, createdAt}
    customHabitCompletions: {}, // date -> { habitId: true }
    classQuestCompletions: {}, // date -> { questId: true }
    bosses: {}, // bossId -> { hp, defeated }
    weeklyBoss: null, // {id, name, icon, maxHp, desc, hp, weekKey, defeated}
    dungeons: {}, // dungeonId -> { floorsCleared, lastClearDate, active }
    inventory: {}, // itemId -> qty
    activeBuffs: [], // {itemId, label, expiresAt}
    pet: null, // {species, name, level, xp, mood, lastFedDate}
    season: { currentSeasonId: null, xp: 0, tier: 0, claimedTiers: [], achievements: {} },
    professions: {}, // professionId -> { xp, rank }
    worldEvent: null, // {id, name, icon, desc, effect, date}
    history: [], // {date, ts, type, text}
    heatmap: {}, // date -> intensity count
    arcadeHighscores: {}
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    // merge with defaults to survive schema additions
    const base = defaultState();
    return deepMerge(base, parsed);
  } catch (e) {
    console.warn("Save load failed, starting fresh.", e);
    return defaultState();
  }
}

function deepMerge(base, incoming) {
  if (typeof incoming !== "object" || incoming === null) return base;
  const out = Array.isArray(base) ? incoming.slice() : { ...base };
  for (const key of Object.keys(base)) {
    if (incoming[key] === undefined) continue;
    if (typeof base[key] === "object" && base[key] !== null && !Array.isArray(base[key]) &&
        typeof incoming[key] === "object" && incoming[key] !== null && !Array.isArray(incoming[key])) {
      out[key] = deepMerge(base[key], incoming[key]);
    } else {
      out[key] = incoming[key];
    }
  }
  return out;
}

let saveTimeout = null;
function saveState() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Save failed", e);
    }
  }, 150);
}

function addHistory(type, text) {
  state.history.unshift({ date: todayStr(), ts: Date.now(), type, text });
  if (state.history.length > 200) state.history.length = 200;
}

/* =====================================================================
   3. AUDIO — lightweight WebAudio synthesized SFX (no external files)
   ===================================================================== */

let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { return null; }
  }
  return audioCtx;
}

function playTone(freq, duration, type = "sine", gainVal = 0.08, delay = 0) {
  if (!state.meta.soundOn) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = gainVal;
  osc.connect(gain);
  gain.connect(ctx.destination);
  const startTime = ctx.currentTime + delay;
  osc.start(startTime);
  gain.gain.setValueAtTime(gainVal, startTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.stop(startTime + duration);
}

const SFX = {
  complete: () => { playTone(523.25, 0.12, "triangle", 0.09); playTone(659.25, 0.15, "triangle", 0.08, 0.07); },
  levelUp: () => { playTone(392, 0.15, "sine", 0.1); playTone(523, 0.15, "sine", 0.1, 0.12); playTone(659, 0.25, "sine", 0.12, 0.24); },
  coin: () => { playTone(880, 0.08, "square", 0.05); playTone(1108, 0.1, "square", 0.05, 0.05); },
  bossHit: () => { playTone(150, 0.18, "sawtooth", 0.08); },
  bossDefeat: () => { playTone(220, 0.2, "sawtooth", 0.1); playTone(330, 0.2, "sawtooth", 0.1, 0.15); playTone(440, 0.3, "sawtooth", 0.1, 0.3); },
  error: () => { playTone(180, 0.15, "square", 0.06); },
  click: () => { playTone(700, 0.04, "sine", 0.03); },
  unlock: () => { playTone(440, 0.1, "triangle", 0.07); playTone(660, 0.18, "triangle", 0.08, 0.09); }
};

/* =====================================================================
   4. CORE GAME MATH
   ===================================================================== */

function xpNeededForLevel(level) {
  // smooth escalating curve
  return Math.round(80 + level * 22 + Math.pow(level, 1.55) * 2.2);
}

function getRankForLevel(level) {
  let idx = 0;
  for (let i = RANK_LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (level >= RANK_LEVEL_THRESHOLDS[i]) { idx = i; break; }
  }
  return RANKS[idx];
}

function getReputationTier() {
  const total = state.character.questsCompletedTotal;
  let idx = 0;
  for (let i = REPUTATION_THRESHOLDS.length - 1; i >= 0; i--) {
    if (total >= REPUTATION_THRESHOLDS[i]) { idx = i; break; }
  }
  return REPUTATION_TIERS[idx];
}

function sleepXpModifier() {
  const sleep = state.vitals.sleep;
  if (sleep >= 80) return 1.15; // good sleep boosts XP
  if (sleep <= 30) return 0.8;  // bad sleep reduces rewards
  return 1.0;
}

function classBonusMultiplier(statKey) {
  const cls = state.character.class;
  if (!cls || !CLASSES[cls]) return 1;
  return CLASSES[cls].statBonus[statKey] || 1;
}

function classCoinMultiplier() {
  const cls = state.character.class;
  if (!cls || !CLASSES[cls]) return 1;
  return CLASSES[cls].coinMult || 1;
}

function classMoodMultiplier() {
  const cls = state.character.class;
  if (!cls || !CLASSES[cls]) return 1;
  return CLASSES[cls].moodMult || 1;
}

function activeBuffMultiplier(kind) {
  // kind: 'xp' | 'coin' | 'int' | 'arcade'
  let mult = 1;
  const now = Date.now();
  state.activeBuffs = state.activeBuffs.filter(b => b.expiresAt > now);
  for (const buff of state.activeBuffs) {
    if (buff.kind === kind || buff.kind === "all") mult *= buff.mult;
  }
  return mult;
}

function worldEventMultiplier(kind) {
  if (!state.worldEvent || !state.worldEvent.effect) return 1;
  const eff = state.worldEvent.effect;
  if (kind === "xp" && eff.xpMult) return eff.xpMult;
  if (kind === "int" && eff.intMult) return eff.intMult;
  if (kind === "reward" && eff.rewardMult) return eff.rewardMult;
  return 1;
}

function skillBonusMultiplier(statKey) {
  // strength skills boost STR xp 2% per level, etc.
  const map = { strength: ["str_pushups","str_pullups"], intelligence: ["int_reading","int_languages"], perception: ["per_meditation"] };
  let bonus = 0;
  (map[statKey] || []).forEach(id => { bonus += (state.skills[id] || 0) * 0.02; });
  return 1 + bonus;
}

function grantXP(baseXp, statKey) {
  let xp = baseXp;
  xp *= sleepXpModifier();
  if (statKey) {
    xp *= classBonusMultiplier(statKey);
    xp *= skillBonusMultiplier(statKey);
    if (statKey === "intelligence") xp *= worldEventMultiplier("int");
  }
  xp *= worldEventMultiplier("xp");
  xp *= activeBuffMultiplier("xp");
  xp *= worldEventMultiplier("reward");
  xp = Math.round(xp);

  state.character.xp += xp;
  if (statKey) {
    state.stats[statKey] = (state.stats[statKey] || 1) + xp * 0.04;
  }

  // level up loop
  let leveledUp = false;
  let needed = xpNeededForLevel(state.character.level);
  while (state.character.xp >= needed && state.character.level < 100) {
    state.character.xp -= needed;
    state.character.level += 1;
    state.character.skillPoints += 1;
    leveledUp = true;
    needed = xpNeededForLevel(state.character.level);
    addHistory("levelup", `Reached Level ${state.character.level}`);
  }
  if (state.character.level >= 100) {
    state.character.xp = Math.min(state.character.xp, needed);
  }
  if (leveledUp) {
    onLevelUp();
  }
  return xp;
}

function grantCoins(baseCoins) {
  let coins = baseCoins;
  coins *= classCoinMultiplier();
  coins *= activeBuffMultiplier("coin");
  coins *= worldEventMultiplier("reward");
  coins = Math.round(coins);
  state.character.coins += coins;
  return coins;
}

function grantMood(amount) {
  let m = amount * classMoodMultiplier();
  state.vitals.mood = clamp(state.vitals.mood + m, 0, 100);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function onLevelUp() {
  SFX.levelUp();
  showSystemAnnounce("⚡", "LEVEL UP", `You are now Level ${state.character.level}`);
  // rank-up check
  const newRank = getRankForLevel(state.character.level);
  if (newRank !== lastKnownRank) {
    lastKnownRank = newRank;
    addHistory("rank", `Rank advanced to ${newRank}`);
    setTimeout(() => showSystemAnnounce("👑", `RANK ${newRank}`, "Your rank has increased"), 2400);
  }
  checkPrestigeUnlock();
}

let lastKnownRank = null;

function checkPrestigeUnlock() {
  const row = document.getElementById("prestigeRow");
  if (state.character.level >= 100) {
    row.classList.remove("hidden");
  } else {
    row.classList.add("hidden");
  }
}

function doPrestige() {
  state.character.prestige += 1;
  state.character.level = 1;
  state.character.xp = 0;
  const titleEarned = `Prestige ${state.character.prestige}`;
  if (!state.character.titles.includes(titleEarned)) state.character.titles.push(titleEarned);
  addHistory("prestige", `Prestige reset #${state.character.prestige}`);
  showSystemAnnounce("🌟", "PRESTIGE", `Reborn at Prestige ${state.character.prestige}`);
  SFX.unlock();
  saveAndRenderAll();
}

/* ---- Daily rollover: vitals decay, streak check, dungeon decay, weekly boss, world events ---- */
function handleDailyRollover() {
  const today = todayStr();
  if (state.meta.lastSeenDate === today) return;

  const daysPassed = daysBetween(state.meta.lastSeenDate, today);

  // streak check: if the gap since the last actual quest completion exceeds
  // one day, the streak is broken — regardless of when the app was last opened.
  if (state.character.lastCompletionDate) {
    const gap = daysBetween(state.character.lastCompletionDate, today);
    if (gap > 1) {
      if (state.character.streak > 0) addHistory("streak", `Streak broken at ${state.character.streak} days`);
      state.character.streak = 0;
      // pet sadness
      if (state.pet) state.pet.mood = clamp(state.pet.mood - 15, 0, 100);
    }
  }

  // vitals natural decay per day passed (sleep/energy/mood drift toward neutral, motivation drops slightly without action)
  for (let i = 0; i < Math.min(daysPassed, 5); i++) {
    state.vitals.energy = clamp(state.vitals.energy - 8, 10, 100);
    state.vitals.mood = clamp(state.vitals.mood - 4, 10, 100);
    state.vitals.motivation = clamp(state.vitals.motivation - 6, 5, 100);
    state.vitals.sleep = clamp(state.vitals.sleep - 5, 10, 100);
  }

  // dungeon streak breaks if a day was skipped entirely
  Object.keys(state.dungeons).forEach(id => {
    const d = state.dungeons[id];
    if (d.active && d.lastClearDate && daysBetween(d.lastClearDate, today) > 1) {
      d.active = false;
      d.floorsCleared = 0;
      addHistory("dungeon", `Dungeon run failed: ${getDungeonTemplate(id).name}`);
    }
  });

  rollWeeklyBossIfNeeded();
  rollWorldEvent();
  rollSeasonIfNeeded();

  state.meta.lastSeenDate = today;
  saveState();
}

function daysBetween(a, b) {
  if (!a || !b) return 0;
  const d1 = new Date(a), d2 = new Date(b);
  return Math.round((d2 - d1) / 86400000);
}

function getWeekKey(date = new Date()) {
  const d = new Date(date);
  d.setHours(0,0,0,0);
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil((((d - jan1) / 86400000) + jan1.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${week}`;
}

function rollWeeklyBossIfNeeded() {
  const wk = getWeekKey();
  if (!state.weeklyBoss || state.weeklyBoss.weekKey !== wk) {
    const pick = WEEKLY_BOSS_POOL[Math.floor(Math.random() * WEEKLY_BOSS_POOL.length)];
    state.weeklyBoss = { ...pick, hp: pick.maxHp, weekKey: wk, defeated: false };
    addHistory("boss", `New weekly boss appeared: ${pick.name}`);
  }
}

function rollWorldEvent() {
  // ~40% chance of a notable event each day, otherwise calm
  const roll = Math.random();
  const pool = WORLD_EVENTS;
  const totalWeight = pool.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * totalWeight;
  let chosen = pool[pool.length - 1];
  for (const e of pool) {
    if (r < e.weight) { chosen = e; break; }
    r -= e.weight;
  }
  state.worldEvent = { ...chosen, date: todayStr() };
  if (chosen.id !== "ev_calm") {
    queueToast(chosen.name, chosen.desc, "event");
  }
}

function rollSeasonIfNeeded() {
  const month = new Date().getMonth();
  const season = SEASONS.find(s => s.monthIndex.includes(month));
  if (season && state.season.currentSeasonId !== season.id) {
    state.season.currentSeasonId = season.id;
    state.season.xp = 0;
    state.season.tier = 0;
    state.season.claimedTiers = [];
    addHistory("season", `${season.name} has begun`);
  }
}




/* =====================================================================
   5. NOTIFICATIONS
   ===================================================================== */

function queueToast(title, msg, kind = "default") {
  const layer = document.getElementById("toastLayer");
  const el = document.createElement("div");
  el.className = `toast toast-${kind}`;
  el.innerHTML = `<div class="toast-title">${escapeHtml(title)}</div><div class="toast-msg">${escapeHtml(msg)}</div>`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 4100);
}

let announceQueue = [];
let announceShowing = false;
function showSystemAnnounce(icon, title, sub) {
  announceQueue.push({ icon, title, sub });
  processAnnounceQueue();
}
function processAnnounceQueue() {
  if (announceShowing || announceQueue.length === 0) return;
  announceShowing = true;
  const { icon, title, sub } = announceQueue.shift();
  const box = document.getElementById("systemAnnounce");
  document.getElementById("announceIcon").textContent = icon;
  document.getElementById("announceTitle").textContent = title;
  document.getElementById("announceSub").textContent = sub;
  box.classList.remove("hidden");
  const inner = box.querySelector(".system-announce-box");
  inner.style.animation = "none";
  requestAnimationFrame(() => { inner.style.animation = ""; });
  setTimeout(() => {
    box.classList.add("hidden");
    announceShowing = false;
    processAnnounceQueue();
  }, 2600);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

/* =====================================================================
   6. QUEST COMPLETION ENGINE (the interconnected core)
   ===================================================================== */

function completeQuestGeneric({ name, diff, statKey, baseXp, baseCoins }) {
  const xpGained = grantXP(baseXp, statKey);
  const coinGained = grantCoins(baseCoins);
  grantMood(4);
  state.vitals.motivation = clamp(state.vitals.motivation + 3, 0, 100);
  state.vitals.energy = clamp(state.vitals.energy - 4, 0, 100);

  state.character.questsCompletedTotal += 1;
  updateStreak();
  bumpHeatmap();
  damageBosses(diff);
  advanceDungeons();
  advanceProfessionForClass(statKey);
  advanceSeasonXp(8);
  maybeDropItem();

  SFX.complete();
  queueToast(name, `+${xpGained} XP, +${coinGained} coins`, "reward");

  checkAchievements();
  saveAndRenderAll();
}

function updateStreak() {
  const today = todayStr();
  if (state.character.lastCompletionDate === today) return;
  const wasYesterday = state.character.lastCompletionDate &&
    daysBetween(state.character.lastCompletionDate, today) === 1;
  if (wasYesterday || !state.character.lastCompletionDate) {
    state.character.streak += 1;
  } else if (state.character.lastCompletionDate !== today) {
    state.character.streak = 1;
  }
  state.character.lastCompletionDate = today;
  if (state.character.streak > state.character.longestStreak) {
    state.character.longestStreak = state.character.streak;
  }
  if (state.pet) {
    state.pet.mood = clamp(state.pet.mood + 6, 0, 100);
    growPet(5);
  }
}

function bumpHeatmap() {
  const today = todayStr();
  state.heatmap[today] = (state.heatmap[today] || 0) + 1;
}

function damageBosses(diff) {
  const dmg = Math.round((DIFFICULTY_MULT[diff] || 1) * 12 * (0.85 + Math.random() * 0.3));
  const activeCoreBosses = BOSSES.filter(b => {
    const bs = state.bosses[b.id];
    return !bs || !bs.defeated;
  });
  if (activeCoreBosses.length > 0) {
    const target = activeCoreBosses[Math.floor(Math.random() * activeCoreBosses.length)];
    if (!state.bosses[target.id]) state.bosses[target.id] = { hp: target.maxHp, defeated: false };
    const bs = state.bosses[target.id];
    bs.hp = Math.max(0, bs.hp - dmg);
    SFX.bossHit();
    if (bs.hp <= 0 && !bs.defeated) {
      bs.defeated = true;
      SFX.bossDefeat();
      addHistory("boss", `Defeated ${target.name}!`);
      setTimeout(() => showSystemAnnounce("☠", "BOSS DEFEATED", target.name), 600);
      const coinBonus = grantCoins(30);
      queueToast("Boss Defeated", `${target.name} has fallen. +${coinBonus} bonus coins`, "reward");
    }
  }
  if (state.weeklyBoss && !state.weeklyBoss.defeated) {
    const wdmg = Math.round(dmg * 0.7);
    state.weeklyBoss.hp = Math.max(0, state.weeklyBoss.hp - wdmg);
    if (state.weeklyBoss.hp <= 0) {
      state.weeklyBoss.defeated = true;
      SFX.bossDefeat();
      addHistory("boss", `Defeated weekly boss ${state.weeklyBoss.name}!`);
      setTimeout(() => showSystemAnnounce("🏆", "WEEKLY BOSS DEFEATED", state.weeklyBoss.name), 800);
    }
  }
}

function advanceDungeons() {
  const today = todayStr();
  DUNGEON_TEMPLATES.forEach(tmpl => {
    if (!state.dungeons[tmpl.id]) state.dungeons[tmpl.id] = { floorsCleared: 0, lastClearDate: null, active: false };
    const d = state.dungeons[tmpl.id];
    if (!d.active) return;
    if (d.lastClearDate === today) return;
    d.floorsCleared += 1;
    d.lastClearDate = today;
    if (d.floorsCleared >= tmpl.floors) {
      addHistory("dungeon", `Cleared dungeon: ${tmpl.name}`);
      queueToast("Dungeon Cleared", tmpl.name, "reward");
      grantCoins(40);
      d.active = false;
    }
  });
}

function advanceProfessionForClass(statKey) {
  const cls = state.character.class;
  if (!cls || !PROFESSIONS[cls]) return;
  if (!state.professions[cls]) state.professions[cls] = { xp: 0, rank: 0 };
  const prof = state.professions[cls];
  prof.xp += 10;
  const ladder = PROFESSIONS[cls].ladder;
  const neededPerRank = 80;
  const newRank = Math.min(ladder.length - 1, Math.floor(prof.xp / neededPerRank));
  if (newRank > prof.rank) {
    prof.rank = newRank;
    addHistory("profession", `${PROFESSIONS[cls].name} rank up: ${ladder[newRank]}`);
    setTimeout(() => showSystemAnnounce("⚒", "PROFESSION RANK UP", `${PROFESSIONS[cls].name}: ${ladder[newRank]}`), 1000);
  }
}

function advanceSeasonXp(amount) {
  if (!state.season.currentSeasonId) rollSeasonIfNeeded();
  state.season.xp += amount;
  const tierSize = 60;
  const newTier = Math.min(SEASON_TIER_REWARDS.length, Math.floor(state.season.xp / tierSize));
  if (newTier > state.season.tier) {
    state.season.tier = newTier;
    queueToast("Season Tier Up", `Tier ${newTier} reached`, "reward");
  }
}

function maybeDropItem() {
  const entries = Object.entries(ITEMS);
  for (const [id, item] of entries) {
    if (Math.random() < item.drop * 0.5) {
      state.inventory[id] = (state.inventory[id] || 0) + 1;
      queueToast("Item Found", `${item.icon} ${item.name}`, "reward");
      addHistory("item", `Found ${item.name}`);
      break;
    }
  }
}

function checkAchievements() {
  const ach = state.season.achievements;
  const total = state.character.questsCompletedTotal;
  const defs = [
    { id: "first_quest", icon: "🎯", name: "First Step", desc: "Complete your first quest", cond: () => total >= 1 },
    { id: "ten_quests", icon: "🔥", name: "Getting Started", desc: "Complete 10 quests", cond: () => total >= 10 },
    { id: "fifty_quests", icon: "⚡", name: "Dedicated", desc: "Complete 50 quests", cond: () => total >= 50 },
    { id: "week_streak", icon: "📅", name: "Week Warrior", desc: "Reach a 7-day streak", cond: () => state.character.streak >= 7 },
    { id: "month_streak", icon: "🏅", name: "Iron Will", desc: "Reach a 30-day streak", cond: () => state.character.streak >= 30 },
    { id: "boss_slayer", icon: "☠", name: "Boss Slayer", desc: "Defeat any boss", cond: () => Object.values(state.bosses).some(b => b.defeated) },
    { id: "level_10", icon: "⭐", name: "Rising Star", desc: "Reach level 10", cond: () => state.character.level >= 10 },
    { id: "level_50", icon: "🌟", name: "Halfway There", desc: "Reach level 50", cond: () => state.character.level >= 50 }
  ];
  defs.forEach(d => {
    if (!ach[d.id] && d.cond()) {
      ach[d.id] = true;
      if (!state.character.titles.includes(d.name)) state.character.titles.push(d.name);
      queueToast("Achievement Unlocked", d.name, "reward");
      addHistory("achievement", `Unlocked achievement: ${d.name}`);
    }
  });
}

/* =====================================================================
   7. PET SYSTEM
   ===================================================================== */

function choosePet(speciesKey) {
  state.pet = { species: speciesKey, name: PET_SPECIES[speciesKey].name, level: 1, xp: 0, mood: 80, lastFedDate: todayStr() };
  addHistory("pet", `Adopted a companion: ${PET_SPECIES[speciesKey].name}`);
  SFX.unlock();
  saveAndRenderAll();
}

function growPet(xpAmount) {
  if (!state.pet) return;
  state.pet.xp += xpAmount;
  const needed = 40 + state.pet.level * 12;
  if (state.pet.xp >= needed) {
    state.pet.xp -= needed;
    state.pet.level += 1;
    queueToast("Companion Leveled Up", `${state.pet.name} is now level ${state.pet.level}`, "reward");
  }
}

function getPetStageIndex() {
  if (!state.pet) return 0;
  if (state.pet.level >= 20) return 2;
  if (state.pet.level >= 8) return 1;
  return 0;
}

/* =====================================================================
   8. SKILL TREE
   ===================================================================== */

function trySpendSkillPoint(nodeId, maxLevel) {
  if (state.character.skillPoints <= 0) { SFX.error(); return; }
  const current = state.skills[nodeId] || 0;
  if (current >= maxLevel) return;
  state.skills[nodeId] = current + 1;
  state.character.skillPoints -= 1;
  SFX.unlock();
  addHistory("skill", `Skill upgraded: ${nodeId} (level ${current + 1})`);
  saveAndRenderAll();
}

/* =====================================================================
   9. INVENTORY / ITEMS
   ===================================================================== */

function useItem(itemId) {
  const item = ITEMS[itemId];
  if (!item || !state.inventory[itemId]) return;
  state.inventory[itemId] -= 1;
  if (state.inventory[itemId] <= 0) delete state.inventory[itemId];

  const now = Date.now();
  switch (itemId) {
    case "energy_drink": state.vitals.energy = clamp(state.vitals.energy + 25, 0, 100); break;
    case "motivation_orb": state.vitals.motivation = clamp(state.vitals.motivation + 20, 0, 100); break;
    case "sleep_draught": state.vitals.sleep = clamp(state.vitals.sleep + 25, 0, 100); break;
    case "coin_pouch": grantCoins(50); break;
    case "book_of_knowledge": state.activeBuffs.push({ itemId, kind: "int", mult: 1.2, label: "INT XP +20%", expiresAt: now + 86400000 }); break;
    case "iron_discipline": state.activeBuffs.push({ itemId, kind: "all", mult: 1.15, label: "All XP +15%", expiresAt: now + 86400000 }); break;
    case "focus_potion": state.activeBuffs.push({ itemId, kind: "arcade", mult: 1.2, label: "Arcade +20%", expiresAt: now + 86400000 }); break;
    case "legendary_hourglass": state.activeBuffs.push({ itemId, kind: "xp", mult: 2, label: "Double XP", expiresAt: now + 3600000 }); break;
  }
  queueToast("Item Used", `${item.icon} ${item.name}`, "default");
  SFX.click();
  saveAndRenderAll();
}

/* =====================================================================
   10. DUNGEONS — start / lookup
   ===================================================================== */

function getDungeonTemplate(id) { return DUNGEON_TEMPLATES.find(d => d.id === id); }

function startDungeon(id) {
  if (!state.dungeons[id]) state.dungeons[id] = { floorsCleared: 0, lastClearDate: null, active: false };
  const d = state.dungeons[id];
  if (d.active) return;
  d.active = true;
  d.floorsCleared = 0;
  d.lastClearDate = null;
  addHistory("dungeon", `Entered dungeon: ${getDungeonTemplate(id).name}`);
  SFX.unlock();
  saveAndRenderAll();
}

/* =====================================================================
   11. CUSTOM HABITS
   ===================================================================== */

function createCustomHabit({ name, category, difficulty, color, icon }) {
  const habit = {
    id: "habit_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    name, category, difficulty, color, icon,
    createdAt: Date.now()
  };
  state.customHabits.push(habit);
  addHistory("habit", `Created habit: ${name}`);
  saveAndRenderAll();
}

function deleteCustomHabit(habitId) {
  state.customHabits = state.customHabits.filter(h => h.id !== habitId);
  saveAndRenderAll();
}

function completeCustomHabit(habit) {
  const today = todayStr();
  if (!state.customHabitCompletions[today]) state.customHabitCompletions[today] = {};
  if (state.customHabitCompletions[today][habit.id]) return; // already done today
  state.customHabitCompletions[today][habit.id] = true;

  const baseXp = DIFFICULTY_BASE_XP[habit.difficulty] || 10;
  const baseCoins = DIFFICULTY_BASE_COIN[habit.difficulty] || 5;
  completeQuestGeneric({ name: habit.name, diff: habit.difficulty, statKey: habit.category, baseXp, baseCoins });
}

/* =====================================================================
   12. DAILY QUESTS / CLASS QUESTS
   ===================================================================== */

function getTodaysDailyQuestList() {
  // rotate a stable subset of 5 templates per day based on date hash
  const today = todayStr();
  const seed = hashStr(today);
  const pool = DAILY_QUEST_TEMPLATES.slice();
  const shuffled = seededShuffle(pool, seed);
  return shuffled.slice(0, 5);
}

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}
function seededShuffle(arr, seed) {
  const a = arr.slice();
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function isDailyQuestDone(questId) {
  const today = todayStr();
  return !!(state.dailyQuests[today] && state.dailyQuests[today][questId]);
}

function completeDailyQuest(questId) {
  if (isDailyQuestDone(questId)) return;
  const tmpl = DAILY_QUEST_TEMPLATES.find(q => q.id === questId);
  if (!tmpl) return;
  const today = todayStr();
  if (!state.dailyQuests[today]) state.dailyQuests[today] = {};
  state.dailyQuests[today][questId] = true;
  completeQuestGeneric({ name: tmpl.name, diff: tmpl.diff, statKey: tmpl.stat, baseXp: tmpl.xp, baseCoins: tmpl.coins });
}

function isClassQuestDone(questId) {
  const today = todayStr();
  return !!(state.classQuestCompletions[today] && state.classQuestCompletions[today][questId]);
}

function completeClassQuest(questId) {
  if (isClassQuestDone(questId)) return;
  const cls = state.character.class;
  if (!cls) return;
  const tmpl = CLASSES[cls].quests.find(q => q.id === questId);
  if (!tmpl) return;
  const today = todayStr();
  if (!state.classQuestCompletions[today]) state.classQuestCompletions[today] = {};
  state.classQuestCompletions[today][questId] = true;
  completeQuestGeneric({ name: tmpl.name, diff: tmpl.diff, statKey: tmpl.stat, baseXp: tmpl.xp, baseCoins: tmpl.coins });
}

/* =====================================================================
   13. RENDER — TOP BAR / VITALS / GLOBAL
   ===================================================================== */

const VITAL_DEFS = [
  { key: "health", icon: "❤️", cls: "vf-health" },
  { key: "energy", icon: "⚡", cls: "vf-energy" },
  { key: "mood", icon: "😊", cls: "vf-mood" },
  { key: "motivation", icon: "🔥", cls: "vf-motivation" },
  { key: "sleep", icon: "😴", cls: "vf-sleep" }
];

function renderVitals() {
  const group = document.getElementById("vitalsGroup");
  group.innerHTML = VITAL_DEFS.map(v => {
    const val = Math.round(state.vitals[v.key]);
    return `<div class="vital" title="${v.key}">
      <span class="vital-icon">${v.icon}</span>
      <div class="vital-bar-track"><div class="vital-bar-fill ${v.cls}" style="width:${val}%"></div></div>
      <span class="vital-val">${val}</span>
    </div>`;
  }).join("");

  document.getElementById("coinAmount").textContent = Math.round(state.character.coins);
  document.getElementById("streakAmount").textContent = state.character.streak;
}

function renderTopLevelIndicators() {
  renderVitals();
}

/* =====================================================================
   14. RENDER — STATUS PANEL
   ===================================================================== */

function renderStatus() {
  const c = state.character;
  document.getElementById("charName").textContent = c.name;
  document.getElementById("charClass").textContent = c.class ? CLASSES[c.class].name : "Classless";
  document.getElementById("charRep").textContent = getReputationTier();
  const rank = getRankForLevel(c.level);
  document.getElementById("charRank").textContent = `Rank ${rank}`;
  document.getElementById("rankWatermark").textContent = rank;
  document.getElementById("charLevel").textContent = c.level;

  const needed = xpNeededForLevel(c.level);
  const pct = c.level >= 100 ? 100 : clamp((c.xp / needed) * 100, 0, 100);
  document.getElementById("statusXpFill").style.width = pct + "%";
  document.getElementById("xpCurrentText").textContent = Math.round(c.xp);
  document.getElementById("xpNeededText").textContent = c.level >= 100 ? "MAX" : needed;

  const ring = document.getElementById("xpRingFg");
  const circumference = 326.7;
  ring.style.strokeDashoffset = circumference - (circumference * pct / 100);

  checkPrestigeUnlock();
  document.getElementById("prestigeBadge").textContent = `Prestige ${c.prestige}`;

  const statGrid = document.getElementById("statGrid");
  statGrid.innerHTML = `
    <div class="stat-pill stat-strength"><div class="stat-pill-top"><span class="stat-pill-name">💪 Strength</span></div><span class="stat-pill-val">${Math.floor(state.stats.strength)}</span></div>
    <div class="stat-pill stat-intelligence"><div class="stat-pill-top"><span class="stat-pill-name">🧠 Intelligence</span></div><span class="stat-pill-val">${Math.floor(state.stats.intelligence)}</span></div>
    <div class="stat-pill stat-perception"><div class="stat-pill-top"><span class="stat-pill-name">👁️ Perception</span></div><span class="stat-pill-val">${Math.floor(state.stats.perception)}</span></div>
  `;

  // titles
  const sel = document.getElementById("titleSelect");
  const prevVal = c.activeTitle;
  sel.innerHTML = `<option value="">No Title</option>` + c.titles.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
  sel.value = prevVal || "";

  // mini cards
  renderMiniBossCard();
  renderMiniSeasonCard();
  renderMiniPetCard();
  renderMiniEventCard();
  renderDailyQuestPreview();
}

function renderMiniBossCard() {
  const active = BOSSES.find(b => { const bs = state.bosses[b.id]; return !bs || !bs.defeated; });
  const body = document.getElementById("miniBossBody");
  if (!active) { body.textContent = "All known bosses defeated. New threats incoming."; return; }
  const bs = state.bosses[active.id] || { hp: active.maxHp };
  const pct = Math.round((bs.hp / active.maxHp) * 100);
  body.innerHTML = `${active.icon} <strong>${escapeHtml(active.name)}</strong><br><span style="color:var(--text-3);font-size:12px;">${pct}% HP remaining</span>`;
}

function renderMiniSeasonCard() {
  const season = SEASONS.find(s => s.id === state.season.currentSeasonId);
  const body = document.getElementById("miniSeasonBody");
  if (!season) { body.textContent = "No active season"; return; }
  body.innerHTML = `${season.icon} <strong>${escapeHtml(season.name)}</strong><br><span style="color:var(--text-3);font-size:12px;">Tier ${state.season.tier} / ${SEASON_TIER_REWARDS.length}</span>`;
}

function renderMiniPetCard() {
  const body = document.getElementById("miniPetBody");
  if (!state.pet) { body.textContent = "No companion yet — visit the Companion tab"; return; }
  const species = PET_SPECIES[state.pet.species];
  const stage = getPetStageIndex();
  body.innerHTML = `${species.evoIcons[stage]} <strong>${escapeHtml(state.pet.name)}</strong><br><span style="color:var(--text-3);font-size:12px;">Lv ${state.pet.level} · Mood ${Math.round(state.pet.mood)}%</span>`;
}

function renderMiniEventCard() {
  const body = document.getElementById("miniEventBody");
  if (!state.worldEvent) { body.textContent = "The world is calm."; return; }
  body.innerHTML = `${state.worldEvent.icon} <strong>${escapeHtml(state.worldEvent.name)}</strong><br><span style="color:var(--text-3);font-size:12px;">${escapeHtml(state.worldEvent.desc)}</span>`;
}

function renderDailyQuestPreview() {
  const quests = getTodaysDailyQuestList();
  const done = quests.filter(q => isDailyQuestDone(q.id)).length;
  document.getElementById("dailyProgressText").textContent = `${done} / ${quests.length} complete`;
  const list = document.getElementById("dailyQuestPreviewList");
  list.innerHTML = quests.slice(0, 3).map(q => questCardHtml(q, isDailyQuestDone(q.id), "daily")).join("");
  attachQuestCardHandlers(list);
}

/* =====================================================================
   15. RENDER — QUESTS PANEL (shared quest card builder)
   ===================================================================== */

const STAT_ICONS = { strength: "💪", intelligence: "🧠", perception: "👁️" };

function questCardHtml(q, done, kind, extra = {}) {
  const icon = q.icon || STAT_ICONS[q.stat] || extra.icon || "⭐";
  const diff = q.diff || extra.difficulty || "easy";
  const xp = q.xp ?? extra.xp ?? DIFFICULTY_BASE_XP[diff];
  const coins = q.coins ?? extra.coins ?? DIFFICULTY_BASE_COIN[diff];
  const deleteBtn = kind === "custom" ? `<button class="quest-delete" data-delete-habit="${q.id}" title="Delete habit">✕</button>` : "";
  return `<div class="quest-card diff-${diff} ${done ? "completed" : ""}" data-quest-id="${q.id}" data-quest-kind="${kind}">
    <div class="quest-check">${done ? "✓" : ""}</div>
    <div class="quest-info">
      <div class="quest-name">${icon} ${escapeHtml(q.name)}</div>
      <div class="quest-meta">${diff.charAt(0).toUpperCase() + diff.slice(1)}${q.stat ? " · " + q.stat.charAt(0).toUpperCase() + q.stat.slice(1) : ""}</div>
    </div>
    <div class="quest-rewards">
      <span class="quest-reward-xp">+${Math.round(xp)}xp</span>
      <span class="quest-reward-coin">+${Math.round(coins)}◆</span>
    </div>
    ${deleteBtn}
  </div>`;
}

function attachQuestCardHandlers(container) {
  container.querySelectorAll(".quest-card").forEach(card => {
    const id = card.dataset.questId;
    const kind = card.dataset.questKind;
    card.querySelector(".quest-check").addEventListener("click", () => {
      if (kind === "daily") completeDailyQuest(id);
      else if (kind === "class") completeClassQuest(id);
      else if (kind === "custom") {
        const habit = state.customHabits.find(h => h.id === id);
        if (habit) completeCustomHabit(habit);
      }
    });
    const delBtn = card.querySelector("[data-delete-habit]");
    if (delBtn) {
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openConfirmModal("Delete Habit", "This will permanently remove this habit.", () => deleteCustomHabit(id));
      });
    }
  });
}

function renderQuestsPanel() {
  // daily full list
  const quests = getTodaysDailyQuestList();
  const dailyList = document.getElementById("dailyQuestFullList");
  dailyList.innerHTML = quests.map(q => questCardHtml(q, isDailyQuestDone(q.id), "daily")).join("");
  attachQuestCardHandlers(dailyList);

  // custom habits
  const customList = document.getElementById("customHabitList");
  const today = todayStr();
  const doneMap = state.customHabitCompletions[today] || {};
  if (state.customHabits.length === 0) {
    customList.innerHTML = "";
    document.getElementById("customHabitEmpty").classList.remove("hidden");
  } else {
    document.getElementById("customHabitEmpty").classList.add("hidden");
    customList.innerHTML = state.customHabits.map(h => questCardHtml(
      { id: h.id, name: h.name, stat: h.category, diff: h.difficulty, icon: h.icon }, !!doneMap[h.id], "custom"
    )).join("");
    attachQuestCardHandlers(customList);
  }

  // class quests
  const classList = document.getElementById("classQuestList");
  if (!state.character.class) {
    classList.innerHTML = `<div class="empty-state"><p>Choose a class to unlock class quests.</p></div>`;
  } else {
    const classQuests = CLASSES[state.character.class].quests;
    classList.innerHTML = classQuests.map(q => questCardHtml(q, isClassQuestDone(q.id), "class")).join("");
    attachQuestCardHandlers(classList);
  }
}

/* =====================================================================
   16. RENDER — SKILL TREE
   ===================================================================== */

function renderSkillTree() {
  document.getElementById("skillPointsAmount").textContent = state.character.skillPoints;
  const grid = document.getElementById("skillTreeGrid");
  grid.innerHTML = Object.entries(SKILL_TREE).map(([branchKey, branch]) => {
    const nodes = branch.nodes.map(node => {
      const lvl = state.skills[node.id] || 0;
      const maxed = lvl >= node.maxLevel;
      const canAfford = state.character.skillPoints > 0;
      return `<div class="skill-node ${lvl > 0 ? "unlocked" : ""}">
        <div class="skill-node-icon">${node.icon}</div>
        <div class="skill-node-info">
          <div class="skill-node-name">${escapeHtml(node.name)}</div>
          <div class="skill-node-desc">${escapeHtml(node.desc)}</div>
          <div class="skill-node-lvl">Lv ${lvl} / ${node.maxLevel}</div>
        </div>
        <button class="skill-node-btn ${maxed ? "maxed" : ""}" data-skill-node="${node.id}" data-skill-max="${node.maxLevel}" ${maxed || !canAfford ? "disabled" : ""}>
          ${maxed ? "MAX" : "+1"}
        </button>
      </div>`;
    }).join("");
    return `<div class="skill-branch">
      <div class="skill-branch-head"><span class="skill-branch-icon">${branch.icon}</span><span class="skill-branch-title">${escapeHtml(branch.name)}</span></div>
      ${nodes}
    </div>`;
  }).join("");

  grid.querySelectorAll("[data-skill-node]").forEach(btn => {
    btn.addEventListener("click", () => trySpendSkillPoint(btn.dataset.skillNode, parseInt(btn.dataset.skillMax, 10)));
  });
}

/* =====================================================================
   17. RENDER — BOSSES
   ===================================================================== */

function renderBosses() {
  const grid = document.getElementById("bossGrid");
  let html = BOSSES.map(b => {
    const bs = state.bosses[b.id] || { hp: b.maxHp, defeated: false };
    const pct = Math.max(0, Math.round((bs.hp / b.maxHp) * 100));
    return `<div class="boss-card ${bs.defeated ? "defeated" : ""}">
      <div class="boss-head"><span class="boss-icon">${b.icon}</span><span class="boss-name">${escapeHtml(b.name)}</span></div>
      <div class="boss-desc">${escapeHtml(b.desc)}</div>
      <div class="boss-hp-track"><div class="boss-hp-fill" style="width:${pct}%"></div><div class="boss-hp-text">${bs.hp} / ${b.maxHp} HP</div></div>
      ${bs.defeated ? `<span class="boss-defeated-tag">✓ DEFEATED</span>` : ""}
    </div>`;
  }).join("");

  if (state.weeklyBoss) {
    const wb = state.weeklyBoss;
    const pct = Math.max(0, Math.round((wb.hp / wb.maxHp) * 100));
    html += `<div class="boss-card weekly ${wb.defeated ? "defeated" : ""}">
      <div class="boss-head"><span class="boss-icon">${wb.icon}</span><span class="boss-name">${escapeHtml(wb.name)}</span></div>
      <div class="boss-desc">${escapeHtml(wb.desc)}</div>
      <div class="boss-hp-track"><div class="boss-hp-fill" style="width:${pct}%"></div><div class="boss-hp-text">${wb.hp} / ${wb.maxHp} HP</div></div>
      ${wb.defeated ? `<span class="boss-defeated-tag">✓ DEFEATED THIS WEEK</span>` : ""}
    </div>`;
  }
  grid.innerHTML = html;
}

/* =====================================================================
   18. RENDER — DUNGEONS
   ===================================================================== */

function renderDungeons() {
  const grid = document.getElementById("dungeonGrid");
  grid.innerHTML = DUNGEON_TEMPLATES.map(tmpl => {
    const d = state.dungeons[tmpl.id] || { floorsCleared: 0, active: false };
    const floors = Array.from({ length: tmpl.floors }, (_, i) =>
      `<div class="dungeon-floor ${i < d.floorsCleared ? "cleared" : ""}">${i < d.floorsCleared ? "✓" : i + 1}</div>`
    ).join("");
    const btnLabel = d.active ? "In Progress" : (d.floorsCleared >= tmpl.floors ? "Completed" : "Enter Dungeon");
    const btnDisabled = d.active || d.floorsCleared >= tmpl.floors;
    return `<div class="dungeon-card">
      <div class="dungeon-name">${tmpl.icon} ${escapeHtml(tmpl.name)}</div>
      <div class="dungeon-desc">${escapeHtml(tmpl.desc)}</div>
      <div class="dungeon-progress-text">${d.floorsCleared} / ${tmpl.floors} floors cleared</div>
      <div class="dungeon-floors">${floors}</div>
      <button class="btn-primary" data-start-dungeon="${tmpl.id}" ${btnDisabled ? "disabled" : ""}>${btnLabel}</button>
    </div>`;
  }).join("");

  grid.querySelectorAll("[data-start-dungeon]").forEach(btn => {
    btn.addEventListener("click", () => startDungeon(btn.dataset.startDungeon));
  });
}

/* =====================================================================
   19. RENDER — INVENTORY
   ===================================================================== */

function renderInventory() {
  const grid = document.getElementById("inventoryGrid");
  const entries = Object.entries(state.inventory).filter(([, qty]) => qty > 0);
  document.getElementById("inventoryCountText").textContent = `${entries.reduce((s, [, q]) => s + q, 0)} items`;
  document.getElementById("inventoryEmpty").classList.toggle("hidden", entries.length > 0);
  grid.innerHTML = entries.map(([id, qty]) => {
    const item = ITEMS[id];
    if (!item) return "";
    return `<div class="item-card rarity-${item.rarity}">
      <span class="item-qty">x${qty}</span>
      <div class="item-icon">${item.icon}</div>
      <div class="item-name">${escapeHtml(item.name)}</div>
      <div class="item-rarity">${item.rarity}</div>
      <button class="btn-ghost btn-tiny item-use-btn" data-use-item="${id}">Use</button>
    </div>`;
  }).join("");

  grid.querySelectorAll("[data-use-item]").forEach(btn => {
    btn.addEventListener("click", () => useItem(btn.dataset.useItem));
  });
}

/* =====================================================================
   20. RENDER — PET PANEL
   ===================================================================== */

function renderPetPanel() {
  const showcase = document.getElementById("petShowcase");
  const pickGrid = document.getElementById("petPickGrid");

  if (!state.pet) {
    showcase.innerHTML = `<p style="color:var(--text-2);margin-bottom:6px;">You have no companion yet.</p><p style="color:var(--text-3);font-size:13px;">Choose one below to begin your journey together.</p>`;
    pickGrid.classList.remove("hidden");
    pickGrid.innerHTML = Object.entries(PET_SPECIES).map(([key, sp]) =>
      `<div class="pet-pick-card" data-pick-pet="${key}">
        <div class="pet-pick-emoji">${sp.evoIcons[0]}</div>
        <div class="pet-pick-name">${escapeHtml(sp.name)}</div>
      </div>`
    ).join("");
    pickGrid.querySelectorAll("[data-pick-pet]").forEach(card => {
      card.addEventListener("click", () => choosePet(card.dataset.pickPet));
    });
    return;
  }

  pickGrid.classList.add("hidden");
  const species = PET_SPECIES[state.pet.species];
  const stage = getPetStageIndex();
  const needed = 40 + state.pet.level * 12;
  const pct = clamp((state.pet.xp / needed) * 100, 0, 100);
  const moodWord = state.pet.mood >= 70 ? "Thriving" : state.pet.mood >= 40 ? "Content" : "Sad — keep your streak alive";

  showcase.innerHTML = `
    <span class="pet-emoji">${species.evoIcons[stage]}</span>
    <div class="pet-name">${escapeHtml(state.pet.name)}</div>
    <div class="pet-stage">${escapeHtml(species.evoNames[stage])} · Level ${state.pet.level}</div>
    <div class="pet-mood-row">
      <span>😊 Mood: ${Math.round(state.pet.mood)}% (${moodWord})</span>
    </div>
    <div class="pet-xp-bar"><div class="pet-xp-fill" style="width:${pct}%"></div></div>
    <div class="pet-xp-text">${Math.round(state.pet.xp)} / ${needed} XP to next level</div>
  `;
}

/* =====================================================================
   21. RENDER — SEASON PANEL
   ===================================================================== */

function renderSeasonPanel() {
  const season = SEASONS.find(s => s.id === state.season.currentSeasonId);
  const banner = document.getElementById("seasonBanner");
  if (!season) {
    banner.innerHTML = `<div class="season-banner-title">No active season</div>`;
  } else {
    banner.innerHTML = `
      <div class="season-banner-title">${season.icon} ${escapeHtml(season.name)}</div>
      <div class="season-banner-sub">Earn season XP by completing quests. Reach new tiers for rewards and the exclusive title "${escapeHtml(season.titleReward)}".</div>
      <div class="season-banner-time">Tier ${state.season.tier} / ${SEASON_TIER_REWARDS.length} · ${state.season.xp} season XP</div>
    `;
  }

  const track = document.getElementById("seasonTrack");
  track.innerHTML = SEASON_TIER_REWARDS.map((reward, i) => {
    const tierNum = i + 1;
    const unlocked = state.season.tier >= tierNum;
    return `<div class="season-tier ${unlocked ? "unlocked" : ""}">
      <div class="season-tier-num">T${tierNum}</div>
      <div class="season-tier-icon">${unlocked ? "🎁" : "🔒"}</div>
      <div class="season-tier-reward">${escapeHtml(reward)}</div>
    </div>`;
  }).join("");

  const achGrid = document.getElementById("seasonAchievementGrid");
  const defs = [
    { id: "first_quest", icon: "🎯", name: "First Step", desc: "Complete your first quest" },
    { id: "ten_quests", icon: "🔥", name: "Getting Started", desc: "Complete 10 quests" },
    { id: "fifty_quests", icon: "⚡", name: "Dedicated", desc: "Complete 50 quests" },
    { id: "week_streak", icon: "📅", name: "Week Warrior", desc: "Reach a 7-day streak" },
    { id: "month_streak", icon: "🏅", name: "Iron Will", desc: "Reach a 30-day streak" },
    { id: "boss_slayer", icon: "☠", name: "Boss Slayer", desc: "Defeat any boss" },
    { id: "level_10", icon: "⭐", name: "Rising Star", desc: "Reach level 10" },
    { id: "level_50", icon: "🌟", name: "Halfway There", desc: "Reach level 50" }
  ];
  achGrid.innerHTML = defs.map(d => {
    const unlocked = !!state.season.achievements[d.id];
    return `<div class="achievement-card ${unlocked ? "unlocked" : ""}">
      <div class="achievement-icon">${unlocked ? d.icon : "🔒"}</div>
      <div>
        <div class="achievement-name">${escapeHtml(d.name)}</div>
        <div class="achievement-desc">${escapeHtml(d.desc)}</div>
      </div>
    </div>`;
  }).join("");
}

/* =====================================================================
   22. RENDER — PROFESSION PANEL
   ===================================================================== */

function renderProfessionPanel() {
  const cls = state.character.class;
  const ladder = document.getElementById("professionLadder");
  const detail = document.getElementById("professionDetail");

  if (!cls || !PROFESSIONS[cls]) {
    ladder.innerHTML = "";
    detail.innerHTML = `<div class="empty-state"><p>Choose a class on the Status screen to begin a profession.</p></div>`;
    return;
  }

  const prof = PROFESSIONS[cls];
  const progress = state.professions[cls] || { xp: 0, rank: 0 };
  ladder.innerHTML = prof.ladder.map((rung, i) => {
    const reached = i <= progress.rank;
    const current = i === progress.rank;
    return `<div class="profession-rung ${reached ? "reached" : ""} ${current ? "current" : ""}">${rung}</div>`;
  }).join("");

  const neededPerRank = 80;
  const nextRankXp = (progress.rank + 1) * neededPerRank;
  const isMax = progress.rank >= prof.ladder.length - 1;
  const pct = isMax ? 100 : clamp(((progress.xp % neededPerRank) / neededPerRank) * 100, 0, 100);

  detail.innerHTML = `
    <div style="font-family:var(--font-display);font-size:20px;font-weight:700;">${prof.icon} ${escapeHtml(prof.name)}</div>
    <div style="color:var(--text-3);font-size:13px;margin-top:4px;">Current rank: ${prof.ladder[progress.rank]}</div>
    <div class="profession-bar"><div class="profession-bar-fill" style="width:${pct}%"></div></div>
    <div style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-3);margin-top:6px;">${isMax ? "Maximum rank reached" : `${progress.xp} total profession XP`}</div>
  `;
}

/* =====================================================================
   23. RENDER — GUILD (preview / multiplayer architecture stub)
   ===================================================================== */

function renderGuildPanel() {
  const preview = document.getElementById("guildPreview");
  preview.innerHTML = `
    <div class="guild-card">
      <h3>⚑ Shared Goals</h3>
      <p>Team up with other hunters to complete collective objectives. Contribute quest completions toward a shared target.</p>
      <span class="guild-locked-badge">🔒 Requires multiplayer connection</span>
    </div>
    <div class="guild-card">
      <h3>⚔ Raids</h3>
      <p>Face down massive bosses that no single hunter could defeat alone. Coordinate attacks with guildmates.</p>
      <span class="guild-locked-badge">🔒 Requires multiplayer connection</span>
    </div>
    <div class="guild-card">
      <h3>🏆 Leaderboards</h3>
      <p>Compare level, streak, and rank against your guild and the wider hunter community.</p>
      <span class="guild-locked-badge">🔒 Requires multiplayer connection</span>
    </div>
  `;
}

/* =====================================================================
   24. RENDER — CALENDAR HEATMAP
   ===================================================================== */

function renderCalendar() {
  document.getElementById("calendarStreakText").textContent =
    `Current streak: ${state.character.streak} days · Longest: ${state.character.longestStreak} days`;

  const grid = document.getElementById("heatmapWrap");
  const days = 371; // 53 weeks
  const today = new Date();
  const cells = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const count = state.heatmap[key] || 0;
    let level = 0;
    if (count >= 1) level = 1;
    if (count >= 3) level = 2;
    if (count >= 5) level = 3;
    if (count >= 8) level = 4;
    cells.push(`<div class="heatmap-cell level-${level}" title="${key}: ${count} actions"></div>`);
  }
  grid.innerHTML = `<div class="heatmap-grid">${cells.join("")}</div>`;
}

/* =====================================================================
   25. RENDER — HISTORY / TIMELINE
   ===================================================================== */

function renderHistory() {
  const list = document.getElementById("timelineList");
  if (state.history.length === 0) {
    list.innerHTML = `<div class="empty-state"><p>Your chronicle is empty. Start completing quests to write your story.</p></div>`;
    return;
  }
  list.innerHTML = state.history.map(h => `
    <div class="timeline-item">
      <div class="timeline-date">${h.date}</div>
      <div class="timeline-text">${escapeHtml(h.text)}</div>
    </div>
  `).join("");
}

/* =====================================================================
   26. ARCADE / MINIGAMES
   ===================================================================== */

const ARCADE_GAMES = [
  { id: "reaction", icon: "🎯", name: "Reaction Test", desc: "Tap the moment it appears." },
  { id: "memory", icon: "🧩", name: "Memory Game", desc: "Match all the pairs." },
  { id: "math", icon: "🔢", name: "Math Challenge", desc: "Solve as many as you can in 30s." },
  { id: "typing", icon: "⌨️", name: "Typing Speed", desc: "Type the phrase accurately and fast." },
  { id: "focus", icon: "⏱️", name: "Focus Timer", desc: "Hold your focus for the set duration." }
];

function renderArcadeGrid() {
  const grid = document.getElementById("arcadeGrid");
  grid.innerHTML = ARCADE_GAMES.map(g => {
    const best = state.arcadeHighscores[g.id];
    return `<div class="arcade-card" data-arcade-game="${g.id}">
      <div class="arcade-icon">${g.icon}</div>
      <div class="arcade-name">${escapeHtml(g.name)}</div>
      <div class="arcade-desc">${escapeHtml(g.desc)}</div>
      ${best != null ? `<div style="font-size:11px;color:var(--text-3);margin-bottom:8px;font-family:var(--font-mono);">Best: ${best}</div>` : ""}
      <button class="btn-primary btn-small">Play</button>
    </div>`;
  }).join("");
  grid.querySelectorAll("[data-arcade-game]").forEach(card => {
    card.addEventListener("click", () => launchArcadeGame(card.dataset.arcadeGame));
  });
}

function rewardArcadeResult(gameId, score, xpBase, coinBase) {
  const prevBest = state.arcadeHighscores[gameId] || 0;
  if (score > prevBest) state.arcadeHighscores[gameId] = score;
  let xpMult = activeBuffMultiplier("arcade") * worldEventMultiplier("xp");
  const xp = grantXP(Math.round(xpBase * xpMult), "perception");
  const coins = grantCoins(coinBase);
  queueToast("Arcade Result", `+${xp} XP, +${coins} coins`, "reward");
  SFX.complete();
  bumpHeatmap();
  saveAndRenderAll();
}

function closeArcadeStage() {
  const stage = document.getElementById("arcadeStage");
  stage.classList.add("hidden");
  stage.innerHTML = "";
  clearArcadeTimers();
}

let arcadeTimers = [];
function clearArcadeTimers() {
  arcadeTimers.forEach(t => clearTimeout(t) || clearInterval(t));
  arcadeTimers = [];
}

function launchArcadeGame(gameId) {
  clearArcadeTimers();
  const stage = document.getElementById("arcadeStage");
  stage.classList.remove("hidden");
  stage.scrollIntoView({ behavior: "smooth", block: "nearest" });

  if (gameId === "reaction") renderReactionGame(stage);
  else if (gameId === "memory") renderMemoryGame(stage);
  else if (gameId === "math") renderMathGame(stage);
  else if (gameId === "typing") renderTypingGame(stage);
  else if (gameId === "focus") renderFocusGame(stage);
}

/* ---- Reaction Test ---- */
function renderReactionGame(stage) {
  stage.innerHTML = `
    <button class="icon-btn arcade-stage-close" id="arcadeClose">✕</button>
    <h3>🎯 Reaction Test</h3>
    <p style="color:var(--text-3);font-size:13px;">Click the target the instant it turns green.</p>
    <button class="arcade-target" id="reactionTarget" style="background:var(--surface-hover);">Wait...</button>
    <div id="reactionResult" style="font-family:var(--font-mono);color:var(--text-3);"></div>
  `;
  document.getElementById("arcadeClose").addEventListener("click", closeArcadeStage);
  const target = document.getElementById("reactionTarget");
  const result = document.getElementById("reactionResult");
  let startTime = null;
  let ready = false;
  const delay = 800 + Math.random() * 2200;
  const t = setTimeout(() => {
    ready = true;
    target.style.background = "var(--green)";
    target.textContent = "CLICK!";
    startTime = performance.now();
  }, delay);
  arcadeTimers.push(t);
  target.addEventListener("click", () => {
    if (!ready) {
      result.textContent = "Too soon! Try again.";
      SFX.error();
      return;
    }
    const ms = Math.round(performance.now() - startTime);
    result.textContent = `Reaction time: ${ms}ms`;
    const score = Math.max(0, 1000 - ms);
    rewardArcadeResult("reaction", score, 14, 6);
    target.style.background = "var(--surface-hover)";
    target.textContent = "Done";
  }, { once: true });
}

/* ---- Memory Game ---- */
function renderMemoryGame(stage) {
  const emojis = ["🔥","💧","⚡","🌙","⭐","🍀","🎯","🧠"];
  const deck = seededShuffle([...emojis, ...emojis], Date.now() % 100000);
  stage.innerHTML = `
    <button class="icon-btn arcade-stage-close" id="arcadeClose">✕</button>
    <h3>🧩 Memory Game</h3>
    <p style="color:var(--text-3);font-size:13px;">Match all 8 pairs in as few moves as possible.</p>
    <div class="memory-grid" id="memoryGrid"></div>
    <div id="memoryResult" style="font-family:var(--font-mono);color:var(--text-3);">Moves: 0</div>
  `;
  document.getElementById("arcadeClose").addEventListener("click", closeArcadeStage);
  const grid = document.getElementById("memoryGrid");
  let flipped = [];
  let matched = new Set();
  let moves = 0;
  let lock = false;

  grid.innerHTML = deck.map((emo, i) => `<button class="memory-tile" data-idx="${i}" data-emo="${emo}"></button>`).join("");
  grid.querySelectorAll(".memory-tile").forEach(tile => {
    tile.addEventListener("click", () => {
      const idx = parseInt(tile.dataset.idx, 10);
      if (lock || matched.has(idx) || flipped.includes(idx)) return;
      tile.textContent = tile.dataset.emo;
      tile.classList.add("flipped");
      flipped.push(idx);
      if (flipped.length === 2) {
        moves++;
        document.getElementById("memoryResult").textContent = `Moves: ${moves}`;
        lock = true;
        const [a, b] = flipped;
        const tileA = grid.querySelector(`[data-idx="${a}"]`);
        const tileB = grid.querySelector(`[data-idx="${b}"]`);
        if (tileA.dataset.emo === tileB.dataset.emo) {
          matched.add(a); matched.add(b);
          tileA.classList.add("matched"); tileB.classList.add("matched");
          flipped = [];
          lock = false;
          if (matched.size === deck.length) {
            const score = Math.max(10, 200 - moves * 5);
            document.getElementById("memoryResult").textContent = `Complete in ${moves} moves!`;
            rewardArcadeResult("memory", score, 18, 8);
          }
        } else {
          const t = setTimeout(() => {
            tileA.textContent = ""; tileA.classList.remove("flipped");
            tileB.textContent = ""; tileB.classList.remove("flipped");
            flipped = [];
            lock = false;
          }, 700);
          arcadeTimers.push(t);
        }
      }
    });
  });
}

/* ---- Math Challenge ---- */
function renderMathGame(stage) {
  stage.innerHTML = `
    <button class="icon-btn arcade-stage-close" id="arcadeClose">✕</button>
    <h3>🔢 Math Challenge</h3>
    <p style="color:var(--text-3);font-size:13px;">Solve as many as you can before time runs out.</p>
    <div id="mathTimer" style="font-family:var(--font-mono);color:var(--cyan);">30s</div>
    <div class="math-problem" id="mathProblem"></div>
    <input type="number" class="math-input" id="mathInput" autocomplete="off">
    <div id="mathScore" style="font-family:var(--font-mono);color:var(--text-3);margin-top:10px;">Score: 0</div>
  `;
  document.getElementById("arcadeClose").addEventListener("click", closeArcadeStage);
  let score = 0;
  let timeLeft = 30;
  let answer = 0;

  function nextProblem() {
    const a = Math.floor(Math.random() * 12) + 1;
    const b = Math.floor(Math.random() * 12) + 1;
    const ops = ["+", "-", "×"];
    const op = ops[Math.floor(Math.random() * ops.length)];
    if (op === "+") answer = a + b;
    else if (op === "-") answer = a - b;
    else answer = a * b;
    document.getElementById("mathProblem").textContent = `${a} ${op} ${b} = ?`;
  }
  nextProblem();
  const input = document.getElementById("mathInput");
  input.focus();
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      if (parseInt(input.value, 10) === answer) {
        score++;
        document.getElementById("mathScore").textContent = `Score: ${score}`;
        SFX.click();
      }
      input.value = "";
      nextProblem();
    }
  });
  const interval = setInterval(() => {
    timeLeft--;
    document.getElementById("mathTimer").textContent = `${timeLeft}s`;
    if (timeLeft <= 0) {
      clearInterval(interval);
      input.disabled = true;
      document.getElementById("mathProblem").textContent = "Time's up!";
      rewardArcadeResult("math", score, score * 4, score * 2);
    }
  }, 1000);
  arcadeTimers.push(interval);
}

/* ---- Typing Speed ---- */
const TYPING_PHRASES = [
  "Discipline turns intention into identity.",
  "Small daily wins compound into massive change.",
  "The grind is the glory in disguise.",
  "Consistency is the rarest superpower.",
  "Every quest completed is a step toward mastery."
];
function renderTypingGame(stage) {
  const phrase = TYPING_PHRASES[Math.floor(Math.random() * TYPING_PHRASES.length)];
  stage.innerHTML = `
    <button class="icon-btn arcade-stage-close" id="arcadeClose">✕</button>
    <h3>⌨️ Typing Speed</h3>
    <p style="color:var(--text-3);font-size:13px;">Type the phrase exactly. Speed and accuracy both count.</p>
    <div class="typing-prompt" id="typingPrompt"></div>
    <input type="text" class="typing-input" id="typingInput" autocomplete="off" autocapitalize="off" spellcheck="false">
    <div id="typingResult" style="font-family:var(--font-mono);color:var(--text-3);margin-top:10px;"></div>
  `;
  document.getElementById("arcadeClose").addEventListener("click", closeArcadeStage);
  const promptEl = document.getElementById("typingPrompt");
  const input = document.getElementById("typingInput");
  let startTime = null;
  let finished = false;

  function renderPrompt(typed) {
    let html = "";
    for (let i = 0; i < phrase.length; i++) {
      const ch = phrase[i];
      if (i < typed.length) {
        html += `<span class="${typed[i] === ch ? "char-correct" : "char-wrong"}">${escapeHtml(ch)}</span>`;
      } else {
        html += `<span class="char-pending">${escapeHtml(ch)}</span>`;
      }
    }
    promptEl.innerHTML = html;
  }
  renderPrompt("");
  input.focus();
  input.addEventListener("input", () => {
    if (finished) return;
    if (!startTime) startTime = performance.now();
    const typed = input.value;
    renderPrompt(typed);
    if (typed === phrase) {
      finished = true;
      const seconds = (performance.now() - startTime) / 1000;
      const wpm = Math.round((phrase.split(" ").length / seconds) * 60);
      document.getElementById("typingResult").textContent = `Completed in ${seconds.toFixed(1)}s · ${wpm} WPM`;
      input.disabled = true;
      rewardArcadeResult("typing", wpm, Math.min(40, wpm), Math.min(20, Math.round(wpm / 2)));
    }
  });
}

/* ---- Focus Timer ---- */
function renderFocusGame(stage) {
  stage.innerHTML = `
    <button class="icon-btn arcade-stage-close" id="arcadeClose">✕</button>
    <h3>⏱️ Focus Timer</h3>
    <p style="color:var(--text-3);font-size:13px;">Stay on this screen without switching away. Don't click anything else.</p>
    <div class="arcade-big-number" id="focusCountdown">20</div>
    <p style="color:var(--text-3);font-size:12px;">seconds remaining</p>
  `;
  document.getElementById("arcadeClose").addEventListener("click", closeArcadeStage);
  let remaining = 20;
  let broke = false;
  const onBlur = () => { broke = true; };
  window.addEventListener("blur", onBlur);
  const interval = setInterval(() => {
    remaining--;
    const el = document.getElementById("focusCountdown");
    if (el) el.textContent = remaining;
    if (remaining <= 0) {
      clearInterval(interval);
      window.removeEventListener("blur", onBlur);
      if (el) el.textContent = broke ? "Lost focus" : "Complete!";
      rewardArcadeResult("focus", broke ? 5 : 25, broke ? 5 : 20, broke ? 2 : 10);
    }
  }, 1000);
  arcadeTimers.push(interval);
}

/* =====================================================================
   27. MASTER RENDER DISPATCH
   ===================================================================== */

function renderAll() {
  renderTopLevelIndicators();
  renderStatus();
  renderQuestsPanel();
  renderSkillTree();
  renderBosses();
  renderDungeons();
  renderInventory();
  renderPetPanel();
  renderSeasonPanel();
  renderProfessionPanel();
  renderGuildPanel();
  renderArcadeGrid();
  renderCalendar();
  renderHistory();
}

function saveAndRenderAll() {
  saveState();
  renderAll();
}

/* =====================================================================
   28. NAVIGATION
   ===================================================================== */

function switchPanel(panelId) {
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.panel === panelId));
  document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === `panel-${panelId}`));
  SFX.click();
}

function initNav() {
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => switchPanel(btn.dataset.panel));
  });
}

function initQuestTabs() {
  document.querySelectorAll(".quest-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".quest-tab").forEach(t => t.classList.toggle("active", t === tab));
      document.querySelectorAll(".quest-tab-panel").forEach(p => p.classList.toggle("active", p.id === `qtab-${tab.dataset.qtab}`));
      SFX.click();
    });
  });
}

/* =====================================================================
   29. MODALS — confirm + custom habit
   ===================================================================== */

let confirmCallback = null;
function openConfirmModal(title, body, onConfirm) {
  document.getElementById("confirmModalTitle").textContent = title;
  document.getElementById("confirmModalBody").textContent = body;
  confirmCallback = onConfirm;
  document.getElementById("confirmModalOverlay").classList.remove("hidden");
}
function closeConfirmModal() {
  document.getElementById("confirmModalOverlay").classList.add("hidden");
  confirmCallback = null;
}

function initConfirmModal() {
  document.getElementById("confirmModalCancel").addEventListener("click", closeConfirmModal);
  document.getElementById("confirmModalConfirm").addEventListener("click", () => {
    if (confirmCallback) confirmCallback();
    closeConfirmModal();
  });
  document.getElementById("confirmModalOverlay").addEventListener("click", (e) => {
    if (e.target.id === "confirmModalOverlay") closeConfirmModal();
  });
}

let selectedHabitDifficulty = "easy";
let selectedHabitColor = HABIT_COLORS[0];
let selectedHabitIcon = HABIT_ICONS[0];

function initCustomHabitModal() {
  const overlay = document.getElementById("customHabitModalOverlay");
  document.getElementById("openCustomHabitModal").addEventListener("click", () => {
    document.getElementById("habitNameInput").value = "";
    selectedHabitDifficulty = "easy";
    selectedHabitColor = HABIT_COLORS[0];
    selectedHabitIcon = HABIT_ICONS[0];
    buildDifficultyPick();
    buildColorPick();
    buildIconPick();
    overlay.classList.remove("hidden");
  });
  document.getElementById("closeCustomHabitModal").addEventListener("click", () => overlay.classList.add("hidden"));
  document.getElementById("cancelCustomHabit").addEventListener("click", () => overlay.classList.add("hidden"));
  overlay.addEventListener("click", (e) => { if (e.target.id === "customHabitModalOverlay") overlay.classList.add("hidden"); });

  document.getElementById("saveCustomHabit").addEventListener("click", () => {
    const name = document.getElementById("habitNameInput").value.trim();
    if (!name) { SFX.error(); return; }
    const category = document.getElementById("habitCategoryInput").value;
    createCustomHabit({ name, category, difficulty: selectedHabitDifficulty, color: selectedHabitColor, icon: selectedHabitIcon });
    overlay.classList.add("hidden");
    SFX.unlock();
  });
}

function buildDifficultyPick() {
  const pick = document.getElementById("habitDifficultyPick");
  pick.querySelectorAll(".diff-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.diff === selectedHabitDifficulty);
    btn.onclick = () => { selectedHabitDifficulty = btn.dataset.diff; buildDifficultyPick(); };
  });
}
function buildColorPick() {
  const pick = document.getElementById("habitColorPick");
  pick.innerHTML = HABIT_COLORS.map(c =>
    `<button class="color-swatch ${c === selectedHabitColor ? "selected" : ""}" style="background:${c};color:${c}" data-color="${c}"></button>`
  ).join("");
  pick.querySelectorAll(".color-swatch").forEach(btn => {
    btn.addEventListener("click", () => { selectedHabitColor = btn.dataset.color; buildColorPick(); });
  });
}
function buildIconPick() {
  const pick = document.getElementById("habitIconPick");
  pick.innerHTML = HABIT_ICONS.map(ic =>
    `<button class="icon-swatch ${ic === selectedHabitIcon ? "selected" : ""}" data-icon="${ic}">${ic}</button>`
  ).join("");
  pick.querySelectorAll(".icon-swatch").forEach(btn => {
    btn.addEventListener("click", () => { selectedHabitIcon = btn.dataset.icon; buildIconPick(); });
  });
}

/* =====================================================================
   30. AWAKENING / ONBOARDING
   ===================================================================== */

let selectedAwakenClass = null;

function initAwakening() {
  const overlay = document.getElementById("awakeningOverlay");
  const isNewCharacter = !state.character.class;
  if (!isNewCharacter) { overlay.classList.add("hidden"); return; }

  const grid = document.getElementById("classPickGrid");
  grid.innerHTML = Object.entries(CLASSES).map(([key, cls]) =>
    `<button class="class-pick-card" data-class="${key}" type="button">
      <span class="class-pick-icon">${cls.icon}</span>
      <span class="class-pick-name">${escapeHtml(cls.name)}</span>
      <span class="class-pick-desc">${escapeHtml(cls.passive)}</span>
    </button>`
  ).join("");
  grid.querySelectorAll(".class-pick-card").forEach(card => {
    card.addEventListener("click", () => {
      selectedAwakenClass = card.dataset.class;
      grid.querySelectorAll(".class-pick-card").forEach(c => c.classList.toggle("selected", c === card));
      SFX.click();
    });
  });

  document.getElementById("awakenConfirm").addEventListener("click", () => {
    const nameInput = document.getElementById("awakenName");
    const name = nameInput.value.trim() || "Hunter";
    if (!selectedAwakenClass) {
      SFX.error();
      nameInput.focus();
      return;
    }
    state.character.name = name;
    state.character.class = selectedAwakenClass;
    lastKnownRank = getRankForLevel(state.character.level);
    addHistory("class", `Awakened as ${CLASSES[selectedAwakenClass].name}`);
    overlay.classList.add("hidden");
    SFX.levelUp();
    saveAndRenderAll();
  });
}

/* =====================================================================
   31. TOP BAR CONTROLS
   ===================================================================== */

function initTopBarControls() {
  document.getElementById("muteBtn").addEventListener("click", (e) => {
    state.meta.soundOn = !state.meta.soundOn;
    e.target.textContent = state.meta.soundOn ? "🔊" : "🔇";
    saveState();
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    openConfirmModal("Reset Character", "This will permanently erase all progress and start over. This cannot be undone.", () => {
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    });
  });

  document.getElementById("prestigeBtn").addEventListener("click", () => {
    openConfirmModal("Prestige Reset", "You will return to Level 1 with a permanent Prestige title. Stats, skills, inventory and history are kept.", () => {
      doPrestige();
    });
  });

  document.getElementById("titleSelect").addEventListener("change", (e) => {
    state.character.activeTitle = e.target.value;
    saveState();
  });
}

/* =====================================================================
   32. INIT
   ===================================================================== */

function init() {
  if (state.character.class) lastKnownRank = getRankForLevel(state.character.level);
  handleDailyRollover();

  initAwakening();
  initNav();
  initQuestTabs();
  initConfirmModal();
  initCustomHabitModal();
  initTopBarControls();

  document.getElementById("muteBtn").textContent = state.meta.soundOn ? "🔊" : "🔇";

  renderAll();

  // periodic buff expiry refresh
  setInterval(() => { renderTopLevelIndicators(); }, 15000);
}

document.addEventListener("DOMContentLoaded", init);

})();
