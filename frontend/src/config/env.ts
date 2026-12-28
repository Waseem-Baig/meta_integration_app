const rawApiOrigin = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ""
).replace(/\/+$/, "");

export const env = {
  apiBaseUrl: `${rawApiOrigin}/api`,
  requestTimeoutMs: 15_000,
  inboxPollIntervalMs: 5_000,
} as const;
