/**
 * Wave-1 tools (P1). Each lives in its own file; this collects them so core/services.ts and
 * core/dispatch.ts only spread the result and stay thin registries.
 */

import { assessEngineeringManager } from "./assess-engineering-manager";
import { assessVpEngineeringReadiness } from "./assess-vp-engineering-readiness";
import { decideFireFixOrInvest } from "./decide-fire-fix-or-invest";
import { evaluateNextEmRole } from "./evaluate-next-em-role";
import { planAiTransformation } from "./plan-ai-transformation";
import { planInfluencePitch } from "./plan-influence-pitch";
import { planNewTeamFirst90Days } from "./plan-new-team-first-90-days";
import { planPerformanceReview } from "./plan-performance-review";
import { rateTeamDeliveryHealth } from "./rate-team-delivery-health";
import { searchMarianBlog } from "./search-marian-blog";
import { sortTeamAiAdoption } from "./sort-team-ai-adoption";
import type { ToolModule } from "./shared";

export const P1_TOOLS: ToolModule[] = [
	decideFireFixOrInvest,
	planPerformanceReview,
	planInfluencePitch,
	evaluateNextEmRole,
	planNewTeamFirst90Days,
	assessVpEngineeringReadiness,
	rateTeamDeliveryHealth,
	sortTeamAiAdoption,
	planAiTransformation,
	searchMarianBlog,
];

/** Added after wave 1: same module shape, but not bound to the wave-1 briefing limits (blog source,
 *  2,500 characters), which a questionnaire cannot meet. */
const LATER_TOOLS: ToolModule[] = [assessEngineeringManager];

export const P1_SERVICES = [...P1_TOOLS, ...LATER_TOOLS].map((t) => t.service);
export const P1_HANDLERS = Object.fromEntries(
	[...P1_TOOLS, ...LATER_TOOLS].map((t) => [t.service.id, t.handler]),
);
