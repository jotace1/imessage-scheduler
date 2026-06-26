import { useEffect, useState } from "react";

function remainingMs(targetIso: string | null): number {
  if (!targetIso) return 0;
  return Math.max(0, new Date(targetIso).getTime() - Date.now());
}

export function useCountdown(targetIso: string | null): number {
  const [remaining, setRemaining] = useState(() => remainingMs(targetIso));

  useEffect(() => {
    setRemaining(remainingMs(targetIso));
    if (!targetIso) return;
    const id = setInterval(() => setRemaining(remainingMs(targetIso)), 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  return remaining;
}
