export type BonusType =
  | 'three_red2'
  | 'same_7'
  | 'same_8'
  | 'same_9'
  | 'same_10'
  | 'same_11'
  | 'same_12';

export interface BonusEntry {
  id: string;
  playerIndex: number; // 0..4
  type: BonusType;
  autoAdded?: boolean;
}

export type CatchCount = 0 | 1 | 2 | 3 | 4;

export interface RoundInput {
  winners: number[]; // length 1..4 (or 0 when isDraw=true)
  isDraw?: boolean;
  catchCount: CatchCount;
  fan: number; // >= 0
  bonuses: BonusEntry[];
  extraWinnerOffset?: number; // rotates which winner(s) get +1 when remainder != 0
}

export type RoundMode = 'normal_2v3' | 'normal_3v2' | 'solo_win' | 'solo_lose' | 'draw';

export interface RoundCalculation {
  mode: RoundMode;
  winners: number[];
  losers: number[];
  effectiveCatchCount: CatchCount;
  baseScore: number;
  cap: number;
  rawUnit: number;
  cappedUnit: number;
  isCapped: boolean;
  remainder: number;
  extraWinners: number[]; // player indices receiving +1 from remainder
  baseDeltas: [number, number, number, number, number];
  bonusDeltas: [number, number, number, number, number];
  deltas: [number, number, number, number, number];
}

export interface RoundRecord {
  id: string;
  roundNumber: number;
  timestamp: number;
  input: RoundInput;
  calc: RoundCalculation;
}

export interface GameSession {
  id: string;
  title: string;
  players: [string, string, string, string, string];
  createdAt: number;
  endedAt?: number;
  rounds: RoundRecord[];
}

export interface AppState {
  currentSession: GameSession;
  history: GameSession[];
  lastPlayers: [string, string, string, string, string];
  knownPlayers?: string[];
}
