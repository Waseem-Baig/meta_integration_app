import { WebSocket, WebSocketServer } from "ws";
import type { Server as HttpServer, IncomingMessage } from "node:http";
import { authenticateCookieHeader } from "../middleware/auth";

export type InboxRealtimeEvent =
  | { type: "message:new"; guestId: string }
  | { type: "guest:updated"; guestId: string }
  | { type: "guest:merged"; targetGuestId: string; sourceGuestId: string };

interface AuthenticatedSocket extends WebSocket {
  isAlive: boolean;
  userId: string;
  workspaceId: string;
}

let wss: WebSocketServer | null = null;

export function attachWebSocketServer(server: HttpServer): void {
  // noServer: true lets us authenticate the HttpOnly cookie BEFORE completing the upgrade
  wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req: IncomingMessage, rawSocket, head) => {
    const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
    if (pathname !== "/ws") {
      rawSocket.write("HTTP/1.1 404 Not Found\r\n\r\n");
      rawSocket.destroy();
      return;
    }

    void authenticateCookieHeader(req.headers.cookie)
      .then((auth) => {
        if (!auth || !wss) {
          rawSocket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
          rawSocket.destroy();
          return;
        }

        wss.handleUpgrade(req, rawSocket, head, (ws) => {
          const socket = ws as AuthenticatedSocket;
          socket.isAlive = true;
          socket.userId = auth.userId;
          socket.workspaceId = auth.workspaceId;

          socket.on("pong", () => {
            socket.isAlive = true;
          });

          wss!.emit("connection", socket, req);
        });
      })
      .catch((err) => {
        console.error("Websocket upgrad auth failed: ", err);
        rawSocket.write("HTTP/1.1 500 Internal Server Error\r\n\r\n");
        rawSocket.destroy();
      });
  });

  const heartbeatInterval = setInterval(() => {
    if (!wss) return;
    for (const client of wss.clients) {
      const socket = client as AuthenticatedSocket;
      if (!socket.isAlive) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, 30_000);

  wss.on("close", () => {
    clearInterval(heartbeatInterval);
  });
}

export function broadcastInboxEvent(
  event: InboxRealtimeEvent,
  workspaceId: string | null | undefined,
): void {
  if (!wss || !workspaceId) return;
  const payload = JSON.stringify(event);

  for (const client of wss.clients) {
    const socket = client as AuthenticatedSocket;
    if (
      socket.readyState === WebSocket.OPEN &&
      socket.workspaceId === workspaceId
    ) {
      socket.send(payload);
    }
  }
}
