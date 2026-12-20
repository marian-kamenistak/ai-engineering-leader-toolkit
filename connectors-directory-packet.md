# Claude Connectors Directory and ChatGPT — submission packet (three marian.coach servers)

Refreshed 2026-12-20 (first written 2026-07-22, refreshed 2026-09-03). Covers **three** servers and
both directories. Nothing is submitted; the portals sit behind Marian's own accounts, so every
click below is his.

## What changed on 2026-12-20

- **The plan gate is gone.** Any paid Claude plan can submit at `https://claude.ai/directory/manage`
  → "MCP connector" (checked 2026-12-20 on the directory docs). The Team/Enterprise blocker below is history.
- **Three labels.** "Custom" = a connector someone added by URL, unreviewed (the warning Claude shows
  today). "Community" = listed in the directory after the automatic policy scan; this is what a
  submission gets. "Verified" = Anthropic's own curation of useful listings; there is no form for it,
  a reviewer writes and asks for test access.
- **New addresses** (decision `business/mc/decisions/2026-12-20-mcp-server-paths.md`):
  toolkit `https://mcp.marian.coach/engineering-leadership-toolkit`, mentoring `https://mcp.marian.coach/intro`,
  coach `https://mcp.marian.coach/ai-companion`. Slugs are permanent once published, so submit with these.
- **Tool counts today:** toolkit 21, mentoring 10, coach 11. Every tool on all three carries a title,
  `readOnlyHint` and `destructiveHint` (coach fixed 2026-12-20).
- **Docs URL:** `https://www.marian.coach/developers/` redirects to `/ai-coaching-tools/` for now.
  Use `https://www.marian.coach/ai-coaching-tools/` (toolkit, mentoring) and `https://www.marian.coach/ai-coach/` (coach) in the forms.
- **Support contact:** `marian@engineeringleaders.io` (public address since 2026-12-14).
- **Terms page:** `https://www.marian.coach/terms/` (live since 2026-12-20). Claude does not ask for one; ChatGPT does.

## Why this listing and not another one

Directory entries are automatically eligible for **Suggested Connectors** — Claude recommending
the server in-chat when the user's task matches it. The same catalog serves claude.ai, Desktop,
mobile, Claude Code and Cowork. `claude.com` is also the top dofollow domain on our own registry
audit (rank 590, `registries-dofollow-2026-07-22.md`), above smithery (457) and lobehub (407).
No domain-ownership proof is needed here; that requirement belongs to the open MCP Registry.

Source: https://claude.com/docs/connectors/directory

## Status of the 2026-07-22 blockers

| # | Blocker then | Status now |
|---|---|---|
| 1 | Plan gate: portal needs a **Team or Enterprise** Claude org, Owner role | **GONE 2026-12-20.** Any paid plan submits at `claude.ai/directory/manage` |
| 2 | Tool annotations missing | **DONE.** All 10 toolkit tools carry `{readOnlyHint, destructiveHint:false, idempotentHint, openWorldHint:false}`; the inquiry server annotates 8 read-only plus a correct write annotation on `send_mentoring_offer` |
| 3 | Icon: no PNG | **DONE.** `plugins/engineering-leadership-plugin/assets/icon-192.png`, 300×300 PNG, converted from the site favicon |
| 4 | Privacy policy | Live, 200. https://www.marian.coach/privacy-policy/ |
| 5 | Test every tool yourself first | Yours to do, ~15 min per server (step 5 below) |

