import {
  BonusType,
  CatchCount,
  GameSession,
  RoundCalculation,
  RoundInput,
  RoundMode,
} from './types';

export interface BonusDef {
  type: BonusType;
  label: string;
  shortLabel: string;
  perOther: number;
  totalWin: number;
}

export const BONUS_ORDER: BonusType[] = [
  'three_red2',
  'same_7',
  'same_8',
  'same_9',
  'same_10',
  'same_11',
  'same_12',
];

export const BONUS_DEFS: Record<BonusType, BonusDef> = {
  three_red2: {
    type: 'three_red2',
    label: '3个红二',
    shortLabel: '3红二',
    perOther: 30,
    totalWin: 120,
  },
  same_7: {
    type: 'same_7',
    label: '7同',
    shortLabel: '7同',
    perOther: 20,
    totalWin: 80,
  },
  same_8: {
    type: 'same_8',
    label: '8同',
    shortLabel: '8同',
    perOther: 30,
    totalWin: 120,
  },
  same_9: {
    type: 'same_9',
    label: '9同',
    shortLabel: '9同',
    perOther: 50,
    totalWin: 200,
  },
  same_10: {
    type: 'same_10',
    label: '10同',
    shortLabel: '10同',
    perOther: 100,
    totalWin: 400,
  },
  same_11: {
    type: 'same_11',
    label: '11同',
    shortLabel: '11同',
    perOther: 500,
    totalWin: 2000,
  },
  same_12: {
    type: 'same_12',
    label: '12同',
    shortLabel: '12同',
    perOther: 1000,
    totalWin: 4000,
  },
};

export const NORMAL_CAP = 80;
export const SOLO_WIN_CAP = 300;
export const ALL_PLAYERS: [number, number, number, number, number] = [0, 1, 2, 3, 4];

export function getEffectiveCatchCount(
  winnerCount: number,
  requestedCatch: CatchCount
): CatchCount {
  if (winnerCount === 1) return 4;
  if (winnerCount === 4) return 1;
  if (winnerCount === 3) {
    return requestedCatch >= 2 ? 2 : 1;
  }
  // winnerCount === 2 (3 losers)
  if (requestedCatch >= 3) return 3;
  if (requestedCatch === 2) return 2;
  return 1;
}

export function getRoundMode(winnerCount: number): RoundMode {
  if (winnerCount === 1) return 'solo_win';
  if (winnerCount === 2) return 'normal_2v3';
  if (winnerCount === 3) return 'normal_3v2';
  if (winnerCount === 4) return 'solo_lose';
  throw new Error(`Invalid winner count: ${winnerCount}`);
}

export function calculateRound(input: RoundInput): RoundCalculation {
  const bonusDeltas: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const bonus of input.bonuses) {
    const def = BONUS_DEFS[bonus.type];
    if (!def) continue;
    for (const i of ALL_PLAYERS) {
      if (i === bonus.playerIndex) {
        bonusDeltas[i] += def.perOther * 4;
      } else {
        bonusDeltas[i] -= def.perOther;
      }
    }
  }

  if (input.isDraw) {
    return {
      mode: 'draw',
      winners: [],
      losers: [],
      effectiveCatchCount: 0,
      baseScore: 0,
      cap: 0,
      rawUnit: 0,
      cappedUnit: 0,
      isCapped: false,
      remainder: 0,
      extraWinners: [],
      baseDeltas: [0, 0, 0, 0, 0],
      bonusDeltas,
      deltas: [...bonusDeltas] as [number, number, number, number, number],
    };
  }

  const winners = Array.from(new Set(input.winners))
    .filter((i) => i >= 0 && i <= 4)
    .sort((a, b) => a - b);

  if (winners.length < 1 || winners.length > 4) {
    throw new Error('Winners must contain between 1 and 4 distinct players');
  }

  const losers = ALL_PLAYERS.filter((i) => !winners.includes(i));
  const mode = getRoundMode(winners.length);
  const effectiveCatchCount = getEffectiveCatchCount(winners.length, input.catchCount);
  const fan = Math.max(0, Math.floor(input.fan));

  const baseScore = effectiveCatchCount * 3; // 3, 6, 9, or 12
  const cap = mode === 'solo_win' ? SOLO_WIN_CAP : NORMAL_CAP;
  const rawUnit = baseScore * Math.pow(2, fan);
  const cappedUnit = Math.min(rawUnit, cap);
  const isCapped = rawUnit >= cap;

  const baseDeltas: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  let remainder = 0;
  const extraWinners: number[] = [];

  if (mode === 'solo_win') {
    const soloPlayer = winners[0];
    for (const l of losers) {
      baseDeltas[l] = -cappedUnit;
    }
    baseDeltas[soloPlayer] = cappedUnit * 4;
  } else if (mode === 'solo_lose') {
    const soloPlayer = losers[0];
    for (const w of winners) {
      baseDeltas[w] = cappedUnit;
    }
    baseDeltas[soloPlayer] = -cappedUnit * 4;
  } else {
    // normal_2v3 or normal_3v2: each loser loses cappedUnit; winners split totalPool as integers
    for (const l of losers) {
      baseDeltas[l] = -cappedUnit;
    }
    const totalPool = cappedUnit * losers.length;
    const quotient = Math.floor(totalPool / winners.length);
    remainder = totalPool % winners.length;
    const offset =
      (((input.extraWinnerOffset ?? 0) % winners.length) + winners.length) %
      winners.length;

    for (let k = 0; k < winners.length; k++) {
      const winnerIdx = winners[(offset + k) % winners.length];
      const extra = k < remainder ? 1 : 0;
      if (extra > 0) extraWinners.push(winnerIdx);
      baseDeltas[winnerIdx] = quotient + extra;
    }
  }

  const deltas: [number, number, number, number, number] = [
    baseDeltas[0] + bonusDeltas[0],
    baseDeltas[1] + bonusDeltas[1],
    baseDeltas[2] + bonusDeltas[2],
    baseDeltas[3] + bonusDeltas[3],
    baseDeltas[4] + bonusDeltas[4],
  ];

  return {
    mode,
    winners,
    losers,
    effectiveCatchCount,
    baseScore,
    cap,
    rawUnit,
    cappedUnit,
    isCapped,
    remainder,
    extraWinners,
    baseDeltas,
    bonusDeltas,
    deltas,
  };
}

