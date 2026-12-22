import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Share,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  ALL_PLAYERS,
  BONUS_DEFS,
  formatSigned,
  getModeLabel,
  getSessionTotals,
} from '../scoring';
import { GameSession } from '../types';
import { ScoreTrendChart } from './ScoreTrendChart';

interface Props {
  history: GameSession[];
  currentSession: GameSession;
  onDeleteHistory: (sessionId: string) => void;
  onCopySummary: (session: GameSession) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
}

export const HistoryView: React.FC<Props> = ({
  history,
  currentSession,
  onDeleteHistory,
  onCopySummary,
  onExportBackup,
  onImportBackup,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [includeCurrent, setIncludeCurrent] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isStandalone =
    typeof window !== 'undefined' &&
    ((window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches);

  // Aggregate all-time scores by player name
  const allTimeStats = useMemo(() => {
    const sessions =
      includeCurrent && currentSession.rounds.length > 0
        ? [currentSession, ...history]
        : history;

    const map = new Map<
      string,
      { name: string; total: number; sessions: number; rounds: number }
    >();
    let totalRounds = 0;

    for (const s of sessions) {
      const totals = getSessionTotals(s);
      totalRounds += s.rounds.length;
      for (let i = 0; i < 5; i++) {
        const name = s.players[i];
        const prev = map.get(name) ?? { name, total: 0, sessions: 0, rounds: 0 };
        prev.total += totals[i];
        prev.sessions += 1;
        prev.rounds += s.rounds.length;
        map.set(name, prev);
      }
    }

    const ranking = Array.from(map.values()).sort((a, b) => b.total - a.total);
    return {
      sessionCount: sessions.length,
      totalRounds,
      ranking,
    };
  }, [history, currentSession, includeCurrent]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  };

  return (
    <>
      {!isStandalone && (
        <div className="pwa-tip">
          <div style={{ fontWeight: 700, color: '#1C1917', marginBottom: 2 }}>
            添加到 iPhone 桌面像原生 App 一样使用
          </div>
          在 Safari 底部点「
          <Share size={12} style={{ verticalAlign: '-2px' }} /> 分享」→「添加到主屏幕」，即可全屏离线使用、自动保存战绩。
        </div>
      )}

      {/* All-Time Cumulative Leaderboard */}
      <div className="card">
        <div className="section-label">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Trophy size={14} color="#B45309" />
            累计总战绩榜
          </span>
          <button
            type="button"
            className="text-btn"
            style={{ color: '#C81E1E', padding: 0 }}
            onClick={() => setIncludeCurrent((v) => !v)}
          >
            {includeCurrent ? '已含当前场 · 点击仅看归档' : '仅看归档 · 点击含当前场'}
          </button>
        </div>

        {allTimeStats.ranking.length === 0 ? (
          <div className="empty-box">
            打完一场后点「结束并归档本场」，这里会自动累计历史总战绩
          </div>
        ) : (
          <>
            <div
              style={{
                fontSize: 12,
                color: '#78716C',
                marginBottom: 8,
              }}
            >
              统计 {allTimeStats.sessionCount} 场 · 共 {allTimeStats.totalRounds} 局
            </div>
            <div className="rank-list">
              {allTimeStats.ranking.map((p, i) => (
                <div key={p.name} className="rank-row">
                  <div className="rank-left">
                    <span className={`rank-medal ${i < 3 ? `r${i + 1}` : ''}`}>
                      {i + 1}
                    </span>
                    <div>
                      <div className="rank-name">{p.name}</div>
                      <div style={{ fontSize: 11, color: '#A8A29E' }}>
                        参与 {p.sessions} 场 / {p.rounds} 局
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rank-score num ${
                      p.total > 0 ? 'pos' : p.total < 0 ? 'neg' : 'zero'
                    }`}
                  >
                    {formatSigned(p.total)}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Archived Sessions */}
      <div className="card">
        <div className="section-label">
          <span>历史场次回顾</span>
          <span className="hint">{history.length} 场已归档</span>
        </div>

        {history.length === 0 ? (
          <div className="empty-box">暂无已归档的历史场次</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {history.map((s) => {
              const totals = getSessionTotals(s);
              const isOpen = expandedId === s.id;
              const bestIdx = ALL_PLAYERS.reduce(
                (best, i) => (totals[i] > totals[best] ? i : best),
                0
              );

              return (
                <div key={s.id} className="round-item">
                  <div
                    className="round-item-top"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setExpandedId(isOpen ? null : s.id)}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 800 }}>{s.title}</div>
                      <div style={{ fontSize: 11, color: '#78716C', marginTop: 2 }}>
                        {formatDate(s.createdAt)} · 共 {s.rounds.length} 局 · 头名{' '}
                        <strong style={{ color: '#C81E1E' }}>
                          {s.players[bestIdx]} ({formatSigned(totals[bestIdx])})
                        </strong>
                      </div>
                    </div>
                    {isOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                  </div>

                  <div className="round-deltas-grid">
                    {ALL_PLAYERS.map((idx) => {
                      const val = totals[idx];
                      return (
                        <div key={idx} className="round-delta-cell">
                          <div className="n">{s.players[idx]}</div>
                          <div
                            className={`v num ${
                              val > 0 ? 'pos' : val < 0 ? 'neg' : 'zero'
                            }`}
                          >
                            {formatSigned(val)}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {isOpen && (
                    <div
                      style={{
                        marginTop: 6,
                        paddingTop: 10,
                        borderTop: '1px dashed rgba(24,24,27,0.12)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div className="btn-row">
                        <button
                          type="button"
                          className="full-btn"
                          onClick={() => onCopySummary(s)}
                        >
                          <Copy size={14} />
                          复制战绩
                        </button>
                        <button
                          type="button"
                          className="full-btn"
                          style={{ color: '#C81E1E' }}
                          onClick={() => onDeleteHistory(s.id)}
                        >
                          <Trash2 size={14} />
                          删除该场
                        </button>
                      </div>

                      <ScoreTrendChart session={s} />

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        {s.rounds.map((r) => (
                          <div
                            key={r.id}
                            style={{
                              padding: '7px 8px',
                              borderRadius: 10,
                              background: '#FAF9F6',
                              fontSize: 12,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: 5,
                                marginBottom: 5,
                              }}
                            >
                              <span className="tag">#{r.roundNumber}</span>
                              <span className="tag">
                                {getModeLabel(
                                  r.calc.mode,
                                  r.calc.effectiveCatchCount
                                )}
                              </span>
                              {r.calc.mode !== 'draw' && (
                                <span className="tag">
                                  {r.input.fan >= 5 ? '5番+' : `${r.input.fan}番`}
                                </span>
                              )}
                              {r.input.bonuses.map((b) => (
                                <span key={b.id} className="tag gold">
                                  {s.players[b.playerIndex]}{' '}
                                  {BONUS_DEFS[b.type].shortLabel}
                                </span>
                              ))}
                            </div>
                            <div className="round-deltas-grid">
                              {ALL_PLAYERS.map((idx) => (
                                <div key={idx} className="round-delta-cell">
                                  <div className="n">{s.players[idx]}</div>
                                  <div
                                    className={`v num ${
                                      r.calc.deltas[idx] > 0
                                        ? 'pos'
                                        : r.calc.deltas[idx] < 0
                                          ? 'neg'
                                          : 'zero'
                                    }`}
                                  >
                                    {formatSigned(r.calc.deltas[idx])}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Backup & Restore */}
      <div className="card">
        <div className="section-label">
          <span>数据备份与恢复</span>
          <span className="hint">防 Safari 清理缓存</span>
        </div>
        <div className="btn-row">
          <button type="button" className="full-btn" onClick={onExportBackup}>
            <Download size={14} />
            导出备份 JSON
          </button>
          <button
            type="button"
            className="full-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} />
            导入备份
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>
      </div>
    </>
  );
};
