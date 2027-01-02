/**
 * Canonical URLs, one place (host layout decided 2026-11-30, decisions/2026-11-30-mcp-and-api-subdomains.md):
 * MCP on mcp.<domain>, REST and A2A on api.<domain>, people and discovery files on www.
 * Every `www` path that existed before stays served as an alias.
 */
export const SITE = "https://www.marian.coach";
export const MCP_ORIGIN = "https://mcp.marian.coach";
export const API_ORIGIN = "https://api.marian.coach";

/** Each server's path says what it is (Marian, 2026-12-20). `/mcp` and `/mcp/mentoring` stay served as aliases:
 *  registries and installed clients point at them, and MCP clients do not follow redirects. */
export const MCP_PATH = "/engineering-leadership-toolkit";
export const MCP_URL = `${MCP_ORIGIN}${MCP_PATH}`;
export const MENTORING_MCP_URL = `${MCP_ORIGIN}/intro`;
export const COACH_MCP_URL = `${MCP_ORIGIN}/ai-companion`;
export const SERVER_CARD_URL = `${MCP_URL}/server-card`;
export const API_BASE = `${API_ORIGIN}/v1/toolkit`;
export const OPENAPI_URL = `${API_BASE}/openapi.json`;
export const A2A_URL = `${API_ORIGIN}/a2a/toolkit`;
export const DEV_HUB = `${SITE}/developers/`;

/** The one version string: server/discover, the server card, the A2A card, the OpenAPI info
 *  and server.json all read it, so they cannot drift. Bump with server.json + package.json. */
export const VERSION = "1.10.0";
/** Official-registry name (server.json `name`). */
export const REGISTRY_NAME = "coach.marian/eng-leadership-toolkit";
export const REPOSITORY_URL = "https://github.com/marian-kamenistak/ai-engineering-leader-toolkit";

/** The brand, never the surname, in anything machine-published (specs, cards). Tool
 *  descriptions in the registry still carry the old wording and are shared with MCP. */
export const noSurname = (s: string) => s.replaceAll("Marian Kamenistak", "Marian");
