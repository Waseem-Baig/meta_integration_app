import "dotenv/config";
import http from "node:http";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { rawBodyMiddleware } from "./http/raw-body";
import { authRouter } from "./routes/auth";
import { healthRouter } from "./routes/health";
import { metaWebhookRouter } from "./routes/meta-webhook";
import { messageRouter } from "./routes/messages";
import { attachWebSocketServer } from "./realtime/ws-hub";
import { prisma } from "./db/prisma";
import { channelsRouter } from "./routes/channels";
import { workspaceRouter } from "./routes/workspace";

const app = express();
const port = Number(process.env.PORT) || 3000;

// Trust 1 reverse-proxy hop (Caddy / ALB) so req.secure & req.ip are accurate
app.set("trust proxy", 1);

// Explicit CORS for frontend (supports HttpOnly auth cookies)
const allowedOrigins = (process.env.FRONTEND_ORIGIN ?? "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    );
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  }

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  next();
});

app.use(rawBodyMiddleware);
app.use(healthRouter);
app.use(metaWebhookRouter);
app.use("/api", healthRouter);
app.use("/api", authRouter);
app.use("/api", channelsRouter);
app.use("/api", workspaceRouter);
app.use("/api", messageRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  if (res.headersSent) {
    return;
  }
  res.status(500).json({ error: "Internal server error." });
});

const server = http.createServer(app);
attachWebSocketServer(server);

server.listen(port, "0.0.0.0", () => {
  console.log(`App listening on http://0.0.0.0:${port}`);
});

function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    void prisma.$disconnect().finally(() => {
      process.exit(0);
    });
  });

  // Force exit if connections hang longer than 10s
  setTimeout(() => {
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
