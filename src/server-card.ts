/**
 * MCP server card (SEP-2127), served at <endpoint>/server-card and, while scanners still probe
 * it, at /.well-known/mcp/server-card.json. Built from the same constants as server/discover
 * and server.json (src/urls.ts). Lists no tools on purpose: clients read tools/list.
 */
import { MCP_URL, REGISTRY_NAME, REPOSITORY_URL, SITE, VERSION, DEV_HUB } from "./urls";

export const SERVER_CARD = {
	$schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
	name: REGISTRY_NAME,
	version: VERSION,
	title: "Engineering Leadership Toolkit",
	description: "Engineering leadership benchmarks, 1:1 playbooks, developer value calculator. 3,662 sessions.",
	websiteUrl: DEV_HUB,
	repository: { url: REPOSITORY_URL, source: "github" },
	icons: [{ src: `${SITE}/apple-touch-icon.png`, mimeType: "image/png", sizes: ["180x180"] }],
	remotes: [{ type: "streamable-http", url: MCP_URL }],
};

const CARD_HEADERS = {
	"content-type": "application/mcp-server-card+json",
	"access-control-allow-origin": "*",
	"access-control-allow-methods": "GET",
	"access-control-allow-headers": "Content-Type, If-None-Match",
	"access-control-expose-headers": "ETag",
	"cache-control": "public, max-age=3600",
};

let etag: string | undefined;
const body = JSON.stringify(SERVER_CARD);

async function cardEtag(): Promise<string> {
	if (!etag) {
		const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
		const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
		etag = `"${hex.slice(0, 32)}"`;
	}
	return etag;
}

export async function serveServerCard(request: Request): Promise<Response> {
	if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CARD_HEADERS });
	const tag = await cardEtag();
	const headers = { ...CARD_HEADERS, etag: tag };
	const inm = request.headers.get("if-none-match");
	if (inm && inm.split(",").some((t) => t.trim().replace(/^W\//, "") === tag)) {
		return new Response(null, { status: 304, headers });
	}
	return new Response(request.method === "HEAD" ? null : body, { status: 200, headers });
}
