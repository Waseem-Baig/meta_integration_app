export type WorkspaceRole = "OWNER" | "ADMIN" | "AGENT";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface AuthWorkspace {
  id: string;
  name: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  role: WorkspaceRole;
}

export interface AuthSession {
  user: AuthUser;
  workspace: AuthWorkspace;
  role: WorkspaceRole;
  workspaces?: WorkspaceSummary[];
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  workspaceName?: string;
}
