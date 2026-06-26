import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Zap } from "lucide-react";
import { MESSAGE_STATUSES, type Message, type MessageStatus } from "@scheduler/shared";
import { StatCard } from "../components/StatCard";
import { StatusBadge } from "../components/StatusBadge";
import { useLive } from "../context/LiveContext";
import { api } from "../lib/api";
import { cn } from "../lib/cn";
import { formatClockTime, formatRelative } from "../lib/format";

type Filter = "ALL" | MessageStatus;

const FILTERS: Filter[] = ["ALL", ...MESSAGE_STATUSES];

const STAT_CARDS: { label: string; status: MessageStatus; accent: string }[] = [
  { label: "Queued", status: "QUEUED", accent: "text-slate-500" },
  { label: "Sent", status: "SENT", accent: "text-blue-500" },
  { label: "Delivered", status: "DELIVERED", accent: "text-sky-500" },
  { label: "Read", status: "RECEIVED", accent: "text-emerald-500" },
  { label: "Failed", status: "FAILED", accent: "text-rose-500" },
];

function lastEventAt(message: Message): string {
  return (
    [
      message.failedAt,
      message.readAt,
      message.deliveredAt,
      message.sentAt,
      message.acceptedAt,
      message.createdAt,
    ].find((value): value is string => value !== null) ?? message.createdAt
  );
}

export function DashboardPage() {
  const { messages, schedule } = useLive();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [search, setSearch] = useState("");

  const counts = useMemo(() => {
    const base: Record<string, number> = {};
    for (const message of messages) base[message.status] = (base[message.status] ?? 0) + 1;
    return base;
  }, [messages]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return messages
      .filter((message) => (filter === "ALL" ? true : message.status === filter))
      .filter((message) =>
        term
          ? message.recipientDisplay.toLowerCase().includes(term) ||
            message.body.toLowerCase().includes(term)
          : true,
      )
      .slice()
      .reverse();
  }, [messages, filter, search]);

  const activity = useMemo(
    () =>
      messages
        .slice()
        .sort((a, b) => lastEventAt(b).localeCompare(lastEventAt(a)))
        .slice(0, 8),
    [messages],
  );

  const sendNow = () => void api.sendNext().catch(() => undefined);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-strong">Dashboard</h1>
          <p className="text-sm text-soft">Full visibility into every scheduled and delivered message.</p>
        </div>
        <button
          type="button"
          onClick={sendNow}
          disabled={!schedule?.queuedCount}
          className={cn(
            "panel inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-strong transition hover:shadow-card",
            !schedule?.queuedCount && "cursor-not-allowed opacity-50",
          )}
        >
          <Zap className="h-4 w-4 text-brand-500" />
          Send next now
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total" value={messages.length} index={0} />
        {STAT_CARDS.map((card, index) => (
          <StatCard
            key={card.status}
            label={card.label}
            value={counts[card.status] ?? 0}
            accent={card.accent}
            index={index + 1}
          />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="panel rounded-3xl p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setFilter(option)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold transition",
                    filter === option
                      ? "bg-brand-600 text-white"
                      : "bg-[rgb(var(--surface-sunken))] text-soft hover:text-strong",
                  )}
                >
                  {option === "ALL" ? "All" : option.charAt(0) + option.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search…"
              className="field h-9 w-36 rounded-full px-3.5 text-sm"
            />
          </div>

          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[420px] border-collapse">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-soft">
                  <th className="px-2 py-2 font-medium">Recipient</th>
                  <th className="px-2 py-2 font-medium">Message</th>
                  <th className="px-2 py-2 font-medium">Status</th>
                  <th className="px-2 py-2 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {filtered.map((message) => (
                    <motion.tr
                      key={message.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="border-t border-[rgb(var(--border)/0.7)] align-middle"
                    >
                      <td className="whitespace-nowrap px-2 py-3 text-sm font-medium text-strong">
                        {message.recipientDisplay}
                      </td>
                      <td className="max-w-[220px] truncate px-2 py-3 text-sm text-soft">
                        {message.body}
                      </td>
                      <td className="px-2 py-3">
                        <StatusBadge status={message.status} />
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-sm text-soft">
                        {formatClockTime(lastEventAt(message))}
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
            {filtered.length === 0 && (
              <p className="px-2 py-10 text-center text-sm text-soft">No messages match this view.</p>
            )}
          </div>
        </section>

        <section className="panel rounded-3xl p-5 sm:p-6">
          <h2 className="mb-4 font-display text-base font-semibold text-strong">Live activity</h2>
          <ol className="space-y-3">
            <AnimatePresence initial={false}>
              {activity.map((message) => (
                <motion.li
                  key={message.id + message.status}
                  layout
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-3"
                >
                  <StatusBadge status={message.status} />
                  <span className="min-w-0 flex-1 truncate text-sm text-strong">
                    {message.recipientDisplay}
                  </span>
                  <span className="whitespace-nowrap text-xs text-soft">
                    {formatRelative(lastEventAt(message))}
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
            {activity.length === 0 && (
              <li className="py-8 text-center text-sm text-soft">No activity yet.</li>
            )}
          </ol>
        </section>
      </div>
    </div>
  );
}
