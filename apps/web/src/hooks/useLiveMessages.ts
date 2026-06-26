import { useEffect, useMemo, useState } from "react";
import { serverEventSchema, type Message, type ScheduleState } from "@scheduler/shared";
import { api } from "../lib/api";

export interface LiveState {
  messages: Message[];
  schedule: ScheduleState | null;
  connected: boolean;
}

export function useLiveMessages(): LiveState {
  const [byId, setById] = useState<Record<string, Message>>({});
  const [schedule, setSchedule] = useState<ScheduleState | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const source = new EventSource(api.streamUrl());

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = (event) => {
      const parsed = serverEventSchema.safeParse(JSON.parse(event.data));
      if (!parsed.success) return;
      const payload = parsed.data;

      switch (payload.type) {
        case "snapshot":
          setById(Object.fromEntries(payload.messages.map((message) => [message.id, message])));
          setSchedule(payload.schedule);
          break;
        case "message.upsert":
          setById((prev) => ({ ...prev, [payload.message.id]: payload.message }));
          break;
        case "message.deleted":
          setById((prev) => {
            const next = { ...prev };
            delete next[payload.id];
            return next;
          });
          break;
        case "schedule":
          setSchedule(payload.schedule);
          break;
      }
    };

    return () => source.close();
  }, []);

  const messages = useMemo(
    () => Object.values(byId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [byId],
  );

  return { messages, schedule, connected };
}
