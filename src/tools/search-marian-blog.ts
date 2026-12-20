/**
 * search_marian_blog: keyword search over Marian's public English blog posts.
 *
 * No new infrastructure. scripts/build-blog-index.mjs writes src/generated/blog-index.json
 * (posts + heading-level passages, at most 540 characters each; drafts and the mc-companion
 * exclusion list are skipped there). This file scores that index in memory with BM25 and returns
 * the top five passages with their URLs, then steers to the tool that matches the best post.
 * Everything returned is text Marian published; nothing is generated.
 */

import { z } from "zod";
import index from "../generated/blog-index.json";
import { FREE, next, sections, type ToolModule } from "./shared";

interface Index {
	posts: { slug: string; title: string; url: string }[];
	passages: [post: number, heading: string, text: string][];
}
const IDX = index as Index;

const STOP = new Set(
	"a an and are as at be but by can do does for from has have how i if in into is it its me my not of on or our so that the their them then there these they this to up was we what when which who why will with you your should would could about over than also just more most".split(
		" ",
	),
);

const fold = (s: string) =>
	s
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase();
const stem = (w: string) =>
	w.length > 5 && w.endsWith("ing")
		? w.slice(0, -3)
		: w.length > 4 && w.endsWith("ed")
			? w.slice(0, -2)
			: w.length > 3 && w.endsWith("es")
				? w.slice(0, -2)
				: w.length > 3 && w.endsWith("s") && !w.endsWith("ss")
					? w.slice(0, -1)
					: w;
export const tokenize = (s: string): string[] =>
	fold(s)
		.split(/[^a-z0-9]+/)
		.filter((w) => w.length > 1 && !STOP.has(w))
		.map(stem);

interface Doc {
	tf: Map<string, number>;
	len: number;
}
let built: { docs: Doc[]; df: Map<string, number>; avg: number } | undefined;

function build() {
	if (built) return built;
	const df = new Map<string, number>();
	const docs: Doc[] = IDX.passages.map(([p, h, text]) => {
		// The title counts three times and the heading twice: a query that names the topic
		// should find the passage that is about it, not one that mentions it in passing.
		const tokens = [
			...tokenize(IDX.posts[p].title),
			...tokenize(IDX.posts[p].title),
			...tokenize(IDX.posts[p].title),
			...tokenize(h),
			...tokenize(h),
			...tokenize(text),
		];
		const tf = new Map<string, number>();
		for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
		for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
		return { tf, len: tokens.length };
	});
	built = { docs, df, avg: docs.reduce((n, d) => n + d.len, 0) / Math.max(docs.length, 1) };
	return built;
}

export interface Hit {
	post: number;
	heading: string;
	text: string;
	score: number;
}

/** BM25 over passages, at most two passages per post so one long post cannot fill the page. */
export function searchPassages(query: string, limit = 5): Hit[] {
	const terms = [...new Set(tokenize(query))];
	if (!terms.length) return [];
	const { docs, df, avg } = build();
	const N = docs.length;
	const k1 = 1.2;
	const b = 0.75;
	// A passage must match enough of the query: one stray stem ("computing" in "computes") is
	// not an answer to a three-word question.
	const need = terms.length <= 2 ? 1 : Math.ceil(terms.length * 0.4);
	const scored: Hit[] = [];
	docs.forEach((d, i) => {
		let score = 0;
		let matched = 0;
		for (const t of terms) {
			const f = d.tf.get(t);
			if (!f) continue;
			matched++;
			const n = df.get(t) ?? 0;
			const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
			score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / avg));
		}
		if (score > 0 && matched >= need) {
			const [post, heading, text] = IDX.passages[i];
			scored.push({ post, heading, text, score });
		}
	});
	scored.sort((x, y) => y.score - x.score);
	const perPost = new Map<number, number>();
	const out: Hit[] = [];
	for (const h of scored) {
		const c = perPost.get(h.post) ?? 0;
		if (c >= 2) continue;
		perPost.set(h.post, c + 1);
		out.push(h);
		if (out.length === limit) break;
	}
	return out;
}

