import { motion } from "framer-motion";
import { useCountdown } from "../hooks/useCountdown";
import { formatCountdown } from "../lib/format";

interface CountdownRingProps {
  nextSendAt: string | null;
  intervalMs: number;
  size?: number;
}

export function CountdownRing({ nextSendAt, intervalMs, size = 132 }: CountdownRingProps) {
  const remaining = useCountdown(nextSendAt);
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = intervalMs > 0 ? Math.min(1, remaining / intervalMs) : 0;
  const offset = circumference * fraction;
  const idle = !nextSendAt;
  const imminent = !idle && remaining < 3000;

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-slate-200/80 dark:stroke-slate-700/60"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className="stroke-brand-600"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: idle ? circumference : offset }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      </svg>
      <motion.div
        className="absolute inset-0 grid place-items-center text-center"
        animate={imminent ? { scale: [1, 1.06, 1] } : { scale: 1 }}
        transition={{ duration: 1, repeat: imminent ? Infinity : 0 }}
      >
        {idle ? (
          <span className="text-sm font-medium text-soft">Idle</span>
        ) : (
          <div className="flex flex-col items-center">
            <span className="font-mono text-2xl font-semibold tabular-nums text-strong">
              {formatCountdown(remaining)}
            </span>
            <span className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-soft">
              next send
            </span>
          </div>
        )}
      </motion.div>
    </div>
  );
}
