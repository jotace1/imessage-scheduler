import { createContext, useContext, type ReactNode } from "react";
import { useLiveMessages, type LiveState } from "../hooks/useLiveMessages";

const LiveContext = createContext<LiveState | null>(null);

export function LiveProvider({ children }: { children: ReactNode }) {
  const live = useLiveMessages();
  return <LiveContext.Provider value={live}>{children}</LiveContext.Provider>;
}

export function useLive(): LiveState {
  const context = useContext(LiveContext);
  if (!context) throw new Error("useLive must be used within a LiveProvider");
  return context;
}
