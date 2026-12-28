# HyperConnect — Multi-Tenant Instagram & Facebook Unified Inbox

A full-stack, real-time, multi-tenant guest messaging platform that unifies **Instagram Direct Messages** and **Facebook Messenger** conversations into a single workspace inbox — complete with custom AEAD cookie authentication, role-based access control (RBAC), self-service Meta OAuth, guest identity merging, and AWS production deployment.

---

## Features

- **Unified Guest Inbox (IG + FB):** Receive and reply to Instagram Business DMs and Facebook Page Messenger DMs in one chronological timeline with automatic 24-hour Meta reply-window tracking.
- **Real-Time WebSocket Updates:** Authenticated, workspace-isolated WebSocket hub (`/ws`) with 30-second heartbeat ping/pong and exponential-backoff reconnection — zero cross-tenant event leakage.
- **Guest Profiles & Identity Merging:** Convert unknown leads into known guests (name, email, phone) and merge duplicate Instagram & Facebook identities into a single canonical guest profile with full history preserved.
- **Custom AEAD Encryption & `HttpOnly` Auth:**
  - `HKDF-SHA256` derives independent 256-bit keys from one `APP_MASTER_SECRET` for session tokens, OAuth CSRF states, and at-rest channel tokens.
  - Opaque `AES-256-GCM` session cookies (`meta.<iv>.<ciphertext>.<authTag>`) stored in `HttpOnly; SameSite=Lax; Secure` cookies (immune to XSS token theft).
  - Salted `scrypt` password hashing with constant-time `crypto.timingSafeEqual` verification.
  - Instant session revocation via `User.tokenVersion` (`allDevices` logout) and DB-backed membership/role checks.
- **Multi-Tenant Workspaces & RBAC:** Strict `workspaceId` isolation across every query (IDOR-protected) with `OWNER`, `ADMIN`, and `AGENT` roles.
- **Self-Service Meta OAuth (Separate Flows):**
  - **Instagram Business Login:** Direct Instagram Professional OAuth (no Facebook Page required), upgrading short-lived tokens to 60-day long-lived tokens and subscribing to webhooks.
  - **Facebook Page Login + Page Picker:** 2-step OAuth flow using a 10-minute encrypted `HttpOnly` pending cookie so admins can pick the exact Facebook Page(s) to connect to each workspace.
  - All Meta access tokens are encrypted at rest in PostgreSQL (`ChannelAccount.accessTokenEncrypted`) and never sent to the browser.
- **Modern Responsive UI:** Light & Dark mode, collapsible guest profile drawer, keyboard-friendly auto-grow composer (`Enter` to send, `Shift+Enter` for newline), and live connection status indicator.

---

## Architecture

