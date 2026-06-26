import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlaskConical, Info, X } from "lucide-react";
import type { SystemInfo } from "@scheduler/shared";
import { api } from "../lib/api";
import { cn } from "../lib/cn";

type Variant = "live-no-tracking" | "dry-run";

function variantFor(info: SystemInfo): Variant | null {
  if (info.gatewayMode === "live") return info.statusTracking ? null : "live-no-tracking";
  return "dry-run";
}

export function SystemBanner() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [dismissed, setDismissed] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("dismissed-banners") ?? "[]"),
  );

  useEffect(() => {
    api.getSystem().then(setInfo).catch(() => undefined);
  }, []);

  if (!info) return null;
  const variant = variantFor(info);
  if (!variant || dismissed.includes(variant)) return null;

  const dismiss = () => {
    const next = [...dismissed, variant];
    setDismissed(next);
    localStorage.setItem("dismissed-banners", JSON.stringify(next));
  };

  const liveWarning = variant === "live-no-tracking";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        className={cn(
          "mx-auto mt-4 flex max-w-5xl items-start gap-3 rounded-2xl border px-4 py-3 text-sm",
          liveWarning
            ? "border-amber-300/60 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
            : "border-brand-200/60 bg-brand-50 text-brand-800 dark:border-brand-500/25 dark:bg-brand-500/10 dark:text-brand-200",
        )}
      >
        <span className="mt-0.5 shrink-0">
          {liveWarning ? <Info className="h-4 w-4" /> : <FlaskConical className="h-4 w-4" />}
        </span>
        <div className="flex-1">
          {liveWarning ? (
            <p>
              <span className="font-semibold">Live mode: sending real iMessages.</span> Delivery
              receipts (Delivered & Read) need Full Disk Access for your terminal, so status stops at{" "}
              <span className="font-semibold">Sent</span> until it's granted (System Settings ▸
              Privacy &amp; Security ▸ Full Disk Access).
            </p>
          ) : (
            <p>
              <span className="font-semibold">Simulation mode.</span> Messages are not actually sent;
              the gateway simulates the full delivery lifecycle. Set{" "}
              <code className="rounded bg-black/5 px-1 py-0.5 font-mono text-xs dark:bg-white/10">
                GATEWAY_MODE=live
              </code>{" "}
              to send for real.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded-full p-1 opacity-70 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </motion.div>
    </AnimatePresence>
  );
}
