import React from 'react';

interface CountdownRingProps {
  remainingSeconds: number;
  totalSeconds: number;
  isPaused?: boolean;
  compact?: boolean;
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CountdownRing: React.FC<CountdownRingProps> = ({
  remainingSeconds,
  totalSeconds,
  isPaused = false,
  compact = false,
}) => {
  if (totalSeconds === 0) {
    return (
      <div className="inline-flex items-center gap-2 text-sm text-[#B6ABA0] font-mono-nums">
        <span>No Timer</span>
      </div>
    );
  }

  const progress = Math.max(0, Math.min(1, remainingSeconds / totalSeconds));
  const isWarning = remainingSeconds <= 10 && remainingSeconds > 0;
  const size = compact ? 64 : 112;
  const stroke = compact ? 5 : 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);

  const ringColor = isWarning
    ? '#EF4444'
    : remainingSeconds <= 30
    ? '#F07E38'
    : '#E26D27';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg className="-rotate-90 w-full h-full" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(244, 235, 221, 0.12)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.35s linear, stroke 0.25s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={`font-mono-nums font-bold tracking-tight ${
            compact ? 'text-sm' : 'text-2xl'
          } ${isWarning ? 'text-[#FF7A66]' : 'text-[#F4EBDD]'}`}
        >
          {formatTime(remainingSeconds)}
        </span>
        {isPaused && !compact && (
          <span className="text-[11px] font-medium text-[#E26D27] mt-0.5">
            Paused
          </span>
        )}
      </div>
    </div>
  );
};