Also corrected: the toolkit has **10** tools, not the 9 this packet claimed in July, and
`https://www.marian.coach/favicon.ico` now returns 200 (it 404'd when this was written).

## Server A — Engineering Leadership Toolkit

**Connection**
- Server URL: `https://mcp.marian.coach/engineering-leadership-toolkit`
- Transport: streamable HTTP · same URL for every user: yes · no authentication

**Listing**
- Server name: `Engineering Leadership Toolkit`
- Tagline (55 cap, this is 55): `Salary benchmarks and playbooks for engineering leaders`
- Description (2,000 cap):
  > Benchmarks and decision tools for engineering leaders, built from 3,662 1:1 leadership sessions with leaders in 17+ countries since 2019. Mentees rate every session from 0 to 10 right after it; since 2024 the average is 9.79/10. Ten tools: developer and engineering-manager market-value calculators with 2026 European salary data, a calibrated 17-question team-lead readiness assessment, engineering leadership benchmarks, 1:1 playbooks, first-time-manager readiness and failure modes, a mentor-vs-coach-vs-advisor chooser, a coaching cost estimator, and a mentoring business-case builder. Every tool is read-only. No account, no key, no setup. By Marian Kamenistak, engineering leadership mentor (marian.coach).
- Documentation URL: `https://www.marian.coach/ai-coaching-tools/`
- Privacy policy: `https://www.marian.coach/privacy-policy/`
- Support: `marian@engineeringleaders.io`
- Icon: `assets/icon-192.png` (300×300 PNG)
- URL slug: `eng-leadership-toolkit` — **permanent once published**
- Reads/writes: reads only

**Use cases** — benchmark a developer's or EM's market value; decide whether to take a first
lead role; prepare a raise or promotion case; build the business case for mentoring; choose
between a mentor, a coach and an advisor. Nothing needed before connecting.

## Server B — Mentoring Inquiry Builder

New to this packet. Submit it **second**, after A is through review, so a rejection on the one
tool that collects contact details does not stall the read-only server.

**Connection**
- Server URL: `https://mcp.marian.coach/intro`
- Transport: streamable HTTP · same URL for every user: yes · no authentication

**Listing**
- Server name: `Mentoring with Marian`
- Tagline (48): `Build a mentoring inquiry and get a formal offer`
- Description:
  > Work out whether 1:1 leadership mentoring fits your situation, and what it would cost, in no more than ten minutes. Ten tools walk through focus areas, package options and a dated session plan, then compose a brief with the authoritative price from the live catalog. One tool sends a formal itemised offer to your email and files the inquiry so Marian can reply; it asks for your name and address at that point and nowhere earlier, and it will not run until you have agreed the price. You can also book a free 30-minute intro call or a paid first session directly. Prices are computed server-side from the published catalog, 329 to 395 EUR per session, with no discount. By Marian Kamenistak, engineering leadership mentor (marian.coach).
- Documentation URL: `https://www.marian.coach/mentoring-ai/`
- Privacy policy: `https://www.marian.coach/privacy-policy/`
- Support: `marian@engineeringleaders.io`
- URL slug: `mentoring-with-marian` — **permanent**
- Reads/writes: **writes.** `send_mentoring_offer` files an inquiry and emails an offer;
  `book_intro_call` / `book_first_session` return booking links. Declare this plainly — a
  write server described as read-only is a documented rejection cause.

**Data handling for B** — collects name, email, optional company, and the free-text answers the
visitor gives. Used to reply to the inquiry. First-party API on the same domain as the service.
No payments taken in the connector, no health data, no sponsored content.

## What you click, in order

1. Any paid Claude plan works (2026-12-20). Open `https://claude.ai/directory/manage` → "MCP connector".
2. Test the server yourself: Settings → Connectors → Add custom connector → the URL. Call every
   tool once. The portal makes you confirm you did.
3. Walk the form with the values above and tick the 7 policy acknowledgments.
4. Submit and track on the same page. Escalations: `mcp-review@anthropic.com`.
5. Expect the automatic path: policy scan, then listing as a **community connector**. The
   "Anthropic Verified" badge is a separate curation call, no application, no guarantee.
6. Repeat for Server B once A is listed, then C.

## Review notes

Review time varies with queue volume. The rejection causes that could bite: descriptions that do
not match behaviour (watch B — declare the writes), generic error responses, and missing tool
annotations, which are now fixed on both servers.

## Server C — Marian AI Coach

Submit **last**. It is the only one with sign-in: 32 EUR a month by card at https://www.marian.coach/companion/subscribe, or by
invitation, so a reviewer needs an invited account.

- Server URL: `https://mcp.marian.coach/ai-companion` · streamable HTTP · OAuth 2.1 (authorization server `https://www.marian.coach`, dynamic client registration, PKCE)
- Server name: `Marian AI Coach` · slug `marian-ai-coach` — **permanent**
- Documentation URL: `https://www.marian.coach/ai-coach/` · sign-in doc `https://www.marian.coach/auth.md`
- Privacy policy: `https://www.marian.coach/privacy-policy/` · Support: `marian@engineeringleaders.io`
- Icon: `https://www.marian.coach/images/brand/ai-coach-icon.png` (512 px), small `ai-coach-icon-small.png` (180 px, 9.4 KB)
- Reads/writes: **writes** to the person's own goals and reflections; `ask_marian` sends Marian a question (full-pack accounts only). Nothing is deleted by a tool.
- Data: the question and the draft answer go to Anthropic for the review step and are not stored; goals and reflections are stored in the EU (D1, jurisdiction eu); export and delete on the person's own page.
- **Reviewer access (open):** sign-in is an emailed code. Claude's reviewer asks for test access by email, so an invite to the reviewer's address works. ChatGPT wants a demo account that signs in with no emailed code, which the coach does not have: this needs a reviewer sign-in path built first (Marian decides whether it is worth it).

## ChatGPT (apps / plugins directory)

Portal: `https://platform.openai.com/plugins`, as the owner of an OpenAI organization that passed
individual or business verification. What it asks for, per server:

- A ZIP with `plugin.json` and one remote MCP server URL. **The URL cannot be changed in a later update**, so submit only with the addresses above.
- `websiteURL`, `supportURL`, `privacyPolicyURL`, `termsOfServiceURL`: all four. Terms: `https://www.marian.coach/terms/`.
- Logo, 5 positive and 3 negative test cases, and a demo video URL.
- Domain proof: a token from the portal served as plain text at `https://mcp.marian.coach/.well-known/openai-apps-challenge`. The toolkit Worker owns that host; the route is not built yet (a few lines once the token exists).
- For a server with sign-in: a demo account that works with no MFA, emailed code or magic link (see Server C).

Order: toolkit first (no sign-in, read-only, the lowest review risk), mentoring second, coach last.

## What only Marian can do

1. Pick which servers go in (recommended: toolkit now, mentoring after it is listed, coach after a decision on reviewer sign-in).
2. Test each server once as a custom connector (the forms make him confirm it).
3. Submit on `claude.ai/directory/manage`; accept the policy acknowledgments.
4. OpenAI: organization verification, the portal submission, pasting the domain token into chat so the challenge route can be deployed, recording the demo video.
5. Decide on a terms of service page for marian.coach (needed by ChatGPT only).
