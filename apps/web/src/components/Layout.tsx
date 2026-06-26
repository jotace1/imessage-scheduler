import { NavLink, Outlet } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { useLive } from "../context/LiveContext";
import { cn } from "../lib/cn";
import { SystemBanner } from "./SystemBanner";
import { ThemeToggle } from "./ThemeToggle";

const NAV_LINKS = [
  { to: "/", label: "Scheduler", end: true },
  { to: "/dashboard", label: "Dashboard", end: false },
];

function ConnectionDot({ connected }: { connected: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-soft">
      <span className="relative flex h-2 w-2">
        {connected && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        )}
        <span
          className={cn(
            "relative inline-flex h-2 w-2 rounded-full",
            connected ? "bg-emerald-500" : "bg-amber-400",
          )}
        />
      </span>
      {connected ? "Live" : "Reconnecting"}
    </span>
  );
}

export function Layout() {
  const { connected } = useLive();

  return (
    <div className="app-backdrop grain min-h-full">
      <header className="sticky top-0 z-20 border-b border-[rgb(var(--border)/0.7)] bg-[rgb(var(--surface)/0.72)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white">
              <MessageSquare className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-semibold text-strong">iMessage Scheduler</span>
          </div>

          <nav className="flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    "rounded-full px-4 py-2 text-sm font-medium transition",
                    isActive
                      ? "bg-[rgb(var(--surface-raised))] text-strong shadow-card"
                      : "text-soft hover:text-strong",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <ConnectionDot connected={connected} />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="px-5">
        <SystemBanner />
      </div>

      <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
        <Outlet />
      </main>
    </div>
  );
}
