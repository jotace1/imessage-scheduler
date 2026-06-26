import { AnimatePresence, motion } from "framer-motion";
import { Inbox } from "lucide-react";
import {
  computeEtaForPosition,
  formatDuration,
  isPendingStatus,
  type Message,
} from "@scheduler/shared";
import { CountdownRing } from "../components/CountdownRing";
import { MessageCard } from "../components/MessageCard";
import { ScheduleForm } from "../components/ScheduleForm";
import { useLive } from "../context/LiveContext";
import { api } from "../lib/api";

function etaFor(
  message: Message,
  queuedOrder: string[],
  nextSendAt: string | null,
  intervalMs: number,
): string | null {
  if (message.status !== "QUEUED" || !nextSendAt) return message.scheduledFor;
  const position = queuedOrder.indexOf(message.id);
  if (position < 0) return message.scheduledFor;
  return computeEtaForPosition(new Date(nextSendAt), intervalMs, position).toISOString();
}

export function SchedulerPage() {
  const { messages, schedule } = useLive();

  const scheduled = messages.filter((message) => isPendingStatus(message.status));
  const queuedOrder = messages.filter((m) => m.status === "QUEUED").map((m) => m.id);
  const intervalMs = schedule?.intervalMs ?? 0;
  const nextSendAt = schedule?.nextSendAt ?? null;

  const handleCancel = (id: string) => {
    void api.cancelMessage(id).catch(() => undefined);
  };

  return (
    <div className="space-y-8">
      <ScheduleForm />

      <section className="panel flex items-center gap-5 rounded-3xl p-5 sm:p-6">
        <CountdownRing nextSendAt={nextSendAt} intervalMs={intervalMs} size={120} />
        <div className="space-y-1">
          <p className="font-display text-lg font-semibold text-strong">FIFO delivery queue</p>
          <p className="text-sm text-soft">
            Sending one message every{" "}
            <span className="font-medium text-strong">
              {intervalMs ? formatDuration(intervalMs) : "-"}
            </span>
            .
          </p>
          <p className="text-sm text-soft">
            <span className="font-medium text-strong">{schedule?.queuedCount ?? 0}</span> waiting in
            line.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 px-1">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
          <h2 className="font-display text-lg font-semibold text-strong">Scheduled Messages</h2>
          <span className="text-sm text-soft">({scheduled.length})</span>
        </div>

        {scheduled.length === 0 ? (
          <div className="panel flex flex-col items-center justify-center gap-3 rounded-3xl px-6 py-16 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[rgb(var(--surface-sunken))] text-soft">
              <Inbox className="h-6 w-6" />
            </div>
            <p className="font-display text-base font-semibold text-strong">Queue is empty</p>
            <p className="max-w-xs text-sm text-soft">
              Scheduled messages wait here until they're sent. Once sent, they move to the
              Dashboard for delivery tracking.
            </p>
          </div>
        ) : (
          <motion.div layout className="space-y-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {scheduled.map((message) => (
                <MessageCard
                  key={message.id}
                  message={message}
                  eta={etaFor(message, queuedOrder, nextSendAt, intervalMs)}
                  onCancel={handleCancel}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </section>
    </div>
  );
}
