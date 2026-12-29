"use client";
import { useState, type KeyboardEvent } from "react";

export type Bar = { label: string; tick: string; value: number; detail: string };

const W = 340, H = 170, LEFT = 30, RIGHT = 4, TOP = 10, BOTTOM = 22;
const PLOT_W = W - LEFT - RIGHT, PLOT_H = H - TOP - BOTTOM;

/** Smallest clean gridline step (1, 2 or 5 times a power of ten) that covers `max` in at most 4 steps. */
function niceStep(max: number) {
  const raw = (max || 1) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 5, 10].find((m) => m * power >= raw * 0.999) ?? 10) * power;
}
const format = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** Column chart for a single series. Tap, hover or use the arrow keys to inspect a column. */
export function BarChart({ bars, summary, columnLabel, valueLabel }: {
  bars: Bar[]; summary: string; columnLabel: string; valueLabel: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const active = picked !== null && picked < bars.length ? picked : null;

  const step = niceStep(Math.max(...bars.map((b) => b.value)));
  const steps = Math.max(1, Math.ceil(Math.max(...bars.map((b) => b.value)) / step - 0.001));
  const y = (v: number) => TOP + PLOT_H * (1 - v / (step * steps));
  const slot = PLOT_W / bars.length;
  const barW = Math.max(1, Math.min(24, slot - 2));
  const center = (i: number) => LEFT + slot * (i + 0.5);
  const tickEvery = Math.ceil(bars.length / (bars.length <= 8 ? 8 : 5));

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") return setPicked(null);
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    setPicked(active === null ? (move > 0 ? 0 : bars.length - 1) : Math.min(bars.length - 1, Math.max(0, active + move)));
  }

  return (
    <div>
      <div
        className="relative rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        tabIndex={0} role="group" aria-label={`${summary} Use the arrow keys to read values.`}
        onKeyDown={onKeyDown} onBlur={() => setPicked(null)} onPointerLeave={() => setPicked(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" aria-hidden="true">
          {Array.from({ length: steps + 1 }, (_, i) => (
            <g key={i}>
              <line x1={LEFT} x2={W - RIGHT} y1={y(i * step)} y2={y(i * step)} className="stroke-white/10" />
              <text x={LEFT - 6} y={y(i * step) + 3} textAnchor="end" className="fill-white/60 text-[10px]">
                {format(i * step)}
              </text>
            </g>
          ))}
          {bars.map((b, i) => {
            const height = TOP + PLOT_H - y(b.value);
            const r = Math.min(4, barW / 2, height);
            const x = center(i) - barW / 2;
            return (
              <g key={i} onPointerEnter={() => setPicked(i)} onPointerDown={() => setPicked(i)}>
                <rect x={LEFT + slot * i} y={0} width={slot} height={H} fill="transparent" />
                {b.value > 0 && (
                  <path
                    d={`M${x} ${TOP + PLOT_H}v${r - height}q0 ${-r} ${r} ${-r}h${barW - 2 * r}q${r} 0 ${r} ${r}v${height - r}z`}
                    className={active === i ? "fill-amber-400" : "fill-amber-600"}
                  />
                )}
                {i % tickEvery === 0 && (
                  <text x={center(i)} y={H - 6} textAnchor="middle" className="fill-white/60 text-[10px]">{b.tick}</text>
                )}
              </g>
            );
          })}
        </svg>
        {active !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 w-32 rounded-lg border border-white/10 bg-[#25252f] px-3 py-2 text-xs shadow-lg"
            // Sits beside the column, toward the middle, so it never covers the value being read.
            style={center(active) > W / 2
              ? { right: `${(1 - (center(active) - barW / 2 - 4) / W) * 100}%` }
              : { left: `${((center(active) + barW / 2 + 4) / W) * 100}%` }}
          >
            <div className="text-sm font-bold">{format(bars[active].value)}</div>
            <div className="text-white/70">{bars[active].label}</div>
            <div className="text-white/70">{bars[active].detail}</div>
          </div>
        )}
        <span className="sr-only" aria-live="polite">
          {active !== null && `${bars[active].label}: ${format(bars[active].value)}, ${bars[active].detail}`}
        </span>
      </div>
      <details className="mt-2 text-xs text-white/60">
        <summary className="cursor-pointer py-1">View as table</summary>
        <div className="max-h-60 overflow-y-auto">
          <table className="w-full text-left tabular-nums">
            <thead>
              <tr><th className="py-1">{columnLabel}</th><th>{valueLabel}</th><th>Uploads</th></tr>
            </thead>
            <tbody>
              {bars.map((b, i) => (
                <tr key={i} className="border-t border-white/10">
                  <td className="py-1">{b.label}</td><td>{format(b.value)}</td><td>{b.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
