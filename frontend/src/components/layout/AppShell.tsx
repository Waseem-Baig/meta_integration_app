import type { ReactNode } from "react";
import {
  HelpCircle,
  Inbox,
  LogOut,
  MessageSquare,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { useTheme } from "../../hooks/useTheme";
import type { AuthSession } from "../../types/auth";

export type AppTab = "inbox" | "channels" | "guests" | "help" | "settings";

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  totalGuests: number;
  isConnected: boolean;
  session: AuthSession;
  onLogout: () => void;
  isLoggingOut?: boolean;
  children: ReactNode;
}

interface RailItemProps {
  label: string;
  active?: boolean;
  badge?: number;
  onClick?: () => void;
  children: ReactNode;
}

function RailItem({
  label,
  active = false,
  badge,
  onClick,
  children,
}: RailItemProps) {
  return (
    <div className="group relative flex w-full justify-center">
      {active && (
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-0 h-5 w-0.75 -translate-y-1/2 rounded-r-full bg-blue-600 dark:bg-blue-400"
        />
      )}

      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-150 ${
          active
            ? "bg-blue-50 text-blue-600 shadow-[0_1px_2px_rgba(37,99,235,0.08)] ring-1 ring-blue-200/80 dark:bg-blue-500/15 dark:text-blue-400 dark:ring-blue-500/30"
            : "text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        }`}
      >
        {children}

        {badge !== undefined && badge > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4.25 min-w-4.25 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white ring-2 ring-[#f8fafc] dark:bg-blue-500 dark:ring-slate-950">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </button>

      {/* Instant floating tooltip */}
      <span
        role="tooltip"
        className="pointer-events-none absolute top-1/2 left-[calc(100%+6px)] z-50 -translate-y-1/2 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-white opacity-0 shadow-lg transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100 dark:bg-slate-800 dark:ring-1 dark:ring-slate-700"
      >
        {label}
      </span>
    </div>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "HC";
}

export function AppShell({
  activeTab,
  onSelectTab,
  totalGuests,
  isConnected,
  children,
  session,
  onLogout,
  isLoggingOut,
}: AppShellProps) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="fixed inset-0 flex overflow-hidden bg-[#eef2f7] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Cohesive icon rail — desktop / tablet only */}
      <aside
        aria-label="Primary navigation"
        className="z-20 hidden w-16 shrink-0 flex-col border-r border-slate-200/90 bg-[#f8fafc] md:flex dark:border-slate-800 dark:bg-slate-950"
      >
        {/* Brand slot — aligned pixel-for-pixel with the h-14 header */}
        <div className="flex h-14 shrink-0 items-center justify-center border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-emerald-500 via-teal-500 to-cyan-600 text-[11px] font-extrabold tracking-tight text-white shadow-[0_2px_10px_rgba(16,185,129,0.28)] ring-1 ring-black/5">
            HC
          </div>
        </div>

        {/* Primary nav items */}
        <nav className="flex flex-1 flex-col items-center gap-1.5 py-3">
          <RailItem
            label="Unified Inbox"
            active={activeTab === "inbox"}
            badge={totalGuests}
            onClick={() => onSelectTab("inbox")}
          >
            <Inbox className="h-4.75 w-4.75" strokeWidth={2.1} />
          </RailItem>
          <RailItem
            label="Channels"
            active={activeTab === "channels"}
            onClick={() => onSelectTab("channels")}
          >
            <MessageSquare className="h-4.75 w-4.75" strokeWidth={1.85} />
          </RailItem>

          <RailItem
            label="Guests"
            active={activeTab === "guests"}
            onClick={() => onSelectTab("guests")}
          >
            <Users className="h-4.75 w-4.75" strokeWidth={1.85} />
          </RailItem>
        </nav>

        {/* Bottom utility stack */}
        <div className="flex flex-col items-center gap-1.5 border-t border-slate-200/70 py-3 dark:border-slate-800">
          <RailItem
            label="Help & Docs"
            active={activeTab === "help"}
            onClick={() => onSelectTab("help")}
          >
            <HelpCircle className="h-4.75 w-4.75" strokeWidth={1.85} />
          </RailItem>

          <RailItem
            label="Settings"
            active={activeTab === "settings"}
            onClick={() => onSelectTab("settings")}
          >
            <Settings className="h-4.75 w-4.75" strokeWidth={1.85} />
          </RailItem>
        </div>
      </aside>

      {/* Workspace */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 sm:px-5 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-emerald-500 to-teal-600 text-white md:hidden">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="leading-none">
              <div className="text-[9px] font-bold tracking-[0.32em] text-slate-400 dark:text-slate-500">
                HYPER
              </div>
              <div className="mt-0.5 text-[15px] font-extrabold tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
                CONNECT
              </div>
            </div>
            <span className="ml-2 hidden rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500 lg:inline-flex dark:bg-slate-800 dark:text-slate-400">
              Unified Guest Inbox
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div
              role="status"
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
                isConnected
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30"
                  : "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${isConnected ? "live-dot bg-emerald-500" : "bg-amber-500"}`}
              />
              {isConnected ? "Live" : "Reconnecting"}
            </div>

            {/* Dark / Light mode toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                isDark ? "Switch to light mode" : "Switch to dark mode"
              }
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700/80 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
            >
              {isDark ? (
                <Sun className="h-4 w-4" strokeWidth={2} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={2} />
              )}
            </button>

            <div className="hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-800" />
            <div className="hidden items-center gap-2 md:flex">
              <span className="max-w-40 truncate text-[13px] font-medium text-slate-700 dark:text-slate-200">
                {session.workspace.name}
              </span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {session.role}
              </span>
            </div>
            <div
              title={`${session.user.name} (${session.user.email})`}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-blue-600 to-indigo-600 text-[11px] font-bold text-white shadow-sm"
            >
              {getInitials(session.user.name)}
            </div>
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-slate-50 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </header>

        <main className="relative flex min-h-0 flex-1 overflow-hidden">
          {children}
        </main>

        {/* Mobile bottom navigation bar (< md) */}
        <nav
          aria-label="Mobile navigation"
          className="grid shrink-0 grid-cols-5 border-t border-slate-200/90 bg-white/95 px-1 py-1.5 md:hidden dark:border-slate-800 dark:bg-slate-900/95"
        >
          {(
            [
              { id: "inbox", label: "Inbox", icon: Inbox },
              { id: "channels", label: "Channels", icon: MessageSquare },
              { id: "guests", label: "Guests", icon: Users },
              { id: "settings", label: "Settings", icon: Settings },
              { id: "help", label: "Help", icon: HelpCircle },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-semibold transition ${
                  active
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                <Icon className="h-4.5 w-4.5" strokeWidth={active ? 2.2 : 1.85} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
