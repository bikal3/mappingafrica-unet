import { useState } from "react";

// One horizontal bar on a 0 to 1 scale, value at the tip.
export function Bar({ label, value, color }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-base leading-tight" title={`${label}: ${value.toFixed(3)}`}>
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <span className="h-4 rounded-r" style={{ width: `${value * 85}%`, background: `rgb(var(--${color}))` }} />
        <span className="num">{value.toFixed(2)}</span>
      </span>
    </div>
  );
}

const W = 520, H = 250, PAD = { l: 44, r: 12, t: 12, b: 34 };

export function LossChart({ epochs, series, ticks }) {
  const [at, setAt] = useState(epochs.length - 1);
  const [lo, hi] = [ticks[0], ticks.at(-1)];
  const x = (i) => PAD.l + (i / (epochs.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v) => H - PAD.b - ((v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((((e.clientX - box.left) / box.width) * W - PAD.l) / (W - PAD.l - PAD.r)) * (epochs.length - 1));
    setAt(Math.min(epochs.length - 1, Math.max(0, i)));
  };

  return (
    <figure>
      <ul className="flex flex-wrap gap-x-6 text-base">
        {series.map((s) => (
          <li key={s.name} className="flex items-center gap-2">
            <span className="h-0.5 w-6" style={{ background: `rgb(var(--${s.color}))` }} />{s.name}
          </li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label={`Loss by epoch. ${series.map((s) => `${s.name} from ${s.values[0].toFixed(2)} to ${s.values.at(-1).toFixed(2)}`).join("; ")}.`} onPointerMove={onMove} onPointerDown={onMove}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="rgb(var(--line))" />
            <text x={PAD.l - 8} y={y(t) + 5} textAnchor="end" fontSize="14" fill="rgb(var(--muted))" className="num">{t.toFixed(2)}</text>
          </g>
        ))}
        {epochs.map((e, i) => (
          <text key={e} x={x(i)} y={H - 12} textAnchor="middle" fontSize="14" fill="rgb(var(--muted))" className="num">{e}</text>
        ))}
        <line x1={x(at)} x2={x(at)} y1={PAD.t} y2={H - PAD.b} stroke="rgb(var(--ink))" />
        {series.map((s) => (
          <g key={s.name}>
            <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={`rgb(var(--${s.color}))`} strokeWidth="2" strokeLinejoin="round" />
            <circle cx={x(at)} cy={y(s.values[at])} r="5" fill={`rgb(var(--${s.color}))`} stroke="rgb(var(--paper))" strokeWidth="2" />
          </g>
        ))}
      </svg>
      <figcaption className="small num mt-1">
        Epoch {epochs[at]}: {series.map((s) => `${s.name.toLowerCase()} ${s.values[at].toFixed(3)}`).join(", ")}
      </figcaption>
    </figure>
  );
}
