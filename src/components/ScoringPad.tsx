import React, { useMemo, useState, useEffect } from 'react';
import {
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import {
  ALL_PLAYERS,
  BONUS_DEFS,
  BONUS_ORDER,
  calculateRound,
  formatSigned,
  getFanOptions,
} from '../scoring';
import {
  BonusEntry,
  BonusType,
  CatchCount,
  RoundInput,
  RoundRecord,
} from '../types';
import { AnimatedNumber } from './AnimatedNumber';

interface Props {
  players: [string, string, string, string, string];
  totals: [number, number, number, number, number];
  nextRoundNumber: number;
  lastRound: RoundRecord | null;
  editingRound: RoundRecord | null;
  onSubmitRound: (input: RoundInput) => void;
  onCancelEdit: () => void;
  onEditRound: (round: RoundRecord) => void;
  onUndoLast: () => void;
}

export const ScoringPad: React.FC<Props> = ({
  players,
  totals,
  nextRoundNumber,
  lastRound,
  editingRound,
  onSubmitRound,
  onCancelEdit,
  onEditRound,
  onUndoLast,
}) => {
  const [selected, setSelected] = useState<number[]>([]);
  const [soloOutcome, setSoloOutcome] = useState<'win' | 'lose'>('win');
  const [catchCount, setCatchCount] = useState<CatchCount>(1);
  const [fan, setFan] = useState<number>(0);
  const [bonuses, setBonuses] = useState<BonusEntry[]>([]);

  // Clean bottom sheet for adding bonuses for a specific player (null = closed)
  const [bonusSheetPlayer, setBonusSheetPlayer] = useState<number | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);

  const isDraw = selected.length === 0;

  useEffect(() => {
    if (editingRound) {
      const {
        winners,
        isDraw: editDraw,
        catchCount: c,
        fan: f,
        bonuses: b,
      } = editingRound.input;
      if (editDraw || editingRound.calc.mode === 'draw' || winners.length === 0) {
        setSelected([]);
        setSoloOutcome('win');
        setCatchCount(1);
        setFan(0);
      } else {
        if (winners.length === 4) {
          const soloLoser = ALL_PLAYERS.find((i) => !winners.includes(i)) ?? 0;
          setSelected([soloLoser]);
          setSoloOutcome('lose');
        } else {
          setSelected([...winners]);
          setSoloOutcome('win');
        }
        setCatchCount(c === 4 || c === 0 ? 1 : c);
        setFan(f);
      }
      setBonuses(b.map((x) => ({ ...x })));
      setBonusSheetPlayer(null);
    }
  }, [editingRound]);

  const { winners, soloPlayerIndex, isSolo } = useMemo(() => {
    if (selected.length === 0) {
      return { winners: [], soloPlayerIndex: null, isSolo: false };
    }
    if (selected.length === 1) {
      const sp = selected[0];
      if (soloOutcome === 'win') {
        return { winners: [sp], soloPlayerIndex: sp, isSolo: true };
      }
      return {
        winners: ALL_PLAYERS.filter((i) => i !== sp),
        soloPlayerIndex: sp,
        isSolo: true,
      };
    }
    if (selected.length === 4) {
      const sp = ALL_PLAYERS.find((i) => !selected.includes(i)) ?? 0;
      return {
        winners: [...selected].sort((a, b) => a - b),
        soloPlayerIndex: sp,
        isSolo: true,
      };
    }
    return {
      winners: [...selected].sort((a, b) => a - b),
      soloPlayerIndex: null,
      isSolo: false,
    };
  }, [selected, soloOutcome]);

  const effectiveWinnerCountForPreview = winners.length > 0 ? winners.length : 2;
  const fanOptions = useMemo(
    () => getFanOptions(effectiveWinnerCountForPreview, catchCount),
    [effectiveWinnerCountForPreview, catchCount]
  );

  const maxFanOption = fanOptions[fanOptions.length - 1]?.fan ?? 5;
  const effectiveFan = Math.min(fan, maxFanOption);

  const syncSoloAutoBonus = (
    nextSelected: number[],
    nextSoloPlayer: number | null
  ) => {
    setBonuses((prev) => {
      const manual = prev.filter((b) => !b.autoAdded);
      if (
        nextSoloPlayer !== null &&
        (nextSelected.length === 1 || nextSelected.length === 4)
      ) {
        const alreadyHasRed2 = manual.some(
          (b) => b.playerIndex === nextSoloPlayer && b.type === 'three_red2'
        );
        if (alreadyHasRed2) return manual;
        return [
          {
            id: `auto_red2_${nextSoloPlayer}`,
            playerIndex: nextSoloPlayer,
            type: 'three_red2',
            autoAdded: true,
          },
          ...manual,
        ];
      }
      return manual;
    });
  };

  const handleTogglePlayer = (idx: number) => {
    let next: number[];
    if (selected.includes(idx)) {
      next = selected.filter((i) => i !== idx);
    } else {
      if (selected.length >= 4) return;
      next = [...selected, idx].sort((a, b) => a - b);
    }

    if (next.length !== 1) setSoloOutcome('win');
    if (next.length === 3 && catchCount === 3) setCatchCount(2);
    setSelected(next);

    const nextSolo =
      next.length === 1
        ? next[0]
        : next.length === 4
          ? (ALL_PLAYERS.find((i) => !next.includes(i)) ?? null)
          : null;
    syncSoloAutoBonus(next, nextSolo);
  };

  const previewCalc = useMemo(() => {
    if (isDraw) {
      return calculateRound({
        winners: [],
        isDraw: true,
        catchCount: 0,
        fan: 0,
        bonuses,
      });
    }
    return calculateRound({
      winners,
      catchCount,
      fan: effectiveFan,
      bonuses,
    });
  }, [isDraw, winners, catchCount, effectiveFan, bonuses]);

  const handleAddBonusForPlayer = (playerIdx: number, type: BonusType) => {
    setBonuses((prev) => [
      ...prev,
      {
        id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        playerIndex: playerIdx,
        type,
      },
    ]);
    setBonusSheetPlayer(null);
  };

  const handleRemoveBonus = (id: string) => {
    setBonuses((prev) => prev.filter((b) => b.id !== id));
  };

  const resetPad = () => {
    setSelected([]);
    setSoloOutcome('win');
    setCatchCount(1);
    setFan(0);
    setBonuses([]);
    setBonusSheetPlayer(null);
  };

  const handleConfirm = () => {
    onSubmitRound({
      winners: isDraw ? [] : winners,
      isDraw,
      catchCount: previewCalc.effectiveCatchCount,
      fan: isDraw ? 0 : effectiveFan,
      bonuses,
    });
    resetPad();
    setJustSubmitted(true);
    window.setTimeout(() => setJustSubmitted(false), 450);
  };

  const handleCancelEdit = () => {
    resetPad();
    onCancelEdit();
  };

  const hasDraftInput = selected.length > 0 || bonuses.length > 0;

  // Compute sliding indicator indices
  const catchOptions: CatchCount[] = winners.length === 3 ? [1, 2] : [1, 2, 3];
  const catchActiveIndex = Math.max(0, catchOptions.indexOf(catchCount));
  const fanActiveIndex = Math.max(
    0,
    fanOptions.findIndex((o) => o.fan === effectiveFan)
  );

  // Compact last-round summary
  const lastRoundSummary = useMemo(() => {
    if (!lastRound) return null;
    const { calc, input, roundNumber } = lastRound;
    const bonusText =
      input.bonuses.length > 0
        ? ` · ${input.bonuses
            .map((b) => `${players[b.playerIndex]}${BONUS_DEFS[b.type].shortLabel}`)
            .join('/')}`
        : '';

    if (calc.mode === 'draw') {
      return `第${roundNumber}局 和局${bonusText || ''}`;
    }

    const winnerNames =
      calc.mode === 'solo_lose'
        ? `${players[calc.losers[0]]}独打输`
        : calc.mode === 'solo_win'
          ? `${players[calc.winners[0]]}独打赢`
          : `${calc.winners.map((i) => players[i]).join('/')}赢`;

    const modePart =
      calc.mode === 'normal_2v3' || calc.mode === 'normal_3v2'
        ? ` 抓${calc.effectiveCatchCount}`
        : '';
    const fanPart = ` ${input.fan}番${calc.isCapped ? '顶' : ''}`;
    return `第${roundNumber}局 ${winnerNames}${modePart}${fanPart}${bonusText}`;
  }, [lastRound, players]);

  return (
    <>
      {editingRound && (
        <div className="edit-banner animate-pop">
          <span>正在修改第 {editingRound.roundNumber} 局</span>
          <button type="button" onClick={handleCancelEdit}>
            取消
          </button>
        </div>
      )}

      {/* 1. 5-Player Table Cards */}
      <section className={`surface-panel ${justSubmitted ? 'pulse-confirm' : ''}`}>
        <div className="panel-head">
          <span className="panel-title">点选赢家</span>
          <span className="panel-caption">
            {isDraw
              ? '不选即和局 · 点卡片下「+奖」记牌型奖'
              : selected.length === 1
                ? '独打局 · 已自动带出 3红二'
                : `${winners.length}赢${5 - winners.length}输 · 输家各 -${previewCalc.cappedUnit}${
                    previewCalc.isCapped ? '顶' : ''
                  }`}
          </span>
        </div>

        <div className="players-grid">
          {ALL_PLAYERS.map((idx) => {
            const isWin = !isDraw && winners.includes(idx);
            const isSoloLoser =
              !isDraw && isSolo && soloPlayerIndex === idx && winners.length === 4;
            const total = totals[idx];
            const delta = previewCalc.deltas[idx];
            const playerBonuses = bonuses.filter((b) => b.playerIndex === idx);

            return (
              <div key={idx} className="player-slot">
                <button
                  type="button"
                  className={`player-tile ${isWin ? 'is-win' : ''} ${
                    isSoloLoser ? 'is-solo-lose' : ''
                  }`}
                  onClick={() => handleTogglePlayer(idx)}
                >
                  <span className="tile-accent-bar" />

                  <div className="tile-name">{players[idx]}</div>

                  <div
                    className={`tile-score ${
                      total > 0 ? 'pos' : total < 0 ? 'neg' : 'zero'
                    }`}
                  >
                    <AnimatedNumber value={total} />
                  </div>

                  <div
                    className={`tile-delta num ${
                      delta > 0 ? 'pos' : delta < 0 ? 'neg' : 'neutral'
                    }`}
                  >
                    {delta === 0 ? '0' : formatSigned(delta)}
                  </div>
                </button>

                {/* Dedicated, unambiguous per-player bonus pill */}
                <button
                  type="button"
                  className={`tile-bonus-trigger ${
                    playerBonuses.length > 0 ? 'has-bonus' : ''
                  }`}
                  onClick={() => setBonusSheetPlayer(idx)}
                >
                  {playerBonuses.length > 0 ? (
                    <>
                      <Sparkles size={10} />
                      {playerBonuses.length === 1
                        ? BONUS_DEFS[playerBonuses[0].type].shortLabel
                        : `${playerBonuses.length}奖`}
                    </>
                  ) : (
                    <>
                      <Plus size={10} />奖
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Fluid Spring Controls: Catch / Solo + Fan */}
      <section className={`surface-panel controls-panel ${isDraw ? 'is-dimmed' : ''}`}>
        {/* Catch or Solo Segmented Control */}
        <div className="control-block">
          <div className="panel-head">
            <span className="panel-title">
              {selected.length === 1
                ? '独打结果'
                : winners.length === 4
                  ? '独打输（1输4）'
                  : '抓几家'}
            </span>
            <span className="panel-caption">
              {isDraw
                ? '选择赢家后自动激活'
                : selected.length === 1
                  ? '底分与封顶自动切换'
                  : '决定本局底分'}
            </span>
          </div>

          {selected.length === 1 ? (
            <div className="segmented-track" style={{ ['--count' as string]: 2 }}>
              <div
                className={`segmented-thumb ${
                  soloOutcome === 'lose' ? 'is-teal' : 'is-crimson'
                }`}
                style={{
                  transform: `translateX(${soloOutcome === 'win' ? 0 : 100}%)`,
                }}
              />
              <button
                type="button"
                className={`segmented-opt ${soloOutcome === 'win' ? 'active' : ''}`}
                onClick={() => setSoloOutcome('win')}
              >
                <span className="seg-main">{players[selected[0]]} 独打赢</span>
                <span className="seg-sub num">底12 · 顶300</span>
              </button>
              <button
                type="button"
                className={`segmented-opt ${soloOutcome === 'lose' ? 'active' : ''}`}
                onClick={() => setSoloOutcome('lose')}
              >
                <span className="seg-main">{players[selected[0]]} 独打输</span>
                <span className="seg-sub num">底3 · 1输4 顶80</span>
              </button>
            </div>
          ) : winners.length === 4 && soloPlayerIndex !== null ? (
            <div className="solo-inline-pill">
              <span>{players[soloPlayerIndex]} 独打输（4赢1输）</span>
              <span className="num">底分 3 · 顶 80</span>
            </div>
          ) : (
            <div
              className="segmented-track"
              style={{ ['--count' as string]: catchOptions.length }}
            >
              {!isDraw && (
                <div
                  className="segmented-thumb is-crimson"
                  style={{
                    transform: `translateX(${catchActiveIndex * 100}%)`,
                  }}
                />
              )}
              {catchOptions.map((c) => {
                const active = !isDraw && catchCount === c;
                return (
                  <button
                    key={c}
                    type="button"
                    className={`segmented-opt ${active ? 'active' : ''}`}
                    onClick={() => setCatchCount(c)}
                  >
                    <span className="seg-main">抓{c}家</span>
                    <span className="seg-sub num">底分 {c * 3}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Dynamic Capped Fan Segmented Control */}
        <div className="control-block">
          <div className="panel-head">
            <span className="panel-title">翻几番</span>
            <span className="panel-caption">
              {winners.length === 1 ? '单家封顶 300' : '单家封顶 80'}
            </span>
          </div>

          <div
            className="segmented-track fan-track"
            style={{ ['--count' as string]: fanOptions.length }}
          >
            {!isDraw && (
              <div
                className="segmented-thumb is-crimson"
                style={{
                  transform: `translateX(${fanActiveIndex * 100}%)`,
                }}
              />
            )}
            {fanOptions.map((opt) => {
              const active = !isDraw && effectiveFan === opt.fan;
              return (
                <button
                  key={opt.fan}
                  type="button"
                  className={`segmented-opt fan-opt ${active ? 'active' : ''} ${
                    opt.isCapped ? 'is-cap' : ''
                  }`}
                  onClick={() => setFan(opt.fan)}
                >
                  <span className="seg-main num">{opt.label}</span>
                  <span className="seg-sub num">
                    {opt.unit}
                    {opt.isCapped ? '顶' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Subtle Single-Line Last Round Strip */}
      {lastRound && lastRoundSummary && !editingRound && (
        <div className="last-round-pill">
          <span className="last-round-dot" />
          <span className="last-round-text">{lastRoundSummary}</span>
          <div className="last-round-actions">
            <button
              type="button"
              className="ghost-mini-btn"
              onClick={() => onEditRound(lastRound)}
            >
              <Pencil size={11} />改
            </button>
            <button
              type="button"
              className="ghost-mini-btn danger"
              onClick={onUndoLast}
            >
              <Undo2 size={11} />撤
            </button>
          </div>
        </div>
      )}

      {/* 4. Primary Action Dock */}
      <div className="action-bar">
        {hasDraftInput || editingRound ? (
          <button
            type="button"
            className="secondary-action-btn"
            onClick={editingRound ? handleCancelEdit : resetPad}
          >
            <RotateCcw size={15} />
            {editingRound ? '取消' : '重置'}
          </button>
        ) : (
          <button
            type="button"
            className="secondary-action-btn"
            disabled={!lastRound}
            onClick={onUndoLast}
          >
            <Undo2 size={15} />
            撤销
          </button>
        )}

        <button
          type="button"
          className={`primary-submit-btn ${isDraw ? 'is-draw-submit' : ''}`}
          onClick={handleConfirm}
        >
          <Check size={18} strokeWidth={2.7} />
          {editingRound
            ? `保存第 ${editingRound.roundNumber} 局`
            : isDraw
              ? `记下第 ${nextRoundNumber} 局 · 和局`
              : `记下第 ${nextRoundNumber} 局`}
        </button>
      </div>

      {/* Per-Player Bonus Bottom Sheet (Clean, focused, 1 tap to add) */}
      {bonusSheetPlayer !== null && (
        <div
          className="sheet-backdrop animate-fade"
          onClick={() => setBonusSheetPlayer(null)}
        >
          <div
            className="sheet-panel bonus-sheet animate-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grabber" />
            <div className="sheet-header">
              <div>
                <div className="sheet-title">
                  给「{players[bonusSheetPlayer]}」记牌型奖励
                </div>
                <div className="sheet-sub">
                  点一下即加上，其余 4 家均摊 · 不受封顶限制
                </div>
              </div>
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setBonusSheetPlayer(null)}
                aria-label="关闭"
              >
                <X size={16} />
              </button>
            </div>

            {/* Existing bonuses for this player */}
            {bonuses.some((b) => b.playerIndex === bonusSheetPlayer) && (
              <div className="sheet-existing-bonuses">
                {bonuses
                  .filter((b) => b.playerIndex === bonusSheetPlayer)
                  .map((b) => {
                    const def = BONUS_DEFS[b.type];
                    return (
                      <span key={b.id} className="meta-chip bonus">
                        已有：{def.label} +{def.totalWin}
                        <button
                          type="button"
                          onClick={() => handleRemoveBonus(b.id)}
                          aria-label="删除"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    );
                  })}
              </div>
            )}

            {/* Quick player switcher inside sheet in case user wants to add for another player */}
            <div className="sheet-player-tabs">
              {ALL_PLAYERS.map((idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`sheet-player-tab ${
                    bonusSheetPlayer === idx ? 'active' : ''
                  }`}
                  onClick={() => setBonusSheetPlayer(idx)}
                >
                  {players[idx]}
                </button>
              ))}
            </div>

            <div className="bonus-cards-grid">
              {BONUS_ORDER.map((type) => {
                const def = BONUS_DEFS[type];
                const isRed2 = type === 'three_red2';
                return (
                  <button
                    key={type}
                    type="button"
                    className={`bonus-tile ${isRed2 ? 'is-red2' : ''}`}
                    onClick={() => handleAddBonusForPlayer(bonusSheetPlayer, type)}
                  >
                    <span className="bonus-tile-title">{def.label}</span>
                    <span className="bonus-tile-gain num">+{def.totalWin}</span>
                    <span className="bonus-tile-each num">{def.perOther}/人</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
