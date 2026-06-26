# iMessage Scheduler

Schedule iMessages and let them deliver on a throttled FIFO queue, **one message per hour** (configurable), sent natively through macOS Messages, with real delivery status (`Sent → Delivered → Read`) read straight from Apple's database.

A monorepo with three independently-deployable services plus a shared contract package:

| Folder | Service | Responsibility |
| --- | --- | --- |
| `apps/web` | **Frontend** (React + Vite) | Scheduling UI + visibility dashboard |
| `apps/backend` | **Delivery backend** (Express + Postgres) | FIFO queue, scheduler, REST API, live updates |
| `apps/gateway` | **iMessage gateway** (Express) | The *only* macOS-touching piece: sends via AppleScript, reads status from `chat.db` |
| `packages/shared` | Shared contract | Zod schemas + TypeScript types used by all three |

<p align="center">
  <img src="docs/scheduler-light.png" width="49%" alt="Scheduler" />
  <img src="docs/dashboard-dark.png" width="49%" alt="Dashboard (dark)" />
</p>
<p align="center">
  <em>Left: the scheduler with the live "next send" countdown and per-message delivery lifecycle. Right: the dashboard. Full light & dark mode.</em>
</p>

---

## How it works

```
┌─────────────┐   POST /api/messages    ┌──────────────────────────────┐
│   Browser   │ ──────────────────────► │          Backend             │
│  (React)    │ ◄───────  SSE  ──────────│  Postgres FIFO queue         │
└─────────────┘   /api/stream           │  • scheduler (1 / interval)  │
                                         │  • status poller             │
                                         └───────────┬──────────────────┘
                                          send() │   ▲ getStatus()
                                                 ▼   │ (clean status)
                                         ┌──────────────────────────────┐
                                         │          Gateway             │
                                         │  live:  osascript ──► Messages│
                                         │         reads ~/…/chat.db     │
                                         │  dry-run: simulated lifecycle │
                                         └──────────────────────────────┘
```

- The user **does not pick a send time.** They enqueue a phone number + message; the backend releases the head of the queue once per interval. The time shown on each card is the **projected ETA** derived from the message's position in the queue (`lastReleasedAt + position × interval`).
- The **backend owns everything stateful**: the single Postgres database, the FIFO queue, the scheduler, and the status-polling loop. It is entirely iMessage-agnostic and platform-independent.
- The **gateway is a thin, stateless adapter**: the only component that knows about AppleScript or `chat.db`. Swapping it for a different transport (a hosted iMessage API, an SMS/RCS provider, another bridge) would not touch the backend.

### Status lifecycle

| Status | Meaning | Source |
| --- | --- | --- |
| `QUEUED` | Waiting in the FIFO queue | backend DB |
| `ACCEPTED` | Released from the queue and dispatched to the gateway | scheduler |
| `SENT` | Messages confirms it left the device | `chat.db` `is_sent = 1` |
| `DELIVERED` | Recipient's device acknowledged | `chat.db` `date_delivered` |
| `RECEIVED` | Read receipt (best-effort; only if the recipient has them on) | `chat.db` `date_read` |
| `FAILED` | Send error or no confirmation before timeout | `chat.db` `error` / timeout |

---

## Quick start

