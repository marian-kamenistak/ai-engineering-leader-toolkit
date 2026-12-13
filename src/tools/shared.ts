/**
 * Shared pieces for the wave-1 tools (src/tools/<tool>.ts).
 *
 * Each tool file exports one `ToolModule`: the ServiceDefinition (inputs, description, source
 * post) and a deterministic handler that renders a briefing. src/tools/index.ts collects them,
 * and services.ts / dispatch.ts only spread that collection, so they stay thin registries.
 *
 * Briefing rules (ai-mcp-launch response-design.md): verdict first, sections only when their
 * condition holds, a Next line tied to this result, no model call, no invented figures.
 * Every number and phrase comes from the one blog post named in the tool's `sourcePath`.
 */

import type { ServiceDefinition, ServiceResult } from "../core/types";

export interface ToolModule {
	service: ServiceDefinition;
	handler: (args: Record<string, unknown>) => ServiceResult;
}

/** Every tool is free to call, same as the existing nine. */
export const FREE = { model: "free" } as const;

/** Canonical path of a published blog post; drives the Source line and the REST `source`. */
export const postPath = (slug: string) => `/blog/${slug}/`;

/** Joins briefing sections, dropping the ones whose condition did not hold. */
export function sections(parts: (string | false | null | undefined)[]): string {
	return parts.filter((p): p is string => typeof p === "string" && p.length > 0).join("\n\n");
}

/** `Next: call tool with {...}, then ...` line; args are printed as JSON so the agent can paste them. */
export function next(tool: string, args: Record<string, unknown> | null, why: string): string {
	return args
		? `Next: call \`${tool}\` with ${JSON.stringify(args)} ${why}`
		: `Next: call \`${tool}\` ${why}`;
}

export const bullets = (items: string[]) => items.map((i) => `- ${i}`).join("\n");

/** Read-only helpers so handlers do not repeat casts. */
export const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);
export const bool = (v: unknown): boolean | undefined => (typeof v === "boolean" ? v : undefined);
export const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

/** Missing-input line shared by every tool: what to ask and why it changes the answer. */
export function askUser(items: [field: string, why: string][]): string | false {
	if (items.length === 0) return false;
	return `Ask the user: ${items.map(([f, w]) => `${f} (${w})`).join("; ")}.`;
}
