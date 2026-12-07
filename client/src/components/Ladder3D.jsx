// The loan ladder as a glowing isometric staircase (Feature 01, Member-2).
// Steps the member has reached are solid, the current one glows, the next one is dashed.
import { useId } from 'react';

const COS = Math.cos(Math.PI / 6);
const iso = (x, y, z) => [(x - y) * COS, (x + y) * 0.5 - z];
const pts = (list) => list.map(([x, y, z]) => iso(x, y, z).map((n) => n.toFixed(1)).join(',')).join(' ');
const short = (n) => (n >= 1000 ? (n / 1000).toFixed(n % 1000 ? 1 : 0).replace('.0', '') + 'k' : String(n));

export default function Ladder3D({ levels, current, className = '' }) {
  const id = useId().replace(/:/g, '');
  const W = 64; // step width (along x)
  const D = 78; // step depth (along y)
  const height = (i) => 30 + i * 30;
  const blocks = levels.map((l, i) => {
    const x0 = i * W;
    const x1 = x0 + W;
    const h = height(i);
    const state = l.level < current ? 'done' : l.level === current ? 'current' : l.level === current + 1 ? 'next' : 'later';
    return {
      ...l, i, state,
      top: pts([[x0, 0, h], [x1, 0, h], [x1, D, h], [x0, D, h]]),
      front: pts([[x0, D, 0], [x1, D, 0], [x1, D, h], [x0, D, h]]),
      side: pts([[x1, 0, 0], [x1, D, 0], [x1, D, h], [x1, 0, h]]),
      label: iso(x0 + W / 2, D / 2, h),
      frontLabel: iso(x0 + W / 2, D, h / 2)
    };
  });
  // Bounding box of everything that is drawn
  const all = levels.flatMap((_, i) => [iso(i * W, 0, height(i)), iso((i + 1) * W, D, 0), iso(i * W, D, 0), iso((i + 1) * W, 0, height(i))]);
  const minX = Math.min(...all.map((p) => p[0])) - 16;
  const maxX = Math.max(...all.map((p) => p[0])) + 16;
  const minY = Math.min(...all.map((p) => p[1])) - 58;
  const maxY = Math.max(...all.map((p) => p[1])) + 14;
  const cur = blocks.find((b) => b.state === 'current');

  return (
    <svg viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} className={className} role="img" aria-label={'Loan ladder: level ' + current + ' of ' + levels.length}>
      <defs>
        <linearGradient id={'top' + id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb08f" /><stop offset="1" stopColor="#ff6aa2" /></linearGradient>
        <linearGradient id={'front' + id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff3d81" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient>
        <linearGradient id={'side' + id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c0267a" /><stop offset="1" stopColor="#4c1d95" /></linearGradient>
        <linearGradient id={'ctop' + id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1f7" /><stop offset="1" stopColor="#ffc2da" /></linearGradient>
        <filter id={'glow' + id} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <radialGradient id={'floor' + id}><stop offset="0" stopColor="#8b5cf6" stopOpacity="0.45" /><stop offset="1" stopColor="#8b5cf6" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx={(minX + maxX) / 2} cy={maxY - 26} rx={(maxX - minX) / 2} ry="36" fill={'url(#floor' + id + ')'} />
      {blocks.map((b) => {
        const delay = { animationDelay: b.i * 0.12 + 's' };
        if (b.state === 'next' || b.state === 'later') {
          const faint = b.state === 'later';
          return (
            <g key={b.level} className="animate-grow" style={delay} opacity={faint ? 0.35 : 1}>
              <polygon points={b.front} fill="rgb(139 92 246 / 0.08)" stroke="#a78bfa" strokeWidth="1.6" strokeDasharray="5 5" />
              <polygon points={b.side} fill="rgb(139 92 246 / 0.05)" stroke="#a78bfa" strokeWidth="1.6" strokeDasharray="5 5" />
              <polygon points={b.top} fill="rgb(255 61 129 / 0.08)" stroke="#ff7aa8" strokeWidth="1.6" strokeDasharray="5 5" />
              <text x={b.label[0]} y={b.label[1] + 5} textAnchor="middle" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="800" fontSize="15" fill="#a78bfa">{short(b.limit)}</text>
            </g>
          );
        }
        const isCur = b.state === 'current';
        return (
          <g key={b.level} className="animate-grow" style={delay} filter={isCur ? 'url(#glow' + id + ')' : undefined}>
            <polygon points={b.front} fill={'url(#front' + id + ')'} opacity={isCur ? 1 : 0.82} />
            <polygon points={b.side} fill={'url(#side' + id + ')'} opacity={isCur ? 1 : 0.82} />
            <polygon points={b.top} fill={isCur ? 'url(#ctop' + id + ')' : 'url(#top' + id + ')'} />
            <text x={b.label[0]} y={b.label[1] + 5} textAnchor="middle" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="800" fontSize={isCur ? 17 : 14} fill={isCur ? '#c2185b' : '#fff'}>{short(b.limit)}</text>
            <text x={b.frontLabel[0] - 6} y={b.frontLabel[1] + 4} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="10" fill="rgb(255 255 255 / 0.8)">L{b.level}</text>
          </g>
        );
      })}
      {cur && (
        <g className="animate-float" style={{ transformBox: 'fill-box' }}>
          <line x1={cur.label[0]} y1={cur.label[1] - 12} x2={cur.label[0]} y2={cur.label[1] - 32} stroke="#ff3d81" strokeWidth="2" />
          <circle cx={cur.label[0]} cy={cur.label[1] - 42} r="13" fill="#ff3d81" stroke="#fff" strokeWidth="3" />
          <text x={cur.label[0]} y={cur.label[1] - 37.5} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="12" fill="#fff">{cur.level}</text>
        </g>
      )}
    </svg>
  );
}
