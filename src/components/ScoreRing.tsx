"use client";

import { cn } from "@/lib/utils";

export function ScoreRing({
  score,
  size = 44,
  stroke = 4,
  className,
}: {
  score: number;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 85
      ? "stroke-emerald-600 dark:stroke-emerald-400"
      : clamped >= 65
        ? "stroke-indigo-600 dark:stroke-indigo-400"
        : clamped >= 45
          ? "stroke-amber-500 dark:stroke-amber-400"
          : "stroke-rose-600 dark:stroke-rose-400";

  return (
    <div
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          className="stroke-slate-200 dark:stroke-slate-700"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn("transition-all duration-500 ease-out", color)}
        />
      </svg>
      <span className="relative z-10 font-mono text-[10.5px] font-bold leading-none tracking-tight text-slate-900 dark:text-slate-100">
        {clamped}%
      </span>
    </div>
  );
}
