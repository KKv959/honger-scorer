import React from 'react';
import { GameSession } from '../types';

const LINE_COLORS = ['#DC2626', '#2563EB', '#059669', '#D97706', '#7C3AED'];

interface Props {
  session: GameSession;
}

export const ScoreTrendChart: React.FC<Props> = ({ session }) => {
  if (session.rounds.length === 0) {
    return null;
  }

  // Build cumulative series: index 0 = start (0), index r = after round r
  const series: number[][] = [0, 1, 2, 3, 4].map(() => [0]);
  const running = [0, 0, 0, 0, 0];

  for (const round of session.rounds) {
    for (let i = 0; i < 5; i++) {
      running[i] += round.calc.deltas[i];
      series[i].push(running[i]);
    }
  }

  const allVals = series.flat();
  const maxAbs = Math.max(20, ...allVals.map((v) => Math.abs(v)));
  const minVal = -maxAbs;
  const maxVal = maxAbs;

  const width = 340;
  const height = 150;
  const padL = 34;
  const padR = 12;
  const padT = 14;
  const padB = 18;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const steps = session.rounds.length;

  const xOf = (step: number) => padL + (step / Math.max(1, steps)) * plotW;
  const yOf = (val: number) =>
    padT + ((maxVal - val) / (maxVal - minVal || 1)) * plotH;
  const zeroY = yOf(0);

  return (
    <div className="card">
      <div className="section-label">
        <span>得分走势</span>
        <span className="hint">共 {session.rounds.length} 局</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        {/* Grid lines */}
        <line
          x1={padL}
          y1={padT}
          x2={width - padR}
          y2={padT}
          stroke="#E7E5E4"
          strokeDasharray="3 3"
        />
        <line
          x1={padL}
          y1={zeroY}
          x2={width - padR}
          y2={zeroY}
          stroke="#A8A29E"
          strokeWidth="1"
        />
        <line
          x1={padL}
          y1={height - padB}
          x2={width - padR}
          y2={height - padB}
          stroke="#E7E5E4"
          strokeDasharray="3 3"
        />

        {/* Y labels */}
        <text x={padL - 5} y={padT + 4} textAnchor="end" fontSize="9" fill="#A8A29E">
          +{maxAbs}
        </text>
        <text x={padL - 5} y={zeroY + 3} textAnchor="end" fontSize="9" fill="#78716C">
          0
        </text>
        <text
          x={padL - 5}
          y={height - padB + 3}
          textAnchor="end"
          fontSize="9"
          fill="#A8A29E"
        >
          -{maxAbs}
        </text>

        {/* Player lines */}
        {series.map((pts, pIdx) => {
          const d = pts
            .map((v, step) => `${step === 0 ? 'M' : 'L'} ${xOf(step).toFixed(1)} ${yOf(v).toFixed(1)}`)
            .join(' ');
          const lastVal = pts[pts.length - 1];
          return (
            <g key={pIdx}>
              <path
                d={d}
                fill="none"
                stroke={LINE_COLORS[pIdx]}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={xOf(steps)}
                cy={yOf(lastVal)}
                r="3.2"
                fill={LINE_COLORS[pIdx]}
              />
            </g>
          );
        })}
      </svg>

      <div className="chart-legend">
        {session.players.map((name, i) => (
          <span key={i} className="legend-item">
            <span className="legend-dot" style={{ background: LINE_COLORS[i] }} />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
};
