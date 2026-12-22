import { AppState, GameSession } from './types';

const STORAGE_KEY = 'honger_scorer_state_v1';

export const DEFAULT_PLAYERS: [string, string, string, string, string] = [
  '玩家A',
  '玩家B',
  '玩家C',
  '玩家D',
  '玩家E',
];

export function makeDefaultSessionTitle(date = new Date()): string {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const h = date.getHours();
  const period = h < 12 ? '上午场' : h < 18 ? '下午场' : '晚场';
  return `${m}月${d}日 ${period}`;
}

export function createNewSession(
  players: [string, string, string, string, string],
  title?: string
): GameSession {
  const now = Date.now();
  return {
    id: `s_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title: title?.trim() || makeDefaultSessionTitle(new Date(now)),
    players: [...players] as [string, string, string, string, string],
    createdAt: now,
    rounds: [],
  };
}

export function mergeKnownPlayers(
  existing: string[] | undefined,
  names: string[]
): string[] {
  const defaultSet = new Set<string>(DEFAULT_PLAYERS);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const n of [...names, ...(existing ?? [])]) {
    const trimmed = n.trim();
    if (!trimmed || defaultSet.has(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result.slice(0, 20);
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (
        parsed &&
        parsed.currentSession &&
        Array.isArray(parsed.currentSession.players) &&
        parsed.currentSession.players.length === 5 &&
        Array.isArray(parsed.history)
      ) {
        const allNames = [
          ...parsed.currentSession.players,
          ...(parsed.history.flatMap((s) => s.players) ?? []),
        ];
        return {
          ...parsed,
          knownPlayers: mergeKnownPlayers(parsed.knownPlayers, allNames),
        };
      }
    }
  } catch {
    // fallback to fresh state
  }
  return {
    currentSession: createNewSession(DEFAULT_PLAYERS),
    history: [],
    lastPlayers: [...DEFAULT_PLAYERS],
    knownPlayers: [],
  };
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function exportStateJson(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedState(raw: string): AppState | null {
  try {
    const parsed = JSON.parse(raw) as AppState;
    if (
      parsed &&
      parsed.currentSession &&
      Array.isArray(parsed.currentSession.players) &&
      parsed.currentSession.players.length === 5 &&
      Array.isArray(parsed.currentSession.rounds) &&
      Array.isArray(parsed.history)
    ) {
      return {
        currentSession: parsed.currentSession,
        history: parsed.history,
        lastPlayers:
          Array.isArray(parsed.lastPlayers) && parsed.lastPlayers.length === 5
            ? parsed.lastPlayers
            : parsed.currentSession.players,
      };
    }
    return null;
  } catch {
    return null;
  }
}
