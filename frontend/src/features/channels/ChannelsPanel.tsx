import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import {
  connectSelectedFacebookPages,
  disconnectChannel,
  fetchChannels,
  fetchPendingFacebookPages,
  requestChannelConnectUrl,
  type PendingFacebookPage,
} from "../../api/channels";
import { ChannelIcon } from "../../components/common/ChannelBadge";
import type { AuthSession } from "../../types/auth";

export const CHANNELS_QUERY_KEY = ["channels", "list"] as const;

interface ChannelsPanelProps {
  session: AuthSession;
}

export function ChannelsPanel({ session }: ChannelsPanelProps) {
  const queryClient = useQueryClient();
  const canManage = session.role === "OWNER" || session.role === "ADMIN";

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [showFbPicker, setShowFbPicker] = useState(false);
  const [pendingPages, setPendingPages] = useState<PendingFacebookPage[]>([]);
  const [loadingPendingPages, setLoadingPendingPages] = useState(false);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);

  // Read OAuth redirect result from URL (?tab=channels&connected=instagram | pickFacebookPage=1 | oauthError=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const count = params.get("count");
    const oauthError = params.get("oauthError");
    const pickFacebookPage = params.get("pickFacebookPage");

    if (connected) {
      const label =
        connected === "instagram"
          ? "Instagram Business account connected!"
          : `Facebook Page${count && Number(count) > 1 ? `s (${count})` : ""} connected!`;
      setBanner({ type: "success", text: label });
      void queryClient.invalidateQueries({ queryKey: CHANNELS_QUERY_KEY });
    } else if (oauthError) {
      setBanner({ type: "error", text: oauthError });
    }

    if (pickFacebookPage === "1") {
      setShowFbPicker(true);
      setLoadingPendingPages(true);
      void fetchPendingFacebookPages()
        .then(({ pages }) => {
          setPendingPages(pages);
          // Pre-select nothing by default unless there is only 1 unconnected page
          const unconnected = pages.filter((p) => !p.alreadyConnected);
          setSelectedPageIds(
            unconnected.length === 1 ? [unconnected[0].id] : [],
          );
        })
        .catch((err) => {
          setShowFbPicker(false);
          setBanner({
            type: "error",
            text:
              err instanceof Error
                ? err.message
                : "Could not load your Facebook Pages.",
          });
        })
        .finally(() => {
          setLoadingPendingPages(false);
        });
    }

    if (connected || oauthError || pickFacebookPage) {
      const clean = new URLSearchParams(window.location.search);
      clean.delete("connected");
      clean.delete("count");
      clean.delete("oauthError");
      clean.delete("pickFacebookPage");
      const qs = clean.toString();
      window.history.replaceState(
        {},
        "",
        qs ? `${window.location.pathname}?${qs}` : window.location.pathname,
      );
    }
  }, [queryClient]);

  const channelsQuery = useQuery({
    queryKey: CHANNELS_QUERY_KEY,
    queryFn: ({ signal }) => fetchChannels(signal),
  });

  const connectMutation = useMutation({
    mutationFn: (channel: "instagram" | "facebook") =>
      requestChannelConnectUrl(channel),
    onSuccess: ({ authUrl }) => {
      window.location.assign(authUrl);
    },
    onError: (err) => {
      setBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not start Meta OAuth flow.",
      });
    },
  });

  const confirmFbPagesMutation = useMutation({
    mutationFn: (pageIds: string[]) => connectSelectedFacebookPages(pageIds),
    onSuccess: ({ connectedCount }) => {
      setShowFbPicker(false);
      setPendingPages([]);
      setSelectedPageIds([]);
      setBanner({
        type: "success",
        text:
          connectedCount === 1
            ? "Facebook Page connected!"
            : `Facebook Pages (${connectedCount}) connected!`,
      });
      void queryClient.invalidateQueries({ queryKey: CHANNELS_QUERY_KEY });
    },
    onError: (err) => {
      setBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to connect selected Facebook Page(s).",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: (id: string) => disconnectChannel(id),
    onSuccess: () => {
      setBanner({ type: "success", text: "Channel disconnected." });
      void queryClient.invalidateQueries({ queryKey: CHANNELS_QUERY_KEY });
    },
    onError: (err) => {
      setBanner({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to disconnect channel.",
      });
    },
  });

  function togglePageSelection(pageId: string) {
    setSelectedPageIds((prev) =>
      prev.includes(pageId)
        ? prev.filter((id) => id !== pageId)
        : [...prev, pageId],
    );
  }

  const accounts = channelsQuery.data ?? [];
  const connectedIgCount = accounts.filter(
    (a) => a.channel === "instagram" && a.status === "CONNECTED",
  ).length;
  const connectedFbCount = accounts.filter(
    (a) => a.channel === "facebook" && a.status === "CONNECTED",
  ).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#f6f8fb] p-5 sm:p-8 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Connected Channels
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Connect your workspace&apos;s Instagram Business account and
              Facebook Pages to receive and reply to DMs in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void channelsQuery.refetch()}
            disabled={channelsQuery.isFetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${channelsQuery.isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        {/* OAuth feedback banner */}
        {banner && (
          <div
            role="alert"
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
              banner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            }`}
          >
            {banner.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span className="flex-1">{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-semibold opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Facebook Page Picker (shown right after Facebook OAuth redirect) */}
        {showFbPicker && (
          <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-md dark:border-blue-500/30 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 ring-1 ring-blue-200/70 dark:bg-blue-500/10 dark:ring-blue-500/30">
                  <ChannelIcon channel="facebook" className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Select Facebook Page(s) to Connect
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Choose which Page(s) should be linked to{" "}
                    <span className="font-semibold">
                      {session.workspace.name}
                    </span>
                    .
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowFbPicker(false);
                  setPendingPages([]);
                  setSelectedPageIds([]);
                }}
                aria-label="Close page picker"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {loadingPendingPages ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Fetching your Facebook Pages...
              </div>
            ) : pendingPages.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No Facebook Pages were returned for this account.
              </div>
            ) : (
              <>
                <div className="mt-4 divide-y divide-slate-200/80 rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
                  {pendingPages.map((page) => {
                    const checked = selectedPageIds.includes(page.id);
                    return (
                      <label
                        key={page.id}
                        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePageSelection(page.id)}
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {page.name}
                              </span>
                              {page.alreadyConnected && (
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
                                  Already Connected
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Page ID: <code>{page.id}</code>
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowFbPicker(false);
                      setPendingPages([]);
                      setSelectedPageIds([]);
                    }}
                    className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      selectedPageIds.length === 0 ||
                      confirmFbPagesMutation.isPending
                    }
                    onClick={() =>
                      confirmFbPagesMutation.mutate(selectedPageIds)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0084FF] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0073e6] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {confirmFbPagesMutation.isPending
                      ? "Connecting..."
                      : `Connect Selected (${selectedPageIds.length})`}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* RBAC notice for AGENT role */}
        {!canManage && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            Only Workspace Owners and Admins can connect or disconnect channels.
          </div>
        )}

        {/* Separate Instagram & Facebook OAuth cards */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Instagram Business Login */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-50 ring-1 ring-pink-200/70 dark:bg-pink-500/10 dark:ring-pink-500/30">
                    <ChannelIcon channel="instagram" className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Instagram Business Login
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Direct IG Professional DMs — no Facebook Page required
                    </p>
                  </div>
                </div>
                {connectedIgCount > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected ({connectedIgCount})
                  </span>
                )}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Sign in directly with your Instagram Business or Creator account
                to sync incoming DMs and reply inside HyperConnect.
              </p>
            </div>
            <button
              type="button"
              disabled={!canManage || connectMutation.isPending}
              onClick={() => connectMutation.mutate("instagram")}
              className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                connectedIgCount > 0
                  ? "border border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100 dark:border-pink-500/30 dark:bg-pink-500/10 dark:text-pink-300 dark:hover:bg-pink-500/20"
                  : "bg-linear-to-r from-pink-600 via-rose-500 to-amber-500 text-white hover:opacity-95"
              }`}
            >
              {connectMutation.isPending &&
              connectMutation.variables === "instagram"
                ? "Redirecting to Instagram..."
                : connectedIgCount > 0
                  ? "Reconnect / Add Instagram Account"
                  : "Connect Instagram"}
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Facebook Page Login */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 ring-1 ring-blue-200/70 dark:bg-blue-500/10 dark:ring-blue-500/30">
                    <ChannelIcon channel="facebook" className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Facebook Page Login
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Facebook Messenger DMs for your business Pages
                    </p>
                  </div>
                </div>
                {connectedFbCount > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected ({connectedFbCount})
                  </span>
                )}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Sign in with Facebook, pick the exact business Page(s) for this
                workspace, and automatically subscribe them to Messenger
                webhooks.
              </p>
            </div>
            <button
              type="button"
              disabled={!canManage || connectMutation.isPending}
              onClick={() => connectMutation.mutate("facebook")}
              className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                connectedFbCount > 0
                  ? "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300 dark:hover:bg-blue-500/20"
                  : "bg-[#0084FF] text-white hover:bg-[#0073e6]"
              }`}
            >
              {connectMutation.isPending &&
              connectMutation.variables === "facebook"
                ? "Redirecting to Facebook..."
                : connectedFbCount > 0
                  ? "Add / Manage Facebook Pages"
                  : "Connect Facebook Page"}
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Connected accounts list */}
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Active Connections ({accounts.length})
            </h2>
          </div>
          {channelsQuery.isPending ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Loading channels...
            </div>
          ) : accounts.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No channels connected yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Use one of the buttons above to connect an Instagram Business
                account or Facebook Page to{" "}
                <span className="font-semibold">{session.workspace.name}</span>.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {accounts.map((acc) => (
                <li
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <ChannelIcon
                      channel={acc.channel}
                      className="h-6 w-6 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {acc.displayName ||
                            acc.username ||
                            acc.externalAccountId}
                        </span>
                        {acc.username && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            @{acc.username}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            acc.status === "CONNECTED"
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30"
                              : "bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
                          }`}
                        >
                          {acc.status}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Account ID:{" "}
                        <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] dark:bg-slate-800">
                          {acc.externalAccountId}
                        </code>
                        {acc.connectedBy && (
                          <span> · Connected by {acc.connectedBy.name}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      disabled={disconnectMutation.isPending}
                      onClick={() => disconnectMutation.mutate(acc.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Disconnect
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
