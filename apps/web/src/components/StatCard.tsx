import { motion } from "framer-motion";
import { cn } from "../lib/cn";

interface StatCardProps {
  label: string;
  value: number;
  accent?: string;
  index?: number;
}

export function StatCard({ label, value, accent = "text-strong", index = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.3 }}
      className="panel rounded-2xl p-4"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-soft">{label}</p>
      <p className={cn("mt-1 font-mono text-3xl font-semibold tabular-nums", accent)}>{value}</p>
    </motion.div>
  );
}
