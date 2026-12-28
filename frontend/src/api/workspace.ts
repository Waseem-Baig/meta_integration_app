import type { WorkspaceRole } from "../types/auth";
import { apiRequest } from "./client";

export interface WorkspaceMemberItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  createdAt: string;
  isCurrentUser: boolean;
}

export interface WorkspaceDetailsResponse {
  workspace: {
    id: string;
    name: string;
    createdAt: string;
  };
  stats: {
    memberCount: number;
    connectedChannelCount: number;
    guestCount: number;
  };
  members: WorkspaceMemberItem[];
}

export interface AddWorkspaceMemberInput {
  email: string;
  role: WorkspaceRole;
  name?: string;
  password?: string;
}

export function fetchWorkspaceDetails(
  signal?: AbortSignal,
): Promise<WorkspaceDetailsResponse> {
  return apiRequest<WorkspaceDetailsResponse>("/workspace", { signal });
}

export function renameWorkspace(
  name: string,
): Promise<{ id: string; name: string; createdAt: string }> {
  return apiRequest<{ id: string; name: string; createdAt: string }>(
    "/workspace",
    {
      method: "PATCH",
      body: { name },
    },
  );
}

export function addWorkspaceMember(
  input: AddWorkspaceMemberInput,
): Promise<WorkspaceMemberItem & { createdNewUser: boolean }> {
  return apiRequest<WorkspaceMemberItem & { createdNewUser: boolean }>(
    "/workspace/members",
    {
      method: "POST",
      body: input,
    },
  );
}

export function updateWorkspaceMemberRole(
  memberId: string,
  role: WorkspaceRole,
): Promise<WorkspaceMemberItem> {
  return apiRequest<WorkspaceMemberItem>(
    `/workspace/members/${encodeURIComponent(memberId)}`,
    {
      method: "PATCH",
      body: { role },
    },
  );
}

export function removeWorkspaceMember(memberId: string): Promise<{ ok: true }> {
  return apiRequest<{ ok: true }>(
    `/workspace/members/${encodeURIComponent(memberId)}`,
    {
      method: "DELETE",
    },
  );
}

export function changePasswordRequest(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  return apiRequest<{ ok: true }>("/auth/change-password", {
    method: "POST",
    body: input,
  });
}

export function pingApiHealth(): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>("/health");
}
