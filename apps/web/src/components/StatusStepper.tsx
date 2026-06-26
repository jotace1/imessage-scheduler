import { motion } from "framer-motion";
import { LIFECYCLE_STATUSES } from "@scheduler/shared";
import { cn } from "../lib/cn";
import { STATUS_META } from "../lib/statusMeta";

interface StatusStepperProps {
  reachedIndex: number;
  failed: boolean;
  showLabels?: boolean;
}

export function StatusStepper({ reachedIndex, failed, showLabels = false }: StatusStepperProps) {
  const complete = reachedIndex >= LIFECYCLE_STATUSES.length - 1 && !failed;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        {LIFECYCLE_STATUSES.map((stage, index) => {
          const reached = index <= reachedIndex;
          const active = index === reachedIndex && !complete;
          return (
            <div
              key={stage}
              className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700/50"
            >
              <motion.div
                className={cn(
                  "absolute inset-0 origin-left rounded-full",
                  failed ? "bg-rose-500" : complete ? "bg-emerald-500" : "bg-brand-600",
                )}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: reached ? 1 : 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
              />
              {active && !failed && (
                <motion.div
                  className="absolute inset-0 rounded-full bg-white/40"
                  animate={{ opacity: [0, 0.6, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                />
              )}
            </div>
          );
        })}
      </div>
      {showLabels && (
        <div className="flex justify-between">
          {LIFECYCLE_STATUSES.map((stage) => (
            <span key={stage} className="text-[10px] font-medium uppercase tracking-wide text-soft">
              {STATUS_META[stage].label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
