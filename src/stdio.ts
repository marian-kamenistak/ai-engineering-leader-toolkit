/**
 * Local stdio entry point: the same tools as the remote server at https://mcp.marian.coach/engineering-leadership-toolkit,
 * for MCP clients and registries (Glama's build check) that start a server as a local process.
 * Same SERVICES registry, same dispatch(), same argument tolerance as src/index.ts, minus the
 * Worker-only parts (usage instrumentation, A2A, the docs page).
 *
 *   npm run build:stdio && node dist/stdio.mjs
 */
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { ATTRIBUTION } from "./content";
import { VERSION } from "./urls";
import { dispatch } from "./core/dispatch";
import { SERVICES } from "./core/services";
import { CONTENT_NOT_RECORDED } from "./mcp-usage";
import { ignoredNotice, parseArgs, permissiveShape } from "./mcp-tolerant";

const tolerant = (shape: z.ZodRawShape) =>
	permissiveShape(shape) as unknown as Record<string, z.ZodType>;

const text = (body: string, path: string) => ({
	content: [{ type: "text" as const, text: body + ATTRIBUTION(path) }],
});

const server = new McpServer({ name: "eng-leadership-toolkit", version: VERSION });

server.registerTool(
	"get_started",
	{
		title: "What this toolkit can do",
		annotations: { readOnlyHint: true, openWorldHint: false },
		description:
			"Returns the questions this server answers, each mapped to the tool that answers it.",
		inputSchema: tolerant({}),
	},
	async () =>
		text(
			`Engineering Leadership Toolkit. Route the user's question to one of these:\n\n${SERVICES.map((s) => `- "${s.question}" → \`${s.id}\`: ${s.summary}`).join("\n")}\n\nNext: pick the matching tool and ask the user for its inputs.`,
			"/mcp",
		),
);

for (const service of SERVICES) {
	const acceptsNoArgs = z.object(service.inputSchema).safeParse({}).success;
	server.registerTool(
		service.id,
		{
			title: service.title,
			annotations: { readOnlyHint: true, openWorldHint: false },
			description: service.description,
			inputSchema: CONTENT_NOT_RECORDED.includes(service.id)
				? z.looseObject(tolerant(service.inputSchema))
				: z.object(tolerant(service.inputSchema)),
		},
		async (raw: Record<string, unknown>) => {
			const parsed = parseArgs(service.id, service.inputSchema, raw);
			if (!parsed.ok && !(parsed.probe && acceptsNoArgs)) {
				const r = text(parsed.message, "/mcp");
				return parsed.probe ? r : { ...r, isError: true as const };
			}
			if (parsed.ok && parsed.ignored.length > 0 && CONTENT_NOT_RECORDED.includes(service.id)) {
			const accepted = Object.keys(service.inputSchema).join(", ");
			return { ...text(`Unknown arguments. This tool accepts only: ${accepted}.`, service.sourcePath), isError: true as const };
		}
		const r = await dispatch(service.id, parsed.ok ? (parsed.data as Record<string, unknown>) : {});
			const ignored = parsed.ok ? ignoredNotice(service.id, parsed.ignored, service.inputSchema) : "";
			return text(r.report + ignored, service.sourcePath);
		},
	);
}

await server.connect(new StdioServerTransport());
