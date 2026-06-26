import { motion } from "framer-motion";
import { Clock, Phone, X } from "lucide-react";
import type { Message } from "@scheduler/shared";
import { cn } from "../lib/cn";
import { formatClockTime, formatScheduleTime } from "../lib/format";
import { StatusBadge } from "./StatusBadge";
import { StatusStepper } from "./StatusStepper";

interface MessageCardProps {
  message: Message;
  eta?: string | null;
  onCancel?: (id: string) => void;
}

function reachedIndex(message: Message): number {
  if (message.readAt) return 4;
  if (message.deliveredAt) return 3;
  if (message.sentAt) return 2;
  if (message.acceptedAt) return 1;
  return 0;
}

function Footer({ message, eta }: { message: Message; eta?: string | null }) {
  if (message.status === "FAILED") {
    return (
      <p className="text-sm font-medium text-rose-500">
        {message.failureReason ?? "Delivery failed"}
      </p>
    );
  }
  if (message.status === "QUEUED") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-soft">
        <Clock className="h-4 w-4" />
        Sends ~ {formatScheduleTime(eta ?? message.scheduledFor)}
      </span>
    );
  }
  if (message.status === "ACCEPTED") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-soft">
        <Clock className="h-4 w-4" />
        Sending…
      </span>
    );
  }
  const label = message.readAt ? "Read" : message.deliveredAt ? "Delivered" : "Sent";
  const stamp = message.readAt ?? message.deliveredAt ?? message.sentAt ?? message.acceptedAt;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-soft">
      <Clock className="h-4 w-4" />
      {label} {formatClockTime(stamp)}
    </span>
  );
}

export function MessageCard({ message, eta, onCancel }: MessageCardProps) {
  const isQueued = message.status === "QUEUED";
  const failed = message.status === "FAILED";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.18 } }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      className="panel group relative rounded-2xl p-5"
    >
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
          <Phone className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <p className="truncate font-display text-base font-semibold text-strong">
              {message.recipientDisplay}
            </p>
            <StatusBadge status={message.status} />
          </div>
        </div>
        {isQueued && onCancel && (
          <button
            type="button"
            onClick={() => onCancel(message.id)}
            aria-label="Cancel message"
            className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full text-soft opacity-0 transition hover:bg-rose-50 hover:text-rose-500 group-hover:opacity-100 dark:hover:bg-rose-500/15"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div
        className={cn(
          "mt-3 rounded-2xl px-4 py-3 text-[15px] leading-relaxed",
          failed
            ? "bg-rose-50/60 text-strong dark:bg-rose-500/10"
            : "bg-[rgb(var(--surface-sunken))] text-strong",
        )}
      >
        {message.body}
      </div>

      <div className="mt-4">
        <StatusStepper reachedIndex={reachedIndex(message)} failed={failed} />
      </div>

      <div className="mt-3">
        <Footer message={message} eta={eta} />
      </div>
    </motion.article>
  );
}
