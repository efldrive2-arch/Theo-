import React from 'react';
import { SquadPlayer } from '../types/football';

interface PlayerRadarChartProps {
  player: Pick<SquadPlayer, 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'rating'>;
  accentColor?: string;
  size?: number;
}

export const PlayerRadarChart: React.FC<PlayerRadarChartProps> = ({
  player,
  accentColor = '#10b981',
  size = 210,
}) => {
  const axes = [
    { label: 'VEL', full: 'Velocidade', val: player.pace ?? player.rating },
    { label: 'CHU', full: 'Chute', val: player.shooting ?? player.rating },
    { label: 'PAS', full: 'Passe', val: player.passing ?? player.rating },
    { label: 'DRI', full: 'Drible', val: player.dribbling ?? Math.max(52, player.rating - 2) },
    { label: 'DEF', full: 'Defesa', val: player.defending ?? Math.max(40, player.rating - 10) },
    { label: 'FÍS', full: 'Físico', val: player.physical ?? Math.max(54, player.rating - 3) },
  ];

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.34;
  const levels = [0.33, 0.66, 1.0];

  const getPoint = (idx: number, radius: number): [number, number] => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  };

  const polygonPoints = axes
    .map((a, idx) => {
      const ratio = Math.max(0.15, Math.min(1, a.val / 100));
      const [px, py] = getPoint(idx, maxR * ratio);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="mx-auto select-none"
      role="img"
      aria-label="Gráfico de radar dos atributos do jogador"
    >
      {/* Concentric grid polygons */}
      {levels.map((lvl, lIdx) => {
        const pts = axes
          .map((_, idx) => {
            const [px, py] = getPoint(idx, maxR * lvl);
            return `${px.toFixed(1)},${py.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={lIdx}
            points={pts}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth={1}
          />
        );
      })}

      {/* Axis spokes */}
      {axes.map((_, idx) => {
        const [px, py] = getPoint(idx, maxR);
        return (
          <line
            key={idx}
            x1={cx}
            y1={cy}
            x2={px}
            y2={py}
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={1}
          />
        );
      })}

      {/* Player stats polygon */}
      <polygon
        points={polygonPoints}
        fill={accentColor}
        fillOpacity={0.3}
        stroke={accentColor}
        strokeWidth={2}
      />

      {/* Vertices & labels */}
      {axes.map((a, idx) => {
        const ratio = Math.max(0.15, Math.min(1, a.val / 100));
        const [vx, vy] = getPoint(idx, maxR * ratio);
        const [lx, ly] = getPoint(idx, maxR + 20);
        return (
          <g key={a.label}>
            <circle cx={vx} cy={vy} r={3.2} fill={accentColor} stroke="#ffffff" strokeWidth={1} />
            <text
              x={lx}
              y={ly - 4}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#94a3b8"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="sans-serif"
            >
              {a.label}
            </text>
            <text
              x={lx}
              y={ly + 7}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#f8fafc"
              fontSize="10.5"
              fontWeight="800"
              fontFamily="monospace"
            >
              {a.val}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