```text
                        ┌──────────────────────────────────────────┐
                        │     AWS CloudFront (HTTPS / TLS)         │
                        └─────────────┬────────────────┬───────────┘
                                      │                │
                    Default (*)       │                │  /api/*, /webhooks/*,
                    Static Assets     │                │  /ws
                                      ▼                │
                        ┌──────────────────────┐       ▼
                        │   Private S3 Bucket  │  ┌──────────────────────────────┐
                        │   (React + Vite SPA) │  │  EC2 + Docker (Express + WS) │
                        └──────────────────────┘  │  • AES-256-GCM Auth & RBAC   │
                                                  │  • Meta OAuth & Webhooks     │
                                                  │  • Per-Workspace WS Hub      │
                                                  └──────────────┬───────────────┘
                                                                 │
                                         ┌───────────────────────┴───────────────────────┐
                                         ▼                                               ▼
                        ┌────────────────────────────────┐             ┌────────────────────────────────┐
                        │  AWS RDS PostgreSQL 16 (Private)│             │  Meta Graph & Instagram APIs   │
                        │  • Users / Workspaces / RBAC   │             │  • graph.instagram.com (v21.0) │
                        │  • Encrypted ChannelAccounts   │             │  • graph.facebook.com (v21.0)  │
                        │  • Guests / Conversations / DMs│             │  • HMAC-SHA256 Signed Webhooks │
                        └────────────────────────────────┘             └────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend** | Node.js 24, TypeScript, Express 4, `ws` (WebSockets), Prisma ORM (`6.19.3`), PostgreSQL 16, Node `node:crypto` (AES-256-GCM, HKDF, scrypt) |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack React Query v5, Lucide Icons, `@vitejs/plugin-basic-ssl` |
| **Infrastructure** | Docker (multi-stage `node:24-slim`), Docker Compose, AWS EC2, AWS RDS PostgreSQL (private), AWS S3 (OAC), AWS CloudFront |

---

## Project Structure

```text
.
├── docker-compose.yml              # Local PostgreSQL 16 database
├── backend/
│   ├── Dockerfile                  # Multi-stage production Docker build
│   ├── .env.example                # Backend environment template
│   ├── prisma/
│   │   ├── schema.prisma           # Multi-tenant Users, Workspaces, Channels, Guests & Messages
│   │   └── migrations/             # Prisma SQL migrations
│   └── src/
│       ├── index.ts                # Express server, CORS, graceful shutdown, WS attach
│       ├── db/prisma.ts            # Prisma singleton client
│       ├── http/                   # Raw-body capture (for HMAC) & async error wrapper
│       ├── security/
│       │   ├── crypto.ts           # HKDF, AES-256-GCM AEAD tokens, OAuth state, scrypt
│       │   └── cookies.ts          # HttpOnly session & pending FB Page picker cookies
│       ├── middleware/
│       │   └── auth.ts             # requireAuth, requireRole, shared HTTP+WS authenticator
│       ├── meta/
│       │   ├── oauth.ts            # Instagram Business Login & Facebook Page Login clients
│       │   ├── send-messages.ts    # Multi-channel outbound Graph API sender
│       │   └── verify-signature.ts # Dual-secret HMAC-SHA256 webhook signature verification
│       ├── realtime/
│       │   └── ws-hub.ts           # Authenticated, workspace-scoped WebSocket hub
│       └── routes/
│           ├── auth.ts             # Register, Login, Logout, Me
│           ├── channels.ts         # OAuth connect URLs, callbacks, FB Page Picker, Disconnect
│           ├── messages.ts         # Workspace-scoped Guests, Timelines, Replies, Merge
│           ├── meta-webhook.ts     # Meta webhook verification & multi-tenant DM ingestion
│           └── health.ts           # Health check endpoint
└── frontend/
    ├── .env.example                # Frontend environment template
    ├── vite.config.ts              # Local HTTPS dev server + API/WS proxy
    └── src/
        ├── api/                    # Shared fetch client (`credentials: "include"`) & endpoints
        ├── components/             # AppShell (icon rail, live badge, theme toggle), ChannelBadge
        ├── features/
        │   ├── auth/               # AuthPage (Sign In / Create Workspace) & useAuth hook
        │   ├── channels/           # ChannelsPanel (IG/FB connect cards + FB Page Picker)
        │   └── inbox/              # GuestListPanel, ChatTimelinePanel, GuestProfilePanel, WS hook
        ├── hooks/                  # Persistent light/dark theme hook
        └── types/                  # TypeScript API & domain types
```

---

## Local Development Setup

### Prerequisites
- **Node.js 22+** (built and tested with Node 24)
- **Docker Desktop** (for local PostgreSQL 16)
- A **Meta Developer App** (for testing live OAuth & webhooks)

### 1. Start Local PostgreSQL
From the repository root:
```bash
docker compose up -d
```

### 2. Configure & Run the Backend
```bash
cd backend
cp .env.example .env
```
Open `backend/.env` and fill in:
- `APP_MASTER_SECRET` — generate one with `openssl rand -hex 32`
- `META_VERIFY_TOKEN`, `META_APP_ID`, `META_APP_SECRET`
- `META_INSTAGRAM_APP_ID`, `META_INSTAGRAM_APP_SECRET`

Install dependencies, apply Prisma migrations, and start the dev server:
```bash
npm install
npx prisma migrate dev
npm run dev
```
The backend runs on `http://localhost:3000`.

### 3. Configure & Run the Frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
*(In `frontend/vite.config.ts`, set `BACKEND_HTTP = "http://localhost:3000"` and `BACKEND_WS = "ws://localhost:3000"` when developing against your local backend, or your CloudFront URL when testing against AWS.)*

Open **`https://localhost:5173`** (accept the local dev SSL certificate once — HTTPS is enabled via `@vitejs/plugin-basic-ssl` so Instagram Business Login OAuth works locally).

---

## Meta Developer Portal Setup

### 1. Webhooks
- **Callback URL:** `https://<your-domain>/webhooks/meta`
- **Verify Token:** Must match `META_VERIFY_TOKEN` in `backend/.env`
- Subscribe to **`messages`** (Instagram) and **`messages`, `messaging_postbacks`** (Page / Messenger).