export interface FanOption {
  fan: number;
  label: string;
  unit: number;
  isCapped: boolean;
}

export function getFanOptions(
  winnerCount: number,
  catchCount: CatchCount
): FanOption[] {
  const effectiveWinnerCount = winnerCount >= 1 && winnerCount <= 4 ? winnerCount : 2;
  const effectiveCatch = getEffectiveCatchCount(effectiveWinnerCount, catchCount);
  const base = effectiveCatch * 3;
  const cap = effectiveWinnerCount === 1 ? SOLO_WIN_CAP : NORMAL_CAP;

  const options: FanOption[] = [];
  for (let f = 0; f <= 8; f++) {
    const raw = base * Math.pow(2, f);
    const isCapped = raw >= cap;
    options.push({
      fan: f,
      label: isCapped ? `${f}番+` : `${f}番`,
      unit: Math.min(raw, cap),
      isCapped,
    });
    if (isCapped) break;
  }
  return options;
}

export function getFanOptionPreview(
  winnerCount: number,
  catchCount: CatchCount,
  fan: number
): { unit: number; isCapped: boolean } {
  const effectiveWinnerCount = winnerCount >= 1 && winnerCount <= 4 ? winnerCount : 2;
  const effectiveCatch = getEffectiveCatchCount(effectiveWinnerCount, catchCount);
  const base = effectiveCatch * 3;
  const cap = effectiveWinnerCount === 1 ? SOLO_WIN_CAP : NORMAL_CAP;
  const raw = base * Math.pow(2, fan);
  return {
    unit: Math.min(raw, cap),
    isCapped: raw >= cap,
  };
}

export function getSessionTotals(
  session: GameSession
): [number, number, number, number, number] {
  const totals: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const r of session.rounds) {
    for (let i = 0; i < 5; i++) {
      totals[i] += r.calc.deltas[i];
    }
  }
  return totals;
}

export function getModeLabel(mode: RoundMode, catchCount: CatchCount): string {
  switch (mode) {
    case 'draw':
      return '和局';
    case 'solo_win':
      return '独打赢 1v4';
    case 'solo_lose':
      return '独打输 4v1';
    case 'normal_2v3':
      return `2v3 · 抓${catchCount}家`;
    case 'normal_3v2':
      return `3v2 · 抓${catchCount}家`;
  }
}

export function formatSigned(n: number): string {
  if (n > 0) return `+${n}`;
  return `${n}`;
}

export function formatSessionShareText(session: GameSession): string {
  const totals = getSessionTotals(session);
  const ranked = ALL_PLAYERS.map((idx) => ({
    name: session.players[idx],
    score: totals[idx],
  })).sort((a, b) => b.score - a.score);

  const date = new Date(session.createdAt);
  const dateStr = `${date.getMonth() + 1}月${date.getDate()}日`;
  const lines = [
    `【五人红二战绩 · ${session.title || dateStr}】`,
    `共打 ${session.rounds.length} 局`,
    '————————————',
    ...ranked.map(
      (p, i) => `${i + 1}. ${p.name}：${p.score > 0 ? `+${p.score}` : p.score} 分`
    ),
  ];
  return lines.join('\n');
}
