import type { AuthSession, LoginInput, RegisterInput } from "../types/auth";
import { apiRequest } from "./client";

export function fetchMe(signal?: AbortSignal): Promise<AuthSession> {
  return apiRequest<AuthSession>("/auth/me", { signal });
}

export function loginRequest(input: LoginInput): Promise<AuthSession> {
  return apiRequest<AuthSession>("/auth/login", {
    method: "POST",
    body: input,
  });
}

export function registerRequest(input: RegisterInput): Promise<AuthSession> {
  return apiRequest<AuthSession>("/auth/register", {
    method: "POST",
    body: input,
  });
}

export function logoutRequest(allDevices = false): Promise<{ ok: true }> {
  return apiRequest<{ ok: true }>("/auth/logout", {
    method: "POST",
    body: { allDevices },
  });
}
