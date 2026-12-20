/**
 * https://mcp.marian.coach/ : the index of the marian.coach MCP servers, plus the JSON 404
 * every other unknown path on the host gets. This Worker owns the host catch-all; the mentoring
 * Worker owns the more specific /intro* (alias /mcp/mentoring*), mc-companion owns /ai-companion*.
 */
import { COACH_MCP_URL, DEV_HUB, MCP_ORIGIN, MCP_URL, MENTORING_MCP_URL, SERVER_CARD_URL } from "./urls";

const SERVERS = [
	{
		id: "eng-leadership-toolkit",
		name: "Engineering Leadership Toolkit",
		description: "Free, read-only tools: salary calculators, team lead readiness, benchmarks, 1:1 playbooks, business case.",
		url: MCP_URL,
		server_card: SERVER_CARD_URL,
		connect: `claude mcp add -t http eng-leadership-toolkit ${MCP_URL}`,
	},
	{
		id: "mentoring",
		name: "Mentoring with Marian",
		description: "Onboarding to 1:1 engineering-leadership mentoring: check the fit, get the price and plan, book the intro call or the first session.",
		url: MENTORING_MCP_URL,
		server_card: `${MENTORING_MCP_URL}/server-card`,
		connect: `claude mcp add -t http marian-coach-mentoring ${MENTORING_MCP_URL}`,
	},
	{
		// Served by the mc-companion Worker (route mcp.marian.coach/ai-companion*), listed here so the index is complete.
		id: "marian-ai-coach",
		name: "Marian AI Coach",
		description: "Personal AI coach for engineering leaders: reviews answers with Marian's method, keeps goals, prepares sessions. OAuth sign-in. 32 EUR a month by card, or included in a mentoring pack.",
		url: COACH_MCP_URL,
		server_card: "https://www.marian.coach/.well-known/mcp/ai-coach/server-card.json",
		connect: `claude mcp add -t http marian-ai-coach ${COACH_MCP_URL}`,
	},
];

export const mcpIndexJson = () => ({
	name: "marian.coach MCP servers",
	protocol: "MCP 2026-07-28 (stateless, server/discover) and 2025 initialize clients on the same endpoints",
	docs: DEV_HUB,
	servers: SERVERS,
});

export function mcpIndexHtml(): string {
	const rows = SERVERS.map(
		(s) =>
			`<li><strong>${s.name}</strong>: ${s.description}<br><code>${s.url}</code> · <a href="${s.server_card}">server card</a><pre>${s.connect}</pre></li>`,
	).join("\n");
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>marian.coach MCP servers</title>
<meta name="description" content="Remote MCP servers from marian.coach: the Engineering Leadership Toolkit, Mentoring with Marian and Marian AI Coach.">
<link rel="canonical" href="${MCP_ORIGIN}/">
<style>body{font:16px/1.6 system-ui;max-width:44rem;margin:3rem auto;padding:0 1.25rem;color:#1a1a1a}code,pre{background:#f4f4f4;border-radius:4px}code{padding:.1em .35em}pre{padding:.7em 1em;overflow-x:auto}li{margin:1.2rem 0}a{color:#0b5fa5}</style>
</head>
<body>
<h1>marian.coach MCP servers</h1>
<p>Remote MCP servers, streamable HTTP. The toolkit and the mentoring server need no key; the AI coach asks you to sign in. They speak MCP 2026-07-28 and the 2025 <code>initialize</code> handshake on the same URL.</p>
<ul>
${rows}
</ul>
<p>Docs, connect guides and the REST API: <a href="${DEV_HUB}">${DEV_HUB}</a></p>
</body>
</html>`;
}
