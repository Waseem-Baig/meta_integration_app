export const env = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "",
  requestTimeoutMs: 15_000,
  inboxPollIntervalMs: 5_000,
} as const;