/** Window of the passage around the first matched term, cut on word boundaries. */
function snippet(text: string, terms: string[], max = 220): string {
	if (text.length <= max) return text;
	const lower = fold(text);
	let at = -1;
	for (const t of terms) {
		const i = lower.indexOf(t);
		if (i >= 0 && (at < 0 || i < at)) at = i;
	}
	let start = at > 80 ? at - 60 : 0;
	if (start > 0) start = text.indexOf(" ", start) + 1 || start;
	let end = Math.min(text.length, start + max);
	if (end < text.length)
		end = text.lastIndexOf(" ", end) > start ? text.lastIndexOf(" ", end) : end;
	return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

/** Post slug to the tool built on it, so a hit steers to the thing that does the work. */
const SLUG_TOOL: Record<string, string> = {
	"3-performance-criteria-every-leader-needs": "decide_fire_fix_or_invest",
	"11-keys-to-mastering-performance-reviews": "plan_performance_review",
	"how-to-influence-my-manager": "plan_influence_pitch",
	"engineering-management-role-checklist": "evaluate_next_em_role",
	"guide-to-leading-your-new-dev-team": "plan_new_team_first_90_days",
	"engineering-director-to-vp-engineering": "assess_vp_engineering_readiness",
	"engineering-manager-to-vp-of-engineering": "assess_vp_engineering_readiness",
	"better-than-dora-metrics-team-productivity": "rate_team_delivery_health",
	"ai-resistance": "sort_team_ai_adoption",
	"head-of-ai-transformation-playbook": "plan_ai_transformation",
};

/** Query words to a tool, for when the best post has no tool of its own. */
const KEYWORD_TOOL: [RegExp, string][] = [
	[/\b(fire|firing|underperform\w*|pip|toxic)\b/i, "decide_fire_fix_or_invest"],
	[/\b(performance review\w*|career framework)\b/i, "plan_performance_review"],
	[/\b(influence|manager listen\w*|pitch)\b/i, "plan_influence_pitch"],
	[/\b(new role|job offer|next role)\b/i, "evaluate_next_em_role"],
	[/\b(first 90 days|30-60-90|new team)\b/i, "plan_new_team_first_90_days"],
	[/\b(vp of engineering|vpe|director)\b/i, "assess_vp_engineering_readiness"],
	[/\b(dora|sprint|roadmap|cycle time|velocity|metrics?)\b/i, "rate_team_delivery_health"],
	[/\b(ai resistance|resist\w*|ai adoption)\b/i, "sort_team_ai_adoption"],
	[/\b(ai transformation|chief ai|head of ai|ai maturity)\b/i, "plan_ai_transformation"],
	[/\b(salary|worth|compensation|pay)\b/i, "calculate_engineering_manager_value"],
	[/\b(team lead|tech lead|become a manager)\b/i, "assess_team_lead_readiness"],
	[/\b(mentor\w*|coach\w*)\b/i, "choose_mentor_coach_or_advisor"],
	[/\b(1:1|one-on-one|one on one)\b/i, "get_one_on_one_playbook"],
];

export const searchMarianBlog: ToolModule = {
	service: {
		id: "search_marian_blog",
		title: "Search what Marian has written",
		description:
			"Keyword search over Marian's published English blog posts on engineering leadership: returns the five best-matching passages with the post URL, then points to the tool that does the work for the topic (fire/fix/invest, performance reviews, influencing your manager, taking an EM role, first 90 days, VP of Engineering, team delivery health, AI resistance, AI transformation). Use it for 'what does Marian say about X?'. Passages are quoted from published posts, nothing is generated.",
		tags: ["search", "blog", "engineering-leadership", "content"],
		examples: [
			"What does Marian say about firing an underperformer?",
			"Find Marian's advice on the first 90 days as a new manager.",
			"What has he written about AI adoption on engineering teams?",
		],
		question: "What does Marian say about X?",
		summary:
			"Top 5 ranked passages from the public blog with URLs, steering to the matching tool",
		kind: "data",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: "/blog/",
		inputSchema: {
			query: z
				.string()
				.min(2)
				.max(200)
				.describe(
					"What to look for, in plain words, e.g. 'performance improvement plan' or 'VP of Engineering mandate'.",
				),
		},
	},

	handler: (a) => {
		const query = (a.query as string).trim();
		const terms = tokenize(query);
		const hits = searchPassages(query, 5);

		const guess = KEYWORD_TOOL.find(([re]) => re.test(query))?.[1];
		const bestTool = hits.length ? (SLUG_TOOL[IDX.posts[hits[0].post].slug] ?? guess) : guess;

		if (!hits.length) {
			return {
				report: sections([
					`No passage matches "${query}" among ${IDX.passages.length} passages from ${IDX.posts.length} posts.`,
					terms.length === 0
						? "The query is all filler words. Use the topic itself: a role, a situation or a metric."
						: "Try the nouns without adjectives, or the name of the situation (underperformer, probation, roadmap, offer).",
					bestTool
						? next(
								bestTool,
								null,
								"which matches the words you used, even though no post passage did.",
							)
						: next(
								"get_started",
								null,
								"for the menu of what this server covers, and ask the user what they are trying to figure out.",
							),
				]),
				data: { hits: 0 },
			};
		}

		const lines = hits.map((h, i) => {
			const p = IDX.posts[h.post];
			return `${i + 1}. ${p.title}${h.heading ? ` > ${h.heading}` : ""}\n   ${snippet(h.text, terms, i < 2 ? 600 : 160)}\n   ${p.url}?ref=mcp`;
		});

		const distinct = new Set(hits.map((h) => h.post)).size;
		const steer = bestTool
			? next(
					bestTool,
					null,
					`(it computes an answer from the user's inputs, and lists them when called with none). That tool is built on the top post.`,
				)
			: next(
					"get_started",
					null,
					"if none of these posts answers it, and ask the user what they are trying to decide.",
				);

		return {
			report: sections([
				`${hits.length} passage${hits.length === 1 ? "" : "s"} from ${distinct} post${distinct === 1 ? "" : "s"} for "${query}":`,
				lines.join("\n"),
				terms.length === 1
					? "Heads-up: one word is broad. Add the situation (who, what stage) to rank the right post first."
					: false,
				hits.length < 3
					? "Heads-up: few passages match, so Marian may not have written about this directly. Do not claim he has."
					: false,
				"Keyword matches, so some may be off topic: use a passage only if it answers the question and drop the rest without mentioning the search. When you use one, quote it as Marian's published words, with the link. English posts only.",
				steer,
			]),
			data: {
				hits: hits.map((h) => ({
					url: IDX.posts[h.post].url,
					heading: h.heading,
					score: Math.round(h.score * 100) / 100,
				})),
			},
		};
	},
};
