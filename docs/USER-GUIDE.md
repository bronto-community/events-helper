# events-helper — User Guide

events-helper is a Slack bot that helps you find **conference Call for Papers (CfPs)** and
events worth your time, track them in **Jira**, and get a weekly heads-up of what's coming up.

You talk to it in plain language — there's no config file or form to fill in.

## Getting started

- **In a channel:** invite the bot (`/invite @events-helper`) and `@mention` it.
- **In a DM:** just message it directly.

Try:

> @events-helper what CfPs are coming up?

It reads your interests, pulls the latest open CfPs, and lists them by soonest deadline.

## Finding CfPs and events

Ask naturally. Examples:

- "What CfPs close in the next 30 days?"
- "Any Kubernetes CfPs in Europe?"
- "Show me upcoming conferences in Germany."
- "What observability events are happening online this year?"

Every date is shown with its **weekday** (`Fri 2026-09-18`), so you can tell at a glance whether a
deadline lands on a weekend. That holds everywhere the bot writes a date: the weekly digest, alert
cards, the source scan, the spam report, a snooze confirmation ("back on Thu 2026-10-15"), and the
Jira issues it files. Give it a date of your own and it will label that one too.

Each CfP comes back with the **submission deadline** (and how many days are left), the event
name, location, and the link to submit. The bot only reports real entries from its sources — it
won't invent deadlines or links.

## Telling it what you care about (interests)

Interests have two layers:

- **Global** — a team-wide profile (topics + locations) that everyone starts from. Only admins
  change it. It also drives the weekly digest.
- **Personal** — your own overlay on top of global. You can **add** topics and **exclude** global
  topics you don't care about.

Your **effective** interests = everything in global, plus your additions, minus your exclusions.

Say things like:

- "I'm interested in Rust and WebAssembly." → adds them for you
- "I don't care about Kubernetes." → excludes it for you (even if it's global)
- "I only want events in Europe or online." → sets your preferred locations
- "What are my interests?" → shows global, your personal overlay, and the effective result

Your interests are private to you and persist across conversations. Changing them never affects
anyone else.

### Roles

- **Everyone** can manage their own personal interests and query CfPs/events.
- **Admins** can set the shared **global** profile (and thus the digest):
  > Set the team interests to Kubernetes, observability, and platform engineering, in Europe.
  Non-admins are politely refused.
- **Super admins / operators** are a superset of admins with extra responsibilities — for
  example, they get a Slack notification (with a change summary) whenever the bot is redeployed.

Ask **"what's my id?"** and the bot tells you your principal id and role — that's what an operator
adds to the admin / super-admin lists. You can also ask **"who are the admins?"** or **"who runs
this bot?"** and the bot lists the super admins and admins (by name where it can resolve them).

## Tracking a CfP in Jira

When you want to act on a CfP:

> File the KubeCon EU CfP as a Jira issue in project CONF.

The bot drafts a clean issue (title, deadline, event dates, links) and — because creating/editing
Jira is a real change — asks you to **approve** before it writes. The first time, it'll give you a
link to sign in to Atlassian with your own account. Afterwards you can:

- "Add a comment to that issue: drafting a talk on eBPF."
- "Move CONF-142 to In Progress."
- "What CfP issues are still open?"

## The weekly digest

> The scheduled posts (weekly digest, daily alert DMs, daily source scan) can be paused by the
> operator. While they are paused, you can still ask the bot for CfPs and events at any time.

Once a week the bot posts a digest of upcoming CfPs that match the **global** interests to a
designated Slack channel — a shared team heads-up. If nothing matches, it stays quiet. (Admins
configure which channel; see the README.)

## Personal alerts (opt-in)

Want your own daily heads-up? Tell the bot **"subscribe me to alerts"** and it'll DM you each day
with:

- the **CfPs** matching *your* interests that are newly found or closing soon, and
- **newly-announced events** matching your interests — for example when a watched Meetup group posts
  a new event.

Each is an interactive card. On a **CfP** card: **Submit ↗** (opens the submission page),
**Not interested** (never alert me about this CfP again), **Snooze** (mute it for a while). On an
**event** card: **View ↗**, **Not interested**, **Snooze**.

To file a CfP as a Jira issue, just **reply in the DM** (e.g. "file the KubeCon CfP to Jira"). Say
**"unsubscribe from alerts"** to stop the daily DMs. Event alerts only cover things announced
*after* you subscribe, so you won't get a flood of the existing backlog.

## Managing sources

The bot reads from the [developers.events](https://developers.events) CfP and event feeds, and
from CNCF [Open Community Groups](https://ocgroups.dev) (community-group meetups), by default.
Sources are **shared across the team**. If something's missing:

> Can you find a feed for security conference CfPs and add it?

The bot searches the web, checks the feed looks right, and adds it to the shared catalog so
everyone benefits. You can also ask "what sources are configured?" or "remove the X source."

### Watching a Meetup group or Luma calendar

To keep an eye on a specific Meetup group or Luma calendar, just give the bot its page URL:

> Watch the Berlin Android meetup: https://www.meetup.com/berlindroid/ — it's in Berlin

> Watch this Luma calendar: https://luma.com/london-tech-network — London

The bot resolves the underlying calendar feed and adds it as a shared source. From then on its
upcoming events show up in "list events," the digest, and the team's daily scan (new events are
flagged in the ops channel), and — if you're subscribed to alerts — you'll get a DM when it announces
a new event that matches your interests. Tell it the **city** (these calendars often don't include a
venue) so location filters work. Private/members-only groups can't be watched (their calendar isn't
public) — the bot will tell you if that's the case. The same works for any public calendar (`.ics`)
feed, not just Meetup and Luma.

The team already watches a large curated set of tech groups across Dublin, Cork, Belfast and the
cities that are easy to reach from Dublin (London, Amsterdam, Frankfurt, Paris, Berlin, Brussels,
Zurich, Barcelona, Madrid, Lisbon, Copenhagen, Manchester, Edinburgh, Milan), plus conferences in
those places via developers.events. Ask "what sources are configured?" to see them.

## Spam and junk events

A watchlist this large picks up listings that are not real local events: the same online session
posted into a dozen city groups by one company, a paid training dressed up as a meetup, a webinar
advertised under your city that nobody can attend there. The bot filters those out of everything it
shows you (lists, the weekly digest, the daily scan, your personal alerts), and it keeps doing it for
new listings as they appear, so you don't have to clean up the same junk twice. It also folds
duplicates together when several calendars carry the same real event.

A price alone never gets something filtered: real conferences charge money.

What you can ask:

> Show the spam filter report

> Why don't I see the RustConf listing?

> That "Thinking in Platforms" event is spam, block it

> The Blockchain Scotland meetup is fine, allow it

The daily scan message in the ops channel tells you how many listings were filtered and why, so
anything wrongly filtered is easy to spot. Blocking or allowing changes it **for the whole team**, so
it needs an admin. Anything you just personally don't want to hear about again is the **Not
interested** button on the alert card, which only affects you. Event alert cards also have a
**🚫 Spam** button: if you're an admin it blocks the listing team-wide, otherwise it mutes it for you.

When something is blocked by its title, the same listing re-posted next month or in another group is
caught too.

## Tips

- Deadlines move fast — ask fresh rather than trusting an old message; the bot re-checks live.
- Be specific: "CfPs closing within 2 weeks for data engineering, online only" works great.
- Location matching is keyword-based, so "Germany" or a city matches better than a broad region.
  If a broad term misses things, the bot will broaden automatically and tell you.
