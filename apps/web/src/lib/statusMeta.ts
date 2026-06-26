import {
  AlertTriangle,
  Check,
  CheckCheck,
  Clock,
  Eye,
  Send,
  type LucideIcon,
} from "lucide-react";
import type { MessageStatus } from "@scheduler/shared";

export interface StatusMeta {
  label: string;
  badge: string;
  dot: string;
  icon: LucideIcon;
}

export const STATUS_META: Record<MessageStatus, StatusMeta> = {
  QUEUED: {
    label: "Queued",
    badge: "bg-slate-100 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300",
    dot: "bg-slate-400",
    icon: Clock,
  },
  ACCEPTED: {
    label: "Accepted",
    badge: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
    dot: "bg-indigo-500",
    icon: Send,
  },
  SENT: {
    label: "Sent",
    badge: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
    dot: "bg-blue-500",
    icon: Check,
  },
  DELIVERED: {
    label: "Delivered",
    badge: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
    dot: "bg-sky-500",
    icon: CheckCheck,
  },
  RECEIVED: {
    label: "Read",
    badge: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
    dot: "bg-emerald-500",
    icon: Eye,
  },
  FAILED: {
    label: "Failed",
    badge: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
    dot: "bg-rose-500",
    icon: AlertTriangle,
  },
};
