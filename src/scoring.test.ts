import { describe, expect, it } from 'vitest';
import { calculateRound, BONUS_DEFS, getFanOptions } from './scoring';

function sum(arr: number[]) {
  return arr.reduce((a, b) => a + b, 0);
}

describe('Hong Er 5-Player Scoring Engine', () => {
  it('Example 1: A & B win, catch 1 (base 3), 3 fan -> C/D/E -24, A/B +36', () => {
    const res = calculateRound({
      winners: [0, 1],
      catchCount: 1,
      fan: 3,
      bonuses: [],
    });
    expect(res.mode).toBe('normal_2v3');
    expect(res.cappedUnit).toBe(24);
    expect(res.isCapped).toBe(false);
    expect(res.deltas).toEqual([36, 36, -24, -24, -24]);
    expect(sum(res.deltas)).toBe(0);
  });

  it('Example 2: A & B win, catch 1 (base 3), 5 fan -> C/D/E capped at -80, A/B +120', () => {
    const res = calculateRound({
      winners: [0, 1],
      catchCount: 1,
      fan: 5,
      bonuses: [],
    });
    expect(res.cappedUnit).toBe(80);
    expect(res.isCapped).toBe(true);
    expect(res.deltas).toEqual([120, 120, -80, -80, -80]);
    expect(sum(res.deltas)).toBe(0);
  });

  it('No decimals: 2 winners catch 1, 0 fan -> 9 split as 5 & 4, rotatable remainder', () => {
    const res1 = calculateRound({
      winners: [0, 1],
      catchCount: 1,
      fan: 0,
      bonuses: [],
      extraWinnerOffset: 0,
    });
    expect(res1.deltas).toEqual([5, 4, -3, -3, -3]);
    expect(sum(res1.deltas)).toBe(0);

    const res2 = calculateRound({
      winners: [0, 1],
      catchCount: 1,
      fan: 0,
      bonuses: [],
      extraWinnerOffset: 1,
    });
    expect(res2.deltas).toEqual([4, 5, -3, -3, -3]);
    expect(sum(res2.deltas)).toBe(0);
  });

  it('3 winners vs 2 losers: catch clamped to max 2, capped at 80 splits 160 -> 54/53/53', () => {
    const res = calculateRound({
      winners: [0, 1, 2],
      catchCount: 3, // should clamp to 2
      fan: 4, // 6 * 16 = 96 -> capped 80
      bonuses: [],
    });
    expect(res.mode).toBe('normal_3v2');
    expect(res.effectiveCatchCount).toBe(2);
    expect(res.cappedUnit).toBe(80);
    expect(res.deltas).toEqual([54, 53, 53, -80, -80]);
    expect(sum(res.deltas)).toBe(0);
  });

  it('1v4 Solo Win: base 12, cap 300 per loser (max +1200) + 3 red 2 bonus (+120)', () => {
    const resNormal = calculateRound({
      winners: [0],
      catchCount: 1, // normalized to 4
      fan: 3, // 12 * 8 = 96
      bonuses: [{ id: 'b1', playerIndex: 0, type: 'three_red2' }],
    });
    expect(resNormal.mode).toBe('solo_win');
    expect(resNormal.baseScore).toBe(12);
    expect(resNormal.cappedUnit).toBe(96);
    expect(resNormal.baseDeltas).toEqual([384, -96, -96, -96, -96]);
    expect(resNormal.bonusDeltas).toEqual([120, -30, -30, -30, -30]);
    expect(resNormal.deltas).toEqual([504, -126, -126, -126, -126]);
    expect(sum(resNormal.deltas)).toBe(0);

    const resCapped = calculateRound({
      winners: [2],
      catchCount: 4,
      fan: 5, // 12 * 32 = 384 -> capped 300
      bonuses: [{ id: 'b2', playerIndex: 2, type: 'three_red2' }],
    });
    expect(resCapped.cappedUnit).toBe(300);
    expect(resCapped.isCapped).toBe(true);
    expect(resCapped.baseDeltas).toEqual([-300, -300, 1200, -300, -300]);
    expect(resCapped.deltas).toEqual([-330, -330, 1320, -330, -330]);
    expect(sum(resCapped.deltas)).toBe(0);
  });

  it('1v4 Solo Lose: base 3, each of 4 winners gets min(3*2^fan, 80), solo still gets 3 red 2 bonus', () => {
    // Player 0 is the solo loser, players 1,2,3,4 win
    const res = calculateRound({
      winners: [1, 2, 3, 4],
      catchCount: 1,
      fan: 3, // 3 * 8 = 24 per winner -> solo loses 96, but wins 120 from 3 red 2 => net +24
      bonuses: [{ id: 'b1', playerIndex: 0, type: 'three_red2' }],
    });
    expect(res.mode).toBe('solo_lose');
    expect(res.baseDeltas).toEqual([-96, 24, 24, 24, 24]);
    expect(res.bonusDeltas).toEqual([120, -30, -30, -30, -30]);
    expect(res.deltas).toEqual([24, -6, -6, -6, -6]);
    expect(sum(res.deltas)).toBe(0);

    // Capped at 5 fan: each winner +80, solo -320, plus 3 red 2 (+120) => solo -200, each winner +50
    const resCapped = calculateRound({
      winners: [1, 2, 3, 4],
      catchCount: 1,
      fan: 5,
      bonuses: [{ id: 'b1', playerIndex: 0, type: 'three_red2' }],
    });
    expect(resCapped.baseDeltas).toEqual([-320, 80, 80, 80, 80]);
    expect(resCapped.deltas).toEqual([-200, 50, 50, 50, 50]);
    expect(sum(resCapped.deltas)).toBe(0);
  });

  it('All 7-same through 12-same bonuses match exact table and stay zero-sum', () => {
    const expected: Array<[keyof typeof BONUS_DEFS, number, number]> = [
      ['same_7', 20, 80],
      ['same_8', 30, 120],
      ['same_9', 50, 200],
      ['same_10', 100, 400],
      ['same_11', 500, 2000],
      ['same_12', 1000, 4000],
      ['three_red2', 30, 120],
    ];

    for (const [type, perOther, totalWin] of expected) {
      expect(BONUS_DEFS[type].perOther).toBe(perOther);
      expect(BONUS_DEFS[type].totalWin).toBe(totalWin);
      const res = calculateRound({
        winners: [0, 1],
        catchCount: 1,
        fan: 0,
        bonuses: [{ id: 'x', playerIndex: 3, type }],
      });
      expect(res.bonusDeltas).toEqual([
        -perOther,
        -perOther,
        -perOther,
        totalWin,
        -perOther,
      ]);
      expect(sum(res.deltas)).toBe(0);
    }
  });

  it('Draw (和局): base deltas are 0, bonuses still settle cleanly and stay zero-sum', () => {
    const pureDraw = calculateRound({
      winners: [],
      isDraw: true,
      catchCount: 0,
      fan: 0,
      bonuses: [],
    });
    expect(pureDraw.mode).toBe('draw');
    expect(pureDraw.deltas).toEqual([0, 0, 0, 0, 0]);
    expect(sum(pureDraw.deltas)).toBe(0);

    const drawWithBonus = calculateRound({
      winners: [],
      isDraw: true,
      catchCount: 0,
      fan: 0,
      bonuses: [{ id: 'b1', playerIndex: 1, type: 'same_7' }],
    });
    expect(drawWithBonus.mode).toBe('draw');
    expect(drawWithBonus.baseDeltas).toEqual([0, 0, 0, 0, 0]);
    expect(drawWithBonus.deltas).toEqual([-20, 80, -20, -20, -20]);
    expect(sum(drawWithBonus.deltas)).toBe(0);
  });

  it('Dynamic fan options terminate cleanly at cap with no duplicate cap buttons', () => {
    // 2v3 catch 1 (base 3, cap 80): 0(3), 1(6), 2(12), 3(24), 4(48), 5+(80) -> 6 options
    const c1 = getFanOptions(2, 1);
    expect(c1.map((o) => o.unit)).toEqual([3, 6, 12, 24, 48, 80]);
    expect(c1[c1.length - 1]).toMatchObject({ fan: 5, label: '5番+', isCapped: true });

    // 2v3 catch 2 (base 6, cap 80): 0(6), 1(12), 2(24), 3(48), 4+(80) -> 5 options
    const c2 = getFanOptions(2, 2);
    expect(c2.map((o) => o.unit)).toEqual([6, 12, 24, 48, 80]);
    expect(c2[c2.length - 1]).toMatchObject({ fan: 4, label: '4番+', isCapped: true });

    // 2v3 catch 3 (base 9, cap 80): 0(9), 1(18), 2(36), 3(72), 4+(80) -> 5 options
    const c3 = getFanOptions(2, 3);
    expect(c3.map((o) => o.unit)).toEqual([9, 18, 36, 72, 80]);

    // 1v4 solo win (base 12, cap 300): 0(12), 1(24), 2(48), 3(96), 4(192), 5+(300) -> 6 options
    const solo = getFanOptions(1, 4);
    expect(solo.map((o) => o.unit)).toEqual([12, 24, 48, 96, 192, 300]);
  });
});
