export const guestKeys = {
  all: ["guests"] as const,
  list: () => [...guestKeys.all, "list"] as const,
  timeline: (guestId: string) =>
    [...guestKeys.all, "timeline", guestId] as const,
};
