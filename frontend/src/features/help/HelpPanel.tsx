import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { fetchChannels } from "../../api/channels";
import { pingApiHealth } from "../../api/workspace";
import type { AuthSession } from "../../types/auth";

interface HelpPanelProps {
  session: AuthSession;
  isConnected: boolean;
  totalGuests: number;
  onGoToChannels: () => void;
}

export function HelpPanel({
  session,
  isConnected,
  totalGuests,
  onGoToChannels,
}: HelpPanelProps) {
  const [copiedId, setCopiedId] = useState(false);
  const [healthStatus, setHealthStatus] = useState<
    "idle" | "checking" | "ok" | "error"
  >("idle");

  const channelsQuery = useQuery({
    queryKey: ["channels"],
    queryFn: ({ signal }) => fetchChannels(signal),
  });

  const connectedChannels = (channelsQuery.data ?? []).filter(
    (c) => c.status === "CONNECTED",
  );

  async function handleCopyWorkspaceId() {
    try {
      await navigator.clipboard.writeText(session.workspace.id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleHealthCheck() {
    setHealthStatus("checking");
    try {
      const res = await pingApiHealth();
      setHealthStatus(res.ok ? "ok" : "error");
    } catch {
      setHealthStatus("error");
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#f6f8fb] px-4 py-6 sm:px-8 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Help & Documentation
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Setup checklist, Meta messaging rules, role permissions, and live
            system diagnostics.
          </p>
        </div>

        {/* Live Setup & System Status */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <Activity className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Workspace Status & Quick Diagnostics
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live health checks for your current workspace session.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleHealthCheck}
              disabled={healthStatus === "checking"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Activity className="h-3.5 w-3.5 text-blue-500" />
              {healthStatus === "checking"
                ? "Pinging API…"
                : healthStatus === "ok"
                  ? "API Healthy (200 OK)"
                  : healthStatus === "error"
                    ? "API Unreachable"
                    : "Test API Health"}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Workspace Authenticated
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {session.workspace.name} ({session.role})
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <MessageSquare
                  className={`h-4 w-4 ${
                    connectedChannels.length > 0
                      ? "text-emerald-500"
                      : "text-amber-500"
                  }`}
                />
                {connectedChannels.length} Channel
                {connectedChannels.length === 1 ? "" : "s"} Connected
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {connectedChannels.length > 0 ? (
                  `${totalGuests} guest conversation${totalGuests === 1 ? "" : "s"} synced.`
                ) : (
                  <button
                    type="button"
                    onClick={onGoToChannels}
                    className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Connect Instagram or Facebook →
                  </button>
                )}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Wifi
                  className={`h-4 w-4 ${
                    isConnected ? "text-emerald-500" : "text-amber-500"
                  }`}
                />
                Realtime WebSocket:{" "}
                {isConnected ? "Connected" : "Reconnecting"}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Workspace-isolated live DM push stream.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-950/60">
            <span className="text-slate-500 dark:text-slate-400">
              Workspace ID:{" "}
              <code className="font-mono text-slate-800 dark:text-slate-200">
                {session.workspace.id}
              </code>
            </span>
            <button
              type="button"
              onClick={handleCopyWorkspaceId}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {copiedId ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy ID
                </>
              )}
            </button>
          </div>
        </section>

        {/* Meta 24-Hour Rule & Channel Guide */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Clock className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              How Meta Messaging & Channels Work
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 p-4 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                24-Hour Reply Window
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Meta allows businesses to reply to an Instagram or Facebook
                Messenger user for <strong>24 hours</strong> after their most
                recent inbound message. Once the window closes, the composer
                automatically locks until the guest sends a new message.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 p-4 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Merging Duplicate Guests
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                If the same customer messages you on both Instagram and
                Facebook, open their <strong>Guest Profile</strong> drawer in
                the Inbox and merge the two profiles into one unified timeline
                while keeping both reply channels active.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 p-4 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Instagram Business Login
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Requires an Instagram <strong>Professional</strong> (Business or
                Creator) account. Access tokens are encrypted with AES-256-GCM
                at rest and last ~60 days; if Meta revokes or expires a token,
                the channel shows <strong>Token Expired</strong> so an admin can
                reconnect in one click.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 p-4 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Facebook Page Picker
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                When connecting Facebook, HyperConnect lets you choose the exact
                Pages to attach to your workspace. Long-lived Page tokens do not
                expire automatically unless permissions are revoked in Facebook
                Business settings.
              </p>
            </div>
          </div>
        </section>

        {/* RBAC Permissions Matrix */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400">
              <ShieldCheck className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Role-Based Access Control (RBAC)
            </h2>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-4">Capability</th>
                  <th className="px-3 py-2 text-center">OWNER</th>
                  <th className="px-3 py-2 text-center">ADMIN</th>
                  <th className="px-3 py-2 text-center">AGENT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                {[
                  ["View inbox, reply to DMs, edit & merge guests", true, true, true],
                  ["Connect or disconnect Instagram / Facebook channels", true, true, false],
                  ["Rename workspace & manage ADMIN / AGENT teammates", true, true, false],
                  ["Assign or remove OWNER role", true, false, false],
                ].map(([label, owner, admin, agent]) => (
                  <tr key={String(label)}>
                    <td className="py-2.5 pr-4 font-medium">{label}</td>
                    {[owner, admin, agent].map((allowed, idx) => (
                      <td key={idx} className="px-3 py-2.5 text-center">
                        {allowed ? (
                          <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            Yes
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Quick FAQ */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
              <BookOpen className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Troubleshooting Tips
            </h2>
          </div>

          <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li className="flex gap-2">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span>
                <strong>Inbound DMs aren&apos;t appearing?</strong> Confirm the
                channel shows <strong>Connected</strong> under the Channels tab
                and that your Instagram account has{" "}
                <em>Allow Access to Messages</em> enabled in Instagram Settings
                → Messages and story replies → Message controls.
              </span>
            </li>
            <li className="flex gap-2">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span>
                <strong>Status pill says &ldquo;Reconnecting&rdquo;?</strong>{" "}
                HyperConnect automatically retries the WebSocket connection and
                falls back to background polling until realtime reconnects.
              </span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