### 2. Instagram Business Login
In **Meta Developers → Your App → Instagram → API setup with Instagram login → Business login settings**:
- Copy **Instagram App ID** → `META_INSTAGRAM_APP_ID`
- Copy **Instagram App Secret** → `META_INSTAGRAM_APP_SECRET`
- Add **OAuth Redirect URIs**:
  - Local: `https://localhost:5173/api/channels/instagram/callback`
  - Production: `https://<your-domain>/api/channels/instagram/callback`
- *(Development mode)* Add your Instagram Professional account under **App Roles → Instagram Testers** and accept the invite in the Instagram app.

### 3. Facebook Page Login
In **Meta Developers → Your App → Facebook Login → Settings → Valid OAuth Redirect URIs**:
- Local: `https://localhost:5173/api/channels/facebook/callback`
- Production: `https://<your-domain>/api/channels/facebook/callback`

---

## API Reference

### Auth
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Create user + workspace (`OWNER`), set `HttpOnly` cookie |
| `POST` | `/api/auth/login` | Public | Verify credentials, set `HttpOnly` cookie |
| `POST` | `/api/auth/logout` | Optional | Clear cookie; pass `{ "allDevices": true }` to bump `tokenVersion` |
| `GET` | `/api/auth/me` | `requireAuth` | Return active user, workspace, role, and memberships |

### Channels & Meta OAuth
| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/channels` | `requireAuth` | List workspace's connected IG/FB channels (never exposes tokens) |
| `POST` | `/api/channels/instagram/connect-url` | `OWNER`, `ADMIN` | Generate encrypted state & Instagram OAuth URL |
| `GET` | `/api/channels/instagram/callback` | OAuth State + Cookie | Exchange IG code → 60-day token, encrypt & save `ChannelAccount` |
| `POST` | `/api/channels/facebook/connect-url` | `OWNER`, `ADMIN` | Generate encrypted state & Facebook OAuth URL |
| `GET` | `/api/channels/facebook/callback` | OAuth State + Cookie | Store encrypted temporary user token cookie & redirect to Page Picker |
| `GET` | `/api/channels/facebook/pending-pages` | `OWNER`, `ADMIN` | Return selectable Facebook Pages (IDs & names only) |
| `POST` | `/api/channels/facebook/connect-pages` | `OWNER`, `ADMIN` | Subscribe & save only user-selected Facebook Pages |
| `DELETE` | `/api/channels/:id` | `OWNER`, `ADMIN` | Disconnect & delete a workspace channel |

### Inbox & Guests
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/guests` | `requireAuth` | List canonical guests in the current workspace |
| `GET` | `/api/guests/:id/messages` | `requireAuth` | Fetch guest profile, channel reply-windows, and unified timeline |
| `POST` | `/api/guests/:id/messages` | `requireAuth` | Send reply via workspace's decrypted IG/FB channel token |
| `PATCH` | `/api/guests/:id` | `requireAuth` | Update guest name, email, phone (marks guest as Known) |
| `POST` | `/api/guests/:id/merge` | `requireAuth` | Merge duplicate guest identities within the same workspace |

### Webhooks, Health & Realtime
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` / `POST` | `/webhooks/meta` | Meta Verify Token / HMAC-SHA256 | Meta webhook challenge & multi-tenant DM ingestion |
| `GET` | `/api/health` | Public | Container health check (`{ "ok": true }`; also mounted at `/health`) |
| `WS` | `/ws` | `HttpOnly` Cookie on Upgrade | Workspace-isolated live inbox events (`message:new`, `guest:updated`, `guest:merged`) |

---

## Production Deployment (AWS)

1. **Backend (EC2 + Docker + Private RDS):**
   - Build & run `backend/Dockerfile` (`node:24-slim` multi-stage build, non-root `USER node`) with a `chmod 600` `.env.prod` file.
   - Apply migrations against RDS using the builder stage:
     ```bash
     docker build --target builder -t hyperconnect-migrator ./backend
     docker run --rm --env-file .env.prod hyperconnect-migrator npx prisma migrate deploy
     ```
2. **Frontend (Private S3 + CloudFront OAC — Same Domain):**
   - Run `cd frontend && npm run build` and sync `frontend/dist/` to a private S3 bucket.
   - Route `/webhooks/*`, `/api/*`, and `/ws` to the EC2 origin (`CachingDisabled`, `AllViewer`) and `Default (*)` to S3 (`CachingOptimized`, `CORS-S3Origin`, Default root object: `index.html`).

---

## License

ISC
