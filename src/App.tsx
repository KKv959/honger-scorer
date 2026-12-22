import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Calculator,
  History,
  ListOrdered,
  Users,
} from 'lucide-react';
import {
  calculateRound,
  formatSessionShareText,
  getSessionTotals,
} from './scoring';
import {
  createNewSession,
  exportStateJson,
  loadAppState,
  makeDefaultSessionTitle,
  mergeKnownPlayers,
  parseImportedState,
  saveAppState,
} from './storage';
import { AppState, GameSession, RoundInput, RoundRecord } from './types';
import { ScoringPad } from './components/ScoringPad';
import { RoundsView } from './components/RoundsView';
import { HistoryView } from './components/HistoryView';
import { PlayerEditorModal } from './components/PlayerEditorModal';

type Tab = 'score' | 'rounds' | 'history';

export const App: React.FC = () => {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [tab, setTab] = useState<Tab>('score');
  const [editingRound, setEditingRound] = useState<RoundRecord | null>(null);
  const [modalMode, setModalMode] = useState<'edit_players' | 'new_session' | null>(
    null
  );
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const currentTotals = useMemo(
    () => getSessionTotals(state.currentSession),
    [state.currentSession]
  );

  const handleSubmitRound = (input: RoundInput) => {
    const calc = calculateRound(input);

    if (editingRound) {
      setState((prev) => ({
        ...prev,
        currentSession: {
          ...prev.currentSession,
          rounds: prev.currentSession.rounds.map((r) =>
            r.id === editingRound.id ? { ...r, input, calc } : r
          ),
        },
      }));
      showToast(`已更新第 ${editingRound.roundNumber} 局`);
      setEditingRound(null);
      return;
    }

    const nextNum = state.currentSession.rounds.length + 1;
    const newRecord: RoundRecord = {
      id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roundNumber: nextNum,
      timestamp: Date.now(),
      input,
      calc,
    };

    setState((prev) => ({
      ...prev,
      currentSession: {
        ...prev.currentSession,
        rounds: [...prev.currentSession.rounds, newRecord],
      },
    }));
    showToast(`已记下第 ${nextNum} 局`);
  };

  const handleUndoLast = () => {
    const rounds = state.currentSession.rounds;
    if (rounds.length === 0) return;
    const last = rounds[rounds.length - 1];
    setState((prev) => ({
      ...prev,
      currentSession: {
        ...prev.currentSession,
        rounds: prev.currentSession.rounds.slice(0, -1),
      },
    }));
    showToast(`已撤销第 ${last.roundNumber} 局`);
  };

  const handleDeleteRound = (roundId: string) => {
    if (!window.confirm('确定删除这一局的记录吗？')) return;
    setState((prev) => {
      const remaining = prev.currentSession.rounds
        .filter((r) => r.id !== roundId)
        .map((r, idx) => ({ ...r, roundNumber: idx + 1 }));
      return {
        ...prev,
        currentSession: {
          ...prev.currentSession,
          rounds: remaining,
        },
      };
    });
    if (editingRound?.id === roundId) setEditingRound(null);
    showToast('已删除该局');
  };

  const handleStartEditRound = (round: RoundRecord) => {
    setEditingRound(round);
    setTab('score');
  };

  const handleArchiveSession = () => {
    if (state.currentSession.rounds.length === 0) {
      showToast('本场还没有记分');
      return;
    }
    if (
      !window.confirm(
        `确定结束「${state.currentSession.title}」（共 ${state.currentSession.rounds.length} 局）并归档到历史记录吗？`
      )
    ) {
      return;
    }

    const archived: GameSession = {
      ...state.currentSession,
      endedAt: Date.now(),
    };
    const fresh = createNewSession(state.currentSession.players);

    setState((prev) => ({
      ...prev,
      currentSession: fresh,
      history: [archived, ...prev.history],
      lastPlayers: [...prev.currentSession.players],
    }));
    setEditingRound(null);
    setTab('history');
    showToast('已归档！随时可回顾或开新局');
  };

  const handleDeleteHistory = (sessionId: string) => {
    if (!window.confirm('确定删除这场历史记录吗？删除后无法恢复。')) return;
    setState((prev) => ({
      ...prev,
      history: prev.history.filter((s) => s.id !== sessionId),
    }));
    showToast('已删除历史场次');
  };

  const handleCopySummary = async (session: GameSession) => {
    const text = formatSessionShareText(session);
    try {
      await navigator.clipboard.writeText(text);
      showToast('战绩已复制，可直接粘贴到微信群');
    } catch {
      window.prompt('复制下方战绩文字：', text);
    }
  };

  const handleExportBackup = () => {
    const json = exportStateJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `honger-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出备份文件');
  };

  const handleImportBackup = (raw: string) => {
    const parsed = parseImportedState(raw);
    if (!parsed) {
      showToast('备份文件格式无效');
      return;
    }
    if (!window.confirm('导入将覆盖当前本地记录，确定继续吗？')) return;
    setState(parsed);
    setEditingRound(null);
    showToast('备份已恢复');
  };

  const handleConfirmModal = (
    title: string,
    players: [string, string, string, string, string]
  ) => {
    const nextKnown = mergeKnownPlayers(state.knownPlayers, players);
    if (modalMode === 'edit_players') {
      setState((prev) => ({
        ...prev,
        currentSession: {
          ...prev.currentSession,
          title: title || prev.currentSession.title,
          players,
        },
        lastPlayers: [...players],
        knownPlayers: nextKnown,
      }));
      showToast('已更新玩家与场次名');
    } else if (modalMode === 'new_session') {
      const hasRounds = state.currentSession.rounds.length > 0;
      const archived = hasRounds
        ? [{ ...state.currentSession, endedAt: Date.now() }, ...state.history]
        : state.history;
      setState({
        currentSession: createNewSession(players, title),
        history: archived,
        lastPlayers: [...players],
        knownPlayers: nextKnown,
      });
      setEditingRound(null);
      setTab('score');
      showToast(hasRounds ? '上一场已归档，已开启新场' : '已开启新场');
    }
    setModalMode(null);
  };

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="top-header">
        <div className="brand-group">
          <div className="brand-badge" aria-hidden="true">
            2<span>♥</span>
          </div>
          <div className="header-titles">
            <div className="header-title">{state.currentSession.title}</div>
            <div className="header-sub num">
              第 {state.currentSession.rounds.length + 1} 局 · 已记{' '}
              {state.currentSession.rounds.length} 局
            </div>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="icon-pill-btn"
            onClick={() => setModalMode('edit_players')}
          >
            <Users size={13} />
            改名
          </button>
          <button
            type="button"
            className="icon-pill-btn crimson"
            onClick={() =>
              state.currentSession.rounds.length > 0
                ? handleArchiveSession()
                : setModalMode('new_session')
            }
          >
            <Archive size={13} />
            {state.currentSession.rounds.length > 0 ? '归档' : '新场'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        {tab === 'score' && (
          <ScoringPad
            players={state.currentSession.players}
            totals={currentTotals}
            nextRoundNumber={state.currentSession.rounds.length + 1}
            lastRound={
              state.currentSession.rounds.length > 0
                ? state.currentSession.rounds[state.currentSession.rounds.length - 1]
                : null
            }
            editingRound={editingRound}
            onSubmitRound={handleSubmitRound}
            onCancelEdit={() => setEditingRound(null)}
            onEditRound={handleStartEditRound}
            onUndoLast={handleUndoLast}
          />
        )}

        {tab === 'rounds' && (
          <RoundsView
            session={state.currentSession}
            onEditRound={handleStartEditRound}
            onDeleteRound={handleDeleteRound}
            onCopySummary={handleCopySummary}
            onArchiveSession={handleArchiveSession}
          />
        )}

        {tab === 'history' && (
          <HistoryView
            history={state.history}
            currentSession={state.currentSession}
            onDeleteHistory={handleDeleteHistory}
            onCopySummary={handleCopySummary}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      {/* Bottom Tab Bar */}
      <nav className="tab-bar" aria-label="主导航">
        <button
          type="button"
          className={`tab-item ${tab === 'score' ? 'active' : ''}`}
          onClick={() => setTab('score')}
        >
          <Calculator size={20} />
          <span>记分</span>
        </button>
        <button
          type="button"
          className={`tab-item ${tab === 'rounds' ? 'active' : ''}`}
          onClick={() => setTab('rounds')}
        >
          <ListOrdered size={20} />
          <span>
            流水
            {state.currentSession.rounds.length > 0
              ? ` (${state.currentSession.rounds.length})`
              : ''}
          </span>
        </button>
        <button
          type="button"
          className={`tab-item ${tab === 'history' ? 'active' : ''}`}
          onClick={() => setTab('history')}
        >
          <History size={20} />
          <span>
            历史{state.history.length > 0 ? ` (${state.history.length})` : ''}
          </span>
        </button>
      </nav>

      {/* Player & Session Modal */}
      {modalMode && (
        <PlayerEditorModal
          title={modalMode === 'edit_players' ? '修改本场信息' : '开启新一场'}
          initialTitle={
            modalMode === 'edit_players'
              ? state.currentSession.title
              : makeDefaultSessionTitle()
          }
          initialPlayers={
            modalMode === 'edit_players'
              ? state.currentSession.players
              : state.lastPlayers
          }
          knownPlayers={state.knownPlayers ?? []}
          confirmLabel={modalMode === 'edit_players' ? '保存修改' : '开始新场'}
          onClose={() => setModalMode(null)}
          onConfirm={handleConfirmModal}
        />
      )}

      {/* Toast Notification */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
