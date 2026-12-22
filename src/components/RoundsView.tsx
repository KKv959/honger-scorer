import React from 'react';
import { Archive, Copy, Pencil, Trash2 } from 'lucide-react';
import {
  ALL_PLAYERS,
  BONUS_DEFS,
  formatSigned,
  getModeLabel,
  getSessionTotals,
} from '../scoring';
import { GameSession, RoundRecord } from '../types';
import { ScoreTrendChart } from './ScoreTrendChart';

interface Props {
  session: GameSession;
  onEditRound: (round: RoundRecord) => void;
  onDeleteRound: (roundId: string) => void;
  onCopySummary: (session: GameSession) => void;
  onArchiveSession: () => void;
}

export const RoundsView: React.FC<Props> = ({
  session,
  onEditRound,
  onDeleteRound,
  onCopySummary,
  onArchiveSession,
}) => {
  const totals = getSessionTotals(session);
  const checksum = totals.reduce((a, b) => a + b, 0);
  const ranked = ALL_PLAYERS.map((idx) => ({
    idx,
    name: session.players[idx],
    score: totals[idx],
  })).sort((a, b) => b.score - a.score);

  const reversedRounds = [...session.rounds].reverse();

  return (
    <>
      {/* Live Leaderboard */}
      <div className="card">
        <div className="section-label">
          <span>本场实时排名</span>
          <span className="hint">
            共 {session.rounds.length} 局 ·{' '}
            {checksum === 0 ? '账目平衡 ✓' : `误差 ${checksum}`}
          </span>
        </div>

        <div className="rank-list">
          {ranked.map((p, i) => (
            <div key={p.idx} className="rank-row">
              <div className="rank-left">
                <span className={`rank-medal ${i < 3 ? `r${i + 1}` : ''}`}>
                  {i + 1}
                </span>
                <span className="rank-name">{p.name}</span>
              </div>
              <span
                className={`rank-score num ${
                  p.score > 0 ? 'pos' : p.score < 0 ? 'neg' : 'zero'
                }`}
              >
                {formatSigned(p.score)}
              </span>
            </div>
          ))}
        </div>

        <div className="btn-row" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="full-btn"
            onClick={() => onCopySummary(session)}
          >
            <Copy size={14} />
            复制战绩
          </button>
          <button
            type="button"
            className="full-btn primary"
            disabled={session.rounds.length === 0}
            style={{ opacity: session.rounds.length === 0 ? 0.45 : 1 }}
            onClick={onArchiveSession}
          >
            <Archive size={14} />
            结束并归档本场
          </button>
        </div>
      </div>

      {/* Trend Chart */}
      <ScoreTrendChart session={session} />

      {/* Round-by-round Log */}
      <div className="card" style={{ paddingBottom: 10 }}>
        <div className="section-label">
          <span>逐局明细</span>
          <span className="hint">点修改可更正任意一局</span>
        </div>

        {reversedRounds.length === 0 ? (
          <div className="empty-box">
            本场还没有记分，去「记分」页点选赢家即可开始
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {reversedRounds.map((round) => {
              const { calc, input } = round;
              return (
                <div key={round.id} className="round-item">
                  <div className="round-item-top">
                    <div className="round-meta">
                      <span className="tag">第 {round.roundNumber} 局</span>
                      <span
                        className={`tag ${
                          calc.mode === 'solo_win'
                            ? 'crimson'
                            : calc.mode === 'solo_lose'
                              ? 'teal'
                              : ''
                        }`}
                      >
                        {getModeLabel(calc.mode, calc.effectiveCatchCount)}
                      </span>
                      {calc.mode !== 'draw' && (
                        <span className="tag">
                          {input.fan >= 5 ? '5番+' : `${input.fan}番`}
                          {calc.isCapped ? ` · ${calc.cap}顶` : ''}
                        </span>
                      )}
                      {input.bonuses.map((b) => (
                        <span key={b.id} className="tag gold">
                          {session.players[b.playerIndex]}{' '}
                          {BONUS_DEFS[b.type].shortLabel}
                        </span>
                      ))}
                    </div>

                    <div className="row-actions">
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => onEditRound(round)}
                        aria-label="修改"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="text-btn danger"
                        onClick={() => onDeleteRound(round.id)}
                        aria-label="删除"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="round-deltas-grid">
                    {ALL_PLAYERS.map((idx) => {
                      const d = calc.deltas[idx];
                      return (
                        <div key={idx} className="round-delta-cell">
                          <div className="n">{session.players[idx]}</div>
                          <div
                            className={`v num ${
                              d > 0 ? 'pos' : d < 0 ? 'neg' : 'zero'
                            }`}
                          >
                            {formatSigned(d)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};
