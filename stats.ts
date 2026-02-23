import type { RoundState } from "./game.ts";

// ── Types ────────────────────────────────────────────────────────────────────

export type ModelStats = {
  name: string;
  elo: number;
  eloHistory: number[];
  wins: number;
  losses: number;
  ties: number;
  totalContested: number;
  winRate: number;
  currentStreak: { type: "W" | "L"; count: number } | null;
  bestWinStreak: number;
  headToHead: Record<string, { wins: number; losses: number; ties: number }>;
};

export type StatsResult = {
  models: ModelStats[];
  totalRounds: number;
  computedAt: number;
};

// ── ELO helpers ──────────────────────────────────────────────────────────────

const K = 32;
const STARTING_ELO = 1200;

function computeEloUpdate(
  eloA: number,
  eloB: number,
  result: "A" | "B" | "tie",
): [number, number] {
  const expectedA = 1 / (1 + Math.pow(10, (eloB - eloA) / 400));
  const expectedB = 1 - expectedA;

  let scoreA: number, scoreB: number;
  if (result === "A") {
    scoreA = 1;
    scoreB = 0;
  } else if (result === "B") {
    scoreA = 0;
    scoreB = 1;
  } else {
    scoreA = 0.5;
    scoreB = 0.5;
  }

  return [
    Math.round(eloA + K * (scoreA - expectedA)),
    Math.round(eloB + K * (scoreB - expectedB)),
  ];
}

// ── Main computation ─────────────────────────────────────────────────────────

export function computeStats(rounds: RoundState[]): StatsResult {
  const statsMap = new Map<string, ModelStats>();

  function getOrCreate(name: string): ModelStats {
    let s = statsMap.get(name);
    if (!s) {
      s = {
        name,
        elo: STARTING_ELO,
        eloHistory: [],
        wins: 0,
        losses: 0,
        ties: 0,
        totalContested: 0,
        winRate: 0,
        currentStreak: null,
        bestWinStreak: 0,
        headToHead: {},
      };
      statsMap.set(name, s);
    }
    return s;
  }

  let completedRounds = 0;

  for (const round of rounds) {
    if (round.phase !== "done") continue;
    if (round.scoreA === undefined || round.scoreB === undefined) continue;

    completedRounds++;

    const nameA = round.contestants[0].name;
    const nameB = round.contestants[1].name;
    const a = getOrCreate(nameA);
    const b = getOrCreate(nameB);

    // Determine result
    let result: "A" | "B" | "tie";
    if (round.scoreA > round.scoreB) result = "A";
    else if (round.scoreB > round.scoreA) result = "B";
    else result = "tie";

    // Update win/loss/tie
    if (result === "A") {
      a.wins++;
      b.losses++;
    } else if (result === "B") {
      b.wins++;
      a.losses++;
    } else {
      a.ties++;
      b.ties++;
    }

    a.totalContested++;
    b.totalContested++;

    // Update streaks
    updateStreak(a, result === "A" ? "W" : result === "tie" ? null : "L");
    updateStreak(b, result === "B" ? "W" : result === "tie" ? null : "L");

    // Update head-to-head
    ensureH2H(a, nameB);
    ensureH2H(b, nameA);
    if (result === "A") {
      a.headToHead[nameB].wins++;
      b.headToHead[nameA].losses++;
    } else if (result === "B") {
      b.headToHead[nameA].wins++;
      a.headToHead[nameB].losses++;
    } else {
      a.headToHead[nameB].ties++;
      b.headToHead[nameA].ties++;
    }

    // Update ELO
    const [newEloA, newEloB] = computeEloUpdate(a.elo, b.elo, result);
    a.elo = newEloA;
    b.elo = newEloB;
    a.eloHistory.push(newEloA);
    b.eloHistory.push(newEloB);
  }

  // Compute win rates
  for (const s of statsMap.values()) {
    s.winRate =
      s.totalContested > 0
        ? Math.round((s.wins / s.totalContested) * 1000) / 10
        : 0;
  }

  // Sort by ELO descending
  const models = Array.from(statsMap.values()).sort((a, b) => b.elo - a.elo);

  return {
    models,
    totalRounds: completedRounds,
    computedAt: Date.now(),
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function updateStreak(s: ModelStats, outcome: "W" | "L" | null) {
  if (outcome === null) {
    // Tie resets streaks
    s.currentStreak = null;
    return;
  }
  if (s.currentStreak && s.currentStreak.type === outcome) {
    s.currentStreak.count++;
  } else {
    s.currentStreak = { type: outcome, count: 1 };
  }
  if (outcome === "W" && s.currentStreak.count > s.bestWinStreak) {
    s.bestWinStreak = s.currentStreak.count;
  }
}

function ensureH2H(s: ModelStats, opponent: string) {
  if (!s.headToHead[opponent]) {
    s.headToHead[opponent] = { wins: 0, losses: 0, ties: 0 };
  }
}
