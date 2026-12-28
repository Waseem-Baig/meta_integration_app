import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Check,
  KeyRound,
  LogOut,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import {
  addWorkspaceMember,
  changePasswordRequest,
  fetchWorkspaceDetails,
  removeWorkspaceMember,
  renameWorkspace,
  updateWorkspaceMemberRole,
} from "../../api/workspace";
import { AUTH_QUERY_KEY } from "../auth/useAuth";
import type { AuthSession, WorkspaceRole } from "../../types/auth";

interface SettingsPanelProps {
  session: AuthSession;
  onLogoutAllDevices: () => void;
  isLoggingOut: boolean;
}

const WORKSPACE_QUERY_KEY = ["workspace", "details"] as const;

export function SettingsPanel({
  session,
  onLogoutAllDevices,
  isLoggingOut,
}: SettingsPanelProps) {
  const queryClient = useQueryClient();
  const canManage = session.role === "OWNER" || session.role === "ADMIN";
  const isOwner = session.role === "OWNER";

  const workspaceQuery = useQuery({
    queryKey: WORKSPACE_QUERY_KEY,
    queryFn: ({ signal }) => fetchWorkspaceDetails(signal),
  });

  // Workspace rename state
  const [workspaceName, setWorkspaceName] = useState(session.workspace.name);
  const [renameSuccess, setRenameSuccess] = useState(false);

  useEffect(() => {
    if (workspaceQuery.data?.workspace.name) {
      setWorkspaceName(workspaceQuery.data.workspace.name);
    }
  }, [workspaceQuery.data?.workspace.name]);

  const renameMutation = useMutation({
    mutationFn: (name: string) => renameWorkspace(name),
    onSuccess: async () => {
      setRenameSuccess(true);
      window.setTimeout(() => setRenameSuccess(false), 2500);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY }),
      ]);
    },
  });

  // Add member state
  const [memberEmail, setMemberEmail] = useState("");
  const [memberName, setMemberName] = useState("");
  const [memberPassword, setMemberPassword] = useState("");
  const [memberRole, setMemberRole] = useState<WorkspaceRole>("AGENT");
  const [memberBanner, setMemberBanner] = useState<string | null>(null);

  const addMemberMutation = useMutation({
    mutationFn: addWorkspaceMember,
    onSuccess: async (created) => {
      setMemberEmail("");
      setMemberName("");
      setMemberPassword("");
      setMemberRole("AGENT");
      setMemberBanner(
        created.createdNewUser
          ? `Created account & added ${created.email} as ${created.role}.`
          : `Added existing user ${created.email} as ${created.role}.`,
      );
      window.setTimeout(() => setMemberBanner(null), 5000);
      await queryClient.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: WorkspaceRole }) =>
      updateWorkspaceMemberRole(memberId, role),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: string) => removeWorkspaceMember(memberId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: WORKSPACE_QUERY_KEY });
    },
  });

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordClientError, setPasswordClientError] = useState<string | null>(
    null,
  );
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const changePasswordMutation = useMutation({
    mutationFn: changePasswordRequest,
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordClientError(null);
      setPasswordSuccess(true);
      window.setTimeout(() => setPasswordSuccess(false), 3500);
    },
  });

  function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage || workspaceName.trim().length < 2) return;
    renameMutation.mutate(workspaceName.trim());
  }

  function handleAddMemberSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    setMemberBanner(null);
    addMemberMutation.mutate({
      email: memberEmail.trim(),
      role: memberRole,
      name: memberName.trim() || undefined,
      password: memberPassword || undefined,
    });
  }

  function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPasswordSuccess(false);
    if (newPassword.length < 8) {
      setPasswordClientError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordClientError("New password and confirmation do not match.");
      return;
    }
    setPasswordClientError(null);
    changePasswordMutation.mutate({ currentPassword, newPassword });
  }

  const members = workspaceQuery.data?.members ?? [];
  const stats = workspaceQuery.data?.stats;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#f6f8fb] px-4 py-6 sm:px-8 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Workspace & Account Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage your workspace profile, team members, RBAC permissions, and
            account security.
          </p>
        </div>

        {/* 1. Workspace Details Card */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Building2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Workspace Profile
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ID:{" "}
                <span className="font-mono">{session.workspace.id}</span>
              </p>
            </div>
          </div>

          {stats && (
            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-950/60">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Team Members
                </div>
                <div className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {stats.memberCount}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-950/60">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Connected Channels
                </div>
                <div className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {stats.connectedChannelCount}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-950/60">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Total Guests
                </div>
                <div className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {stats.guestCount}
                </div>
              </div>
            </div>
          )}

          <form
            onSubmit={handleRenameSubmit}
            className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Workspace Name
              </label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                disabled={!canManage}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-900"
              />
            </div>
            {canManage && (
              <button
                type="submit"
                disabled={
                  renameMutation.isPending ||
                  workspaceName.trim().length < 2 ||
                  workspaceName.trim() ===
                    (workspaceQuery.data?.workspace.name ??
                      session.workspace.name)
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {renameSuccess ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Saved
                  </>
                ) : renameMutation.isPending ? (
                  "Saving…"
                ) : (
                  "Save Name"
                )}
              </button>
            )}
          </form>

          {renameMutation.error instanceof Error && (
            <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {renameMutation.error.message}
            </p>
          )}
        </section>

        {/* 2. Team & RBAC Card */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <Users className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Team Members & Roles
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Control who can reply to guests, connect channels, or manage
                  workspace settings.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Shield className="h-3 w-3" />
              Your role: {session.role}
            </span>
          </div>

          {!canManage && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              You are signed in as an <strong>AGENT</strong>. Ask a workspace{" "}
              <strong>OWNER</strong> or <strong>ADMIN</strong> to add or modify
              team members.
            </div>
          )}

          {/* Member list */}
          <div className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
            {workspaceQuery.isPending ? (
              <div className="p-4 text-xs text-slate-500">
                Loading team members…
              </div>
            ) : (
              members.map((member) => {
                const canEditThisMember =
                  canManage &&
                  !member.isCurrentUser &&
                  (isOwner || member.role !== "OWNER");

                return (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {member.name}
                        </span>
                        {member.isCurrentUser && (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                            You
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {member.email}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {canEditThisMember ? (
                        <select
                          aria-label={`Role for ${member.name}`}
                          value={member.role}
                          disabled={updateRoleMutation.isPending}
                          onChange={(e) =>
                            updateRoleMutation.mutate({
                              memberId: member.id,
                              role: e.target.value as WorkspaceRole,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        >
                          {isOwner && <option value="OWNER">OWNER</option>}
                          <option value="ADMIN">ADMIN</option>
                          <option value="AGENT">AGENT</option>
                        </select>
                      ) : (
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {member.role}
                        </span>
                      )}

                      {canEditThisMember && (
                        <button
                          type="button"
                          onClick={() => removeMemberMutation.mutate(member.id)}
                          disabled={removeMemberMutation.isPending}
                          title="Remove member"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {(updateRoleMutation.error instanceof Error ||
            removeMemberMutation.error instanceof Error) && (
            <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {(updateRoleMutation.error as Error | null)?.message ||
                (removeMemberMutation.error as Error | null)?.message}
            </p>
          )}

          {/* Add Member form */}
          {canManage && (
            <form
              onSubmit={handleAddMemberSubmit}
              className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                <UserPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Add Teammate
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Enter an existing user&apos;s email to attach them immediately,
                or include a name and initial password to create a new teammate
                account.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <select
                  value={memberRole}
                  onChange={(e) =>
                    setMemberRole(e.target.value as WorkspaceRole)
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="AGENT">AGENT — Reply & manage guests</option>
                  <option value="ADMIN">
                    ADMIN — Channels, team & workspace
                  </option>
                  {isOwner && (
                    <option value="OWNER">OWNER — Full control</option>
                  )}
                </select>
                <input
                  type="text"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Full name (required for new account)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <input
                  type="password"
                  value={memberPassword}
                  onChange={(e) => setMemberPassword(e.target.value)}
                  placeholder="Initial password (8+ chars, new account)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              {addMemberMutation.error instanceof Error && (
                <p className="mt-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {addMemberMutation.error.message}
                </p>
              )}

              {memberBanner && (
                <p className="mt-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {memberBanner}
                </p>
              )}

              <div className="mt-3 flex justify-end">
                <button
                  type="submit"
                  disabled={addMemberMutation.isPending || !memberEmail.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {addMemberMutation.isPending ? "Adding…" : "Add to Workspace"}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* 3. Account Security Card */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <KeyRound className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Account & Security
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Signed in as <strong>{session.user.name}</strong> (
                {session.user.email})
              </p>
            </div>
          </div>

          <form
            onSubmit={handlePasswordSubmit}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (8+ chars)"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-3">
              <div>
                {(passwordClientError ||
                  changePasswordMutation.error instanceof Error) && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {passwordClientError ||
                      (changePasswordMutation.error as Error).message}
                  </p>
                )}
                {passwordSuccess && (
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Password updated. Other active sessions were signed out.
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={changePasswordMutation.isPending}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                {changePasswordMutation.isPending
                  ? "Updating…"
                  : "Update Password"}
              </button>
            </div>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Sign out from all devices
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Revokes every active session cookie immediately by rotating your
                token version.
              </p>
            </div>
            <button
              type="button"
              onClick={onLogoutAllDevices}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out All Devices
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
