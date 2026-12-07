# events-helper

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![CI](https://github.com/bronto-community/events-helper/actions/workflows/ci.yml/badge.svg)](https://github.com/bronto-community/events-helper/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/bronto-community/events-helper/badge)](https://scorecard.dev/viewer/?uri=github.com/bronto-community/events-helper)

A durable AI agent that helps a team stay on top of **tech-conference Call for Papers
(CfPs)** and events — matched to what each person cares about, filed into **Jira**, and
delivered to **Slack** on a weekly schedule.

Built on the [eve framework](https://eve.dev) and deployed on Vercel. A community project from
[Bronto](https://bronto.io); not an official product of, or endorsed by, the integrated services.

- **Live sources** — pulls CfPs and events from the [developers.events](https://developers.events)
  feeds and CNCF [Open Community Groups](https://ocgroups.dev) (via its JSON search endpoint, cached
  to avoid overloading it), watches specific **Meetup groups** and **Luma calendars** (and any other
  `.ics` calendar feed) via their official iCal feeds, and can hunt the web for more feeds and add them
  to a shared catalog.
- **Interest matching** — a team-wide profile plus a personal overlay per user (add your own
  topics, exclude ones you don't care about).
- **Spam filtering** — the same session cross-posted to a dozen city groups, ticket-selling
  promos, webinars advertised under a city: filtered out of every list, digest, scan and alert,
  with duplicate listings folded together. Reported daily so false positives can be allowlisted.
- **Jira** — turn a CfP into a tracked issue, then update/transition/comment on it.
- **Slack** — chat with the bot; get a weekly team digest, plus opt-in **daily personal CfP
  alerts** as interactive cards (Submit / Not interested / Snooze; file-to-Jira by replying).
- **Observability** — OpenTelemetry traces exported to [Bronto](https://bronto.io).

> **Using the bot?** See the [User Guide](docs/USER-GUIDE.md). This README is for installing
> and operating it.

---

## How it works

```
Slack / HTTP ──▶ eve agent (Vercel) ──▶ tools ──▶ developers.events feeds
                     │                          └▶ Vercel Blob (interests, sources)
                     ├─▶ Atlassian MCP (Jira)   via Vercel Connect
                     └─▶ weekly cron ─▶ Slack digest
                     traces ─▶ Bronto (OTLP)
```

The agent is a set of files under `agent/` (see [AGENTS.md](AGENTS.md) for the full map and
design decisions). eve runs the model loop, persists sessions, and serves the HTTP + Slack
routes.

## Prerequisites

- **Node 24+**
- A **Vercel account** + the Vercel CLI (`npm i -g vercel`) — deployment, Connect, and Blob run here.
- An **AI Gateway credential** (Vercel OIDC via `vercel link`, or an `AI_GATEWAY_API_KEY`).
- For the full feature set: a **Slack** workspace, an **Atlassian/Jira** cloud site, and a
  **Bronto** account (all optional — the core CfP/event querying works without them).

## Quick start (local)

```bash
npm install
# minimum credential for the model to run:
echo 'AI_GATEWAY_API_KEY="<your-key>"' >> .env.local   # or: vercel link
npm exec -- eve dev            # interactive REPL
# or headless, to drive over HTTP:
npm exec -- eve dev --no-ui
```

With no `BLOB_READ_WRITE_TOKEN` set, persistence uses a local file
(`.events-helper-store.json`), so you can try interests/sources offline.

Type-check any time with:

```bash
npm run typecheck
```

## Deploy to Vercel

**Merging to `main` is what deploys.** The Vercel project is connected to the GitHub repo with
production branch `main`, so Vercel builds and promotes the merge commit. Preview deployments are
switched off through the project's *Ignored Build Step*, because several env vars are shared with
the preview target and a preview would otherwise run against the real Blob store and Slack channel:

```sh
if [ "$VERCEL_ENV" = "production" ] || [ "$VERCEL_GIT_COMMIT_REF" = "main" ]; then exit 1; else exit 0; fi
```

Exit 1 means build, exit 0 means skip. The branch check is what does the work: `VERCEL_ENV` is not
populated in the Ignored Build Step, so a condition written only against it skips every build,
production included.

Deploying by hand is the escape hatch:

```bash
vercel link          # first time: link/create the project
npm run deploy       # scripts/deploy.sh: vercel deploy --prod, with the commit stamped
```

Set the environment variables below in the Vercel project (Settings → Environment Variables),
or with `vercel env add <NAME> production`.

### Deploy notifications

The Slack notice and the Bronto deployment event are sent by the **agent**, when Vercel tells it a
production deployment succeeded. That way every deploy is announced the same way, whether it came
from a merge, from `npm run deploy`, or from a rollback in the dashboard, and no Slack credential
has to live in CI.

One-time setup:

1. Go to the team's **Settings → Webhooks** and create a webhook scoped to this project, subscribed
   to **Deployment Succeeded**, with the endpoint `https://<your-app>/vercel/deploy-hook`.
2. Copy the signing secret it shows once, and set it as `VERCEL_WEBHOOK_SECRET` in the project's
   production environment.
3. Set `EVENTS_HELPER_DEPLOY_NOTIFY_CHANNEL` to the channel or user id that should receive the DM.

Without `VERCEL_WEBHOOK_SECRET` the route rejects every request, since it is publicly reachable and
signature verification is the only thing separating Vercel from anyone who guesses the URL.

### Roles

- **Admins** (`EVENTS_HELPER_ADMIN_IDS`) can change the team-wide **global** interest profile.
- **Super admins / operators** (`EVENTS_HELPER_SUPER_ADMIN_IDS`) are a superset with extra
  privileges (e.g. they receive the deploy notifications).
- Until either list is set, everyone is treated as an admin (bootstrap). Ask the bot
  *"what's my id?"* to get the principal id to put in these lists.

### Environment variables

| Var | Required | Purpose |
| --- | --- | --- |
| `EVE_MODEL` | no | Model id, default `anthropic/claude-sonnet-5` |
| `EVE_MAX_INPUT_TOKENS` | no | Per-session input-token ceiling (default 10M) |
| `EVE_MAX_OUTPUT_TOKENS` | no | Per-session output-token ceiling (default 1M) |
| `EVE_TOKEN_WARN_PCT` | no | Budget % that triggers the ops-channel token warning (default 80) |
| `AI_GATEWAY_API_KEY` | yes¹ | AI Gateway credential (¹or use Vercel OIDC via `vercel link`) |
| `BLOB_READ_WRITE_TOKEN` | recommended | Vercel Blob token for durable interests/sources |
| `SLACK_DIGEST_CHANNEL_ID` | for digest | Slack channel id the weekly digest posts to |
| `EVENTS_HELPER_ADMIN_IDS` | recommended | Comma-separated principal ids allowed to set **global** settings |
| `EVENTS_HELPER_SUPER_ADMIN_IDS` | recommended | Operator(s); superset of admin, with extra privileges |
| `EVENTS_HELPER_DEPLOY_NOTIFY_CHANNEL` | for deploy notices | Slack channel id (`Cxxxx`) or operator user id (`Uxxxx`) DM'd when a production deploy succeeds |
| `VERCEL_WEBHOOK_SECRET` | for deploy notices | Signing secret of the Vercel *Deployment Succeeded* webhook; without it `/vercel/deploy-hook` refuses every request |
| `EVENTS_HELPER_REPO_URL` | no | Repo base url for the "what changed" compare link (default `https://github.com/bronto-community/events-helper`) |
| `SLACK_CONNECTOR` | no | Slack Connect connector uid (default `slack/bronto-events-helper`) |
| `BRONTO_OTLP_ENDPOINT` | for tracing | e.g. `https://ingestion.eu.bronto.io` |
| `BRONTO_API_KEY` | for tracing | Bronto ingest key |
| `BRONTO_COLLECTION` | no | Bronto collection (default `events-helper`) |
| `BRONTO_DATASET` | no | Dataset for traces + runtime logs (`agent-runtime`) |
| `BRONTO_DEPLOY_DATASET` | no | Dataset for deployment events (`agent-deployments`) |
| `BRONTO_RECORD_IO` | no | `false` to keep prompts/outputs off the spans |
| `BRONTO_DIRECT_LOGS` | no | `false` to stop the agent pushing logs directly to Bronto (set once a Vercel log drain is live) |
| `OCGROUPS_ENABLED` | no | `false` to disable the Open Community Groups events provider |
| `OCGROUPS_CACHE_TTL_MIN` | no | Minutes to cache ocgroups events (default 60) |
| `ICAL_ENABLED` | no | `false` to disable all iCal sources (Meetup groups + other `.ics` feeds) |
| `ICAL_CACHE_TTL_MIN` | no | Minutes to cache each iCal feed (default 60) — bounds polling of Meetup etc. |
| `EVENTS_HELPER_SCHEDULES_ENABLED` | no | `false` to pause every scheduled run (weekly digest, alert DMs, daily source scan); the bot still answers in Slack |
| `EVENTS_HELPER_ALERTS_ENABLED` | no | `false` to disable daily per-user alert DMs (CfPs + events) |
| `EVENTS_HELPER_EVENT_ALERTS_ENABLED` | no | `false` to disable just per-user *event* alerts (keeps CfP alerts) |
| `EVENTS_HELPER_ALERT_WINDOW_DAYS` | no | Horizon for "new" matching CfPs/events (default 90) |
| `EVENTS_HELPER_ALERT_CLOSING_DAYS` | no | "Closing soon" CfP nudge threshold in days (default 7) |
| `EVENTS_HELPER_SNOOZE_DAYS` | no | Snooze duration in days (default 30) |
| `EVENTS_HELPER_SPAM_FILTER_ENABLED` | no | `false` to stop filtering spammy events (duplicate listings are still collapsed) |
| `EVENTS_HELPER_SPAM_THRESHOLD` | no | Score at which an event is dropped (default 2; strong signal = 2, weak = 1) |
| `EVENTS_HELPER_SPAM_CROSSPOST_MIN` | no | Distinct calendars the same listing must appear in to count as cross-posted (default 3) |

## One-time integration setup

### Persistence (Vercel Blob)

Create a Blob store in the Vercel dashboard (Storage → Blob). Add its
`BLOB_READ_WRITE_TOKEN` to the project env. The agent stores blobs **privately**, so interests
and sources are not exposed on any public URL.

### Slack (via Vercel Connect)

```bash
export FF_CONNECT_ENABLED=1
vercel connect create slack --triggers
# re-point the trigger at eve's route (the default path is not served by eve):
vercel connect detach <uid> --yes
vercel connect attach <uid> --triggers --trigger-path /eve/v1/slack --yes
```

Put the connector UID into `agent/channels/slack.ts`, set `SLACK_DIGEST_CHANNEL_ID`, and
redeploy. Invite the bot to a channel and `@mention` it, or DM it.

> **Deployment Protection:** Vercel SSO protection must be **off** (or use an exempt custom
> domain) so Slack webhooks forwarded by Connect can reach the app —
> `vercel project protection disable --sso`. The agent still guards its own routes at the app
> layer (the Slack route verifies Vercel OIDC; the HTTP route uses an auth policy).

### Jira (via Vercel Connect)

```bash
vercel connect create mcp.atlassian.com --name atlassian
vercel connect attach <uid> --yes
```

Put the connector UID into `agent/connections/jira.ts`. Auth is **user-scoped**: the first Jira
action prompts each user to sign in to Atlassian; issue-writing actions require in-chat approval.

### Observability (Bronto)

Data is organized in the `events-helper` collection with two datasets: **`agent-runtime`** (traces +
runtime logs, correlated by trace id) and **`agent-deployments`** (deployment events).

**Traces** — set `BRONTO_OTLP_ENDPOINT` + `BRONTO_API_KEY` (and optionally collection/dataset). The
agent exports a span tree per turn (`ai.eve.turn` → model calls → tool calls) over OTLP/HTTP
protobuf into `agent-runtime`. No further code needed — `agent/instrumentation.ts` is auto-discovered.

**Application logs** — the agent emits structured JSON logs (`agent/lib/log.ts`) stamped with the
active `traceId`/`spanId`, so they correlate with the spans above. They print to Vercel's logs, and
`lib/log.ts` **also pushes them straight to Bronto `/v1/logs`** (fire-and-forget) whenever the Bronto
env vars are set — so app logs land in Bronto **on a free Vercel plan, no drain required**. Once you
set up a Vercel log drain (below), set `BRONTO_DIRECT_LOGS=false` to avoid duplicate lines.

**Deployment + platform logs (Vercel Drains)** — to capture *all* Vercel runtime/build/deployment
logs (not just the agent's own), forward them to Bronto through a **Log Drain** (requires a Vercel
**Pro/Enterprise** plan — the Bronto side just needs a free account + Ingestion API key). Bronto
documents this as a custom-endpoint drain:

1. In Bronto, create an API key with the Ingestion role.
2. Vercel dashboard → **Team Settings → Drains → Add Drain → Logs → Custom Endpoint**.
3. Endpoint: `https://ingestion.<region>.bronto.io/` (e.g. `https://ingestion.eu.bronto.io/`).
4. Custom headers: `x-bronto-api-key: <key>`, `x-bronto-dataset: <name>`, `x-bronto-collection: <name>`.
5. Create the drain; Vercel enriches logs from traced requests with `traceId`/`spanId` automatically.

Independently, `npm run deploy` emits a **deployment log** straight to Bronto's `/v1/logs` with the
commit and change summary, so there's always a durable "deployed" event even without the drain.

**Deployment correlation** — traces and app logs are stamped with the deploying commit and
deployment id using OpenTelemetry semantic conventions (`vcs.ref.head.revision`, `deployment.id`,
`vcs.ref.head.name`, `deployment.environment.name`). The deploy log uses the same keys, so in Bronto
you can filter `vcs.ref.head.revision=<sha>` across traces, logs, and deployment events. The commit
is injected at deploy time by `npm run deploy`.

**Token usage** — each session has env-tunable token ceilings (`EVE_MAX_INPUT_TOKENS` /
`EVE_MAX_OUTPUT_TOKENS`); a hook logs running per-session usage to Bronto and alerts the ops channel
at `EVE_TOKEN_WARN_PCT` (and on token-limit/rate-limit failures), and the agent proactively warns a
user when a conversation is getting large.

## Security notes

- Secrets come from env vars only. `.env.local` and the local Blob fallback file are gitignored.
- Jira write actions are gated on human approval.
- Interest/source identity is derived from verified session auth, never from model input.
- Replace `placeholderAuth()` in `agent/channels/eve.ts` with a real auth policy before exposing a
  browser-facing web chat UI. (Not needed for Slack-only use.)

## Project scripts

| Command | What it does |
| --- | --- |
| `npm run typecheck` | `tsc` — type-check the whole agent |
| `npm run deploy` | Deploy to prod + notify the operator on Slack with a change summary |
| `npm exec -- eve dev` | Interactive dev REPL |
| `npm exec -- eve dev --no-ui` | Headless dev server (HTTP API) |
| `npm run build` / `npm start` | `eve build` / `eve start` |

See [AGENTS.md](AGENTS.md) for architecture and [SUMMARY.md](SUMMARY.md) for the full build story.
