import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { guestKeys } from "../../../query/keys";

type InboxRealtimeEvent =
  | { type: "message:new"; guestId: string }
  | { type: "guest:updated"; guestId: string }
  | { type: "guest:merged"; targetGuestId: string; sourceGuestId: string };

function getWebSocketUrl(): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

export function useInboxRealtime(): { isConnected: boolean } {
  const qc = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;
    let hasConnectionOnce = false;
    let isDisposed = false;

    function connect() {
      if (isDisposed) return;

      socket = new WebSocket(getWebSocketUrl());

      socket.onopen = () => {
        setIsConnected(true);
        attempt = 0;

        if (hasConnectionOnce) {
          void qc.invalidateQueries({ queryKey: guestKeys.all });
        }
        hasConnectionOnce = true;
      };

      socket.onmessage = (rawEvent) => {
        try {
          const event = JSON.parse(
            rawEvent.data as string,
          ) as InboxRealtimeEvent;
          if (event.type === "message:new" || event.type === "guest:updated") {
            void qc.invalidateQueries({ queryKey: guestKeys.list() });
            void qc.invalidateQueries({
              queryKey: guestKeys.timeline(event.guestId),
            });
          } else if (event.type === "guest:merged") {
            void qc.invalidateQueries({ queryKey: guestKeys.all });
          }
        } catch (error) {
          console.error("Invalid Websocket event payload: ", error);
        }
      };

      socket.onclose = () => {
        setIsConnected(false);
        if (isDisposed) return;

        const delayMs = Math.min(1_000 * 2 ** attempt, 30_000);
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delayMs);
      };

      socket.onerror = () => {
        socket?.close();
      };
    }

    connect();

    return () => {
      isDisposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      socket?.close();
    };
  }, [qc]);

  return { isConnected };
}
