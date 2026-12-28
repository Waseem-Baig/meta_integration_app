import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { guestKeys } from "../../../query/keys";
import { guestsApi } from "../../../api/guests";
import type { ReplyChannel, SaveProfileInput } from "../../../types/inbox";

export function useGuestsQuery() {
  return useQuery({
    queryKey: guestKeys.list(),
    queryFn: ({ signal }) => guestsApi.list(signal),
  });
}

export function useGuestTimelineQuery(guestId: string | null) {
  return useQuery({
    queryKey: guestId
      ? guestKeys.timeline(guestId)
      : ["guests", "timeline", "none"],
    queryFn: ({ signal }) => guestsApi.getTimeline(guestId!, signal),
    enabled: guestId !== null,
  });
}

export function useSendReplyMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (vars: {
      guestId: string;
      channel: ReplyChannel;
      text: string;
    }) =>
      guestsApi.sendReply(vars.guestId, {
        channel: vars.channel,
        text: vars.text,
      }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: guestKeys.timeline(vars.guestId) });
      void qc.invalidateQueries({ queryKey: guestKeys.list() });
    },
  });
}

export function useSaveProfileMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (vars: { guestId: string; payload: SaveProfileInput }) =>
      guestsApi.saveProfile(vars.guestId, vars.payload),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: guestKeys.timeline(vars.guestId) });
      void qc.invalidateQueries({ queryKey: guestKeys.list() });
    },
  });
}

export function useMergeGuestsMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (vars: { targetGuestId: string; sourceGuestId: string }) =>
      guestsApi.merge(vars.targetGuestId, vars.sourceGuestId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: guestKeys.all });
    },
  });
}