**Requirements:** Node ≥ 20, [pnpm](https://pnpm.io) (via `corepack enable`), Docker (for Postgres only).

```bash
corepack enable
pnpm install

cp .env.example .env          # sane defaults; runs in dry-run mode
docker compose up -d postgres # the only Docker dependency
pnpm migrate                  # apply SQL migrations
pnpm seed                     # optional: a few demo messages
pnpm dev                      # starts web + backend + gateway together
```

Open **http://localhost:5173**.

The `.env` you copy from `.env.example` sets **`GATEWAY_MODE=dry-run`** and **`SEND_INTERVAL=15s`**, so the whole system runs end-to-end **with zero macOS permissions** and visibly drains the queue within seconds. The dry-run gateway simulates the full `SENT → DELIVERED → RECEIVED` lifecycle (and occasionally a realistic `FAILED`) so you can see every state without sending a real text.

> The brief's cadence is **one message per hour**, which is the built-in default in `config.ts` (`SEND_INTERVAL=1h`). `.env.example` overrides it to **`15s`** purely so the queue drains while you're watching; set it back to `1h` for the real cadence.

---

## Going live (sending real iMessages)

The gateway can send genuinely through Messages on a Mac that is signed into iMessage. Messages are sent **from whatever account is signed into Messages on the machine running the gateway**. There's nothing to configure per number.

1. Sign into iMessage in **Messages.app**.
2. Set `GATEWAY_MODE=live` in `.env` and start (`pnpm dev`).
3. Schedule a message to your own number and send it. The first send triggers a one-click macOS prompt (**"… wants to control Messages"**) → click **OK**. That's the only permission required to *send*.

**Delivery status is progressive, by design:**

| You grant | What you get |
| --- | --- |
| **Automation** (the one-click prompt) | Real sending; status reaches **`SENT`** |
| **+ Full Disk Access** *(optional)* | Real **`DELIVERED`** and **`READ`** receipts, read from `~/Library/Messages/chat.db` |

Full Disk Access is **optional** and must be granted manually under System Settings ▸ Privacy & Security ▸ Full Disk Access ▸ your terminal (Apple provides no API to request it). Without it, the gateway still sends for real and honestly caps status at `SENT` rather than guessing; on startup it logs the exact Settings deep-link if it detects `chat.db` is unreadable.

Tip: send to your own number first. `chat.db` correlation is reliable precisely **because** of the one-per-hour throttle: only one message is ever in flight, so the gateway matches the new outgoing row by recipient + a `ROWID` baseline captured at send time.

---

## Design decisions & tradeoffs

- **Postgres *is* the queue, no broker.** At one message per hour, Redis/BullMQ/RabbitMQ would be over-engineering and would hide the SQL. The dequeue is a single atomic statement:
  ```sql
  WITH next AS (
    SELECT id FROM messages WHERE status = 'QUEUED'
    ORDER BY seq FOR UPDATE SKIP LOCKED LIMIT 1
  )
  UPDATE messages m SET status = 'ACCEPTED', accepted_at = $1
  FROM next WHERE m.id = next.id RETURNING m.*;
  ```
  `FOR UPDATE SKIP LOCKED` keeps the *claim* correct even with multiple scheduler instances. The global rate limit is enforced by serializing on a single `scheduler_state` row (`SELECT … FOR UPDATE`), so two workers can never release two messages inside the same interval. The same table powers both the queue and the dashboard: one source of truth, durable across restarts, no broker to sync.

  Every release (scheduled *or* the manual **"Send next now"** override) advances `last_released_at` via the shared `claimHeadAndAdvanceClock` step. So a manual send **consumes the current interval's slot by design**: it pulls the next message forward rather than firing an extra one, and a manual send plus the scheduler can never double-send a lead inside one interval. Releasing two within an interval would require deliberately changing that, not a bypass.

  **Where this stops being multi-instance-safe:** the SSE fan-out is **in-process** (a Node `EventEmitter`), so a true multi-instance deployment would need to broadcast updates across instances via Postgres `LISTEN/NOTIFY` or Redis pub/sub. The queue claiming scales horizontally today; the live-update layer would need that one addition. *When would I add a broker at all?* High throughput, fan-out to many consumers, or cross-service delivery guarantees, none of which apply here.
- **Raw `pg` + hand-written SQL over an ORM.** Schema, indexes (partial index on the queue, partial index on in-flight rows), and queries are all visible and tunable. Migrations are plain `.sql` files applied by a tiny tracked runner (`src/db/migrate.ts`): transparent and dependency-light; I'd reach for a tool like `node-pg-migrate` as the team and migration count grow.
- **Computed-slot FIFO.** Users enqueue; they don't schedule a clock time. This matches the brief (no date picker) and avoids the contradictions of "five messages all scheduled for 2pm with a 1/hour limit."
- **The gateway is the single swappable seam.** All AppleScript / `chat.db` / Apple-epoch decoding lives behind a two-method interface (`send`, `getStatus`). The backend is fully unit-testable with no macOS dependency, and the live vs dry-run choice is one env var.
- **Docker for Postgres only.** The gateway *cannot* be containerized for live mode: `osascript` needs the host's Messages.app and GUI session, and `chat.db` is a host file. Rather than a confusing container/host split, the default dev path runs the three apps natively and containerizes only the one annoying dependency. Optional `Dockerfile`s + a `--profile full` compose target are included for the deploy story (see below).

---

## Configuration

All via `.env` (see `.env.example`):

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://scheduler:scheduler@localhost:5432/scheduler` | Postgres connection |
| `GATEWAY_MODE` | `dry-run` | `live` to send real iMessages |
| `SEND_INTERVAL` | `1h` (`.env.example` ships `15s` for the demo) | Time between releases (`1h`, `5m`, `30s`…) |
| `STATUS_POLL_INTERVAL` | `3s` | How often the backend checks status of in-flight messages |
| `SEND_TIMEOUT` | `90s` | Mark `FAILED` if no send confirmation in this window |
| `READ_RECEIPT_GRACE` | `5m` | How long to keep polling a `DELIVERED` message for a read receipt |
| `DRY_RUN_FAILURE_RATE` | `0.15` | Fraction of dry-run messages that simulate a failure |
| `POSTGRES_PORT` | `5432` | Host port for the Postgres container |

---

## Testing

```bash
pnpm test       # unit + integration (shared, backend, poller)
pnpm test:e2e   # Playwright end-to-end (needs the stack running)
```

- **Concurrency proof** (`apps/backend` · Testcontainers + real Postgres): 32 concurrent claimers against a 20-message queue, asserting every message is claimed exactly once, in FIFO order. Also covers rate-gate enforcement and `COALESCE` timestamp preservation.
- **Unit tests**: phone normalization, duration parsing, status state-machine, the poller's progression + timeout logic (with an injectable clock).
- **E2E** (Playwright): schedule a message → see it appear via SSE → cancel it; dashboard renders stats and the table.

---

## Deployment (optional)

The three apps run natively in development. For a containerized backend + frontend:

```bash
docker compose --profile full up --build
```

This builds `apps/backend` and `apps/web` (nginx, with `/api` proxied to the backend and SSE pass-through). The **gateway always runs natively on the host** for the reason above; the backend reaches it via `host.docker.internal:3001`.

---

## Project layout

```
apps/
  web/        React + Vite + Tailwind + framer-motion: Scheduler (/) + Dashboard (/dashboard)
  backend/    Express + pg: queue, scheduler, poller, REST + SSE   (migrations/*.sql)
  gateway/    Express: osascript send + chat.db reader; live | dry-run
packages/
  shared/     Zod schemas, types, status + scheduling helpers
docker-compose.yml   Postgres (default) + optional full-stack profile
```

## Possible extensions

- Email handles (iMessage supports them; the gateway already speaks E.164, so it's a small change).
- A push-based gateway (real-time delivery webhooks + true message GUIDs) instead of polling `chat.db`, so status updates arrive as events rather than on a poll interval.
- Per-recipient rate limiting, retry-with-backoff on failure, and multi-account routing.
