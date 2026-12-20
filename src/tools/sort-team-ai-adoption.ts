/**
 * sort_team_ai_adoption: Marian's green / orange / red semaphore, from observed behaviour.
 *
 * Source: /blog/ai-resistance/ (mc-web src/content/blog/ai-resistance.mdx). Used from the post:
 * the semaphore (green, orange, red, plus skeptics as a separate group to keep), the 10 red signs,
 * support before the exit (why, materials, hackathon, then a 3-month trial with firm KPIs), the
 * 10-35% red across 7 companies and 72 teams, the Harvard Business School toxic-worker figures
 * ($12,489 avoided turnover cost vs $5,303 from a top-1% performer), "once it's red, move fast",
 * and the Czech steps (§ 49 agreement, § 52 f written request, § 51 notice, § 67 severance).
 *
 * Sorting rule (this tool's, applied to the post's signs): two or more red signs, or "arguing the
 * KPIs instead of hitting them" (the post calls it orange that turned red), is red; exactly one
 * other red sign is orange on watch; no red signs sorts by the positive tags.
 *
 * No names since 2026-12-20: the input is one unnamed list of behaviours per person and the output is counts
 * and shares only. The Claude directory rejects a tool that scores or ranks a named employee, and the tool
 * never needed the names to do its job.
 */

import { z } from "zod";
import { askUser, bool, FREE, next, postPath, sections, str, type ToolModule } from "./shared";

const SLUG = "ai-resistance";

export const RED_SIGNS = [
	"politics-over-output",
	"rumors",
	"yes-in-meeting-no-after",
	"invisible-work",
	"value-is-who-they-know",
	"fear-as-weapon",
	"bottleneck-by-design",
	"blames-others",
	"arguing-the-kpis",
	"mocking-people-who-try",
] as const;
const OTHER_TAGS = ["uses-tools-and-delivers", "not-there-yet", "argues-openly"] as const;
const TAGS = [...RED_SIGNS, ...OTHER_TAGS] as const;

const SIGN_TEXT: Record<(typeof RED_SIGNS)[number], string> = {
	"politics-over-output": "politics over output",
	rumors: "rumors",
	"yes-in-meeting-no-after": "yes in the meeting, no after it",
	"invisible-work": "work nobody can see",
	"value-is-who-they-know": "value is who they know",
	"fear-as-weapon": "fear as a weapon",
	"bottleneck-by-design": "bottleneck by design",
	"blames-others": "someone else's name on every miss",
	"arguing-the-kpis": "arguing the KPIs instead of hitting them",
	"mocking-people-who-try": "mocking the people who try",
};

type Colour = "green" | "orange" | "red" | "skeptic" | "unsorted";

const n = (count: number) => `${count} ${count === 1 ? "person" : "people"}`;

export const sortTeamAiAdoption: ToolModule = {
	service: {
		id: "sort_team_ai_adoption",
		title: "Team AI adoption: how many are green, orange, red",
		description:
			"Counts a team's AI adoption by behaviour, not skill, and without names: green (takes the tools and delivers), orange (not there yet), red (the behaviour is the problem) and skeptics (argue in the room, worth keeping). Give one unnamed entry per person with the behaviours you have seen, from a list of 10 red signs. Returns the counts, the share of red against a 10 to 35% benchmark from 72 teams, and team-level guidance per colour. It identifies nobody. Decisions about one person stay with the manager, HR and employment law. Computed from your inputs, no model call.",
		tags: ["ai-adoption", "team", "resistance", "change-management", "ai-transformation"],
		examples: [
			"How much of my team resists AI, and what do I do about it?",
			"Part of the team keeps slowing our AI rollout in the corridor. What now?",
			"What share of AI resistance is normal in a team?",
		],
		question: "How much of my team resists AI, and what do I do?",
		summary:
			"Counts a team as green / orange / red by behaviour (10 red signs), no names, with one move per colour",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG),
		inputSchema: {
			team: z
				.array(z.array(z.enum(TAGS)))
				.describe(
					`One entry per person, without names or initials: the list of behaviours you have actually seen from that person. Red signs: ${RED_SIGNS.join(", ")}. Other tags: uses-tools-and-delivers (green), not-there-yet (orange), argues-openly (skeptic). Example: [["uses-tools-and-delivers"], ["rumors", "yes-in-meeting-no-after"], ["not-there-yet"]].`,
				),
			why_communicated: z
				.boolean()
				.optional()
				.describe(
					"Did you tell the team why you do AI, the same story inside and outside?",
				),
			materials_ready: z
				.boolean()
				.optional()
				.describe("Were guides, examples and access ready before anyone asked?"),
			hackathon_run: z
				.boolean()
				.optional()
				.describe(
					"Did people build something themselves in the first weeks, e.g. a hackathon?",
				),
			country: z
				.enum(["czechia", "other"])
				.optional()
				.describe("Where the employees are employed. czechia adds the Labour Code steps."),
		},
	},

	handler: (a) => {
		const team = (a.team as (typeof TAGS)[number][][]) ?? [];
		const buckets: Record<Colour, number> = { green: 0, orange: 0, red: 0, skeptic: 0, unsorted: 0 };
		const watch = new Map<string, number>();

		for (const tags of team) {
			const signs = tags.filter((t): t is (typeof RED_SIGNS)[number] =>
				(RED_SIGNS as readonly string[]).includes(t),
			);
			if (signs.length >= 2 || signs.includes("arguing-the-kpis")) {
				buckets.red++;
			} else if (signs.length === 1) {
				buckets.orange++;
				watch.set(SIGN_TEXT[signs[0]], (watch.get(SIGN_TEXT[signs[0]]) ?? 0) + 1);
			} else if (tags.includes("argues-openly")) {
				buckets.skeptic++;
			} else if (tags.includes("not-there-yet")) {
				buckets.orange++;
			} else if (tags.includes("uses-tools-and-delivers")) {
				buckets.green++;
			} else {
				buckets.unsorted++;
			}
		}

		const total = team.length;
		const redShare = total ? Math.round((buckets.red / total) * 100) : 0;
		const why = bool(a.why_communicated);
		const materials = bool(a.materials_ready);
		const hack = bool(a.hackathon_run);
		const supportGaps = [
			why === false || why === undefined ? "say why, inside and outside" : "",
			materials === false || materials === undefined ? "prepare the materials first" : "",
			hack === false || hack === undefined ? "run a hackathon early" : "",
		].filter(Boolean);
		const country = str(a.country);

		const counts = (["green", "orange", "skeptic", "unsorted"] as Colour[])
			.filter((c) => buckets[c])
			.map((c) => `${buckets[c]} ${c}`)
			.join(", ");

		const verdict = buckets.red
			? `${buckets.red} of ${total} red (${redShare}%), plus ${counts || "nobody else to sort"}. Support the oranges first, then move on the reds, fast and in writing.`
			: buckets.orange
				? `No reds. ${counts} out of ${total}. The oranges are the work: support, then a 3-month trial with firm KPIs.`
				: `No reds and no oranges: ${counts} out of ${total}. Nothing to act on yet, so recheck after the next rollout step.`;

		const moves: string[] = [];
		if (buckets.red) {
			moves.push(
				`- Red (${n(buckets.red)}): the behaviour is the problem, not the skill. Write the behaviour down against the red signs, with dated examples, and make sure the support above happened first. Once it is confirmed, act fast: toxic exposure is cumulative. How to act in one case is a separate decision with HR. Harvard Business School, 58,542 workers: avoiding one toxic worker saved $12,489 in turnover cost, against $5,303 gained from a top-1% performer.`,
			);
		}
		if (buckets.orange) {
			moves.push(
				`- Orange (${n(buckets.orange)}): one honest chance, in writing. A 3-month trial with support and firm KPIs as the definition of success.${watch.size ? ` On watch for one red sign: ${[...watch].map(([sign, c]) => `${c} for ${sign}`).join("; ")}.` : ""}`,
			);
		}
		if (buckets.skeptic) {
			moves.push(
				`- Skeptics (${n(buckets.skeptic)}): keep them close, they are smart. A skeptic argues in the room, a red argues in the corridor.`,
			);
		}
		if (buckets.green)
			moves.push(`- Green (${n(buckets.green)}): nothing to fix. Use them as champions.`);
		if (buckets.unsorted)
			moves.push(
				`- Unsorted (${n(buckets.unsorted)}): no behaviour given, so no colour. Observe first.`,
			);

		const heads: string[] = [];
		if (buckets.orange && supportGaps.length) {
			heads.push(
				`support comes before any exit and these are not done yet: ${supportGaps.join("; ")}. Part of orange is a leadership gap`,
			);
		}
		if (total >= 8 && redShare > 35)
			heads.push(
				`${redShare}% red is above the 10-35% range Marian saw, so re-check the sorting against dated examples before acting`,
			);
		if (total >= 8 && buckets.red === 0)
			heads.push(
				"no reds in 8+ people is below the low end of his range, which sits in companies with real processes, so check the sorting is not soft",
			);
		if (country === "czechia" && (buckets.red || buckets.orange)) {
			heads.push(
				"in Czechia, notice for poor results needs a written request to fix them in the last 12 months first (§ 52 f), notice runs at least 1 month (§ 51), and an agreement under § 49 is the cleanest end. This is not legal advice, so check with an employment lawyer",
			);
		}

		const missing: [string, string][] = [];
		if (why === undefined || materials === undefined || hack === undefined)
			missing.push([
				"why_communicated, materials_ready, hackathon_run",
				"they decide whether the oranges have had fair support",
			]);

		return {
			report: sections([
				verdict,
				moves.join("\n"),
				heads.length ? `Heads-up: ${heads.join("; ")}.` : false,
				"Where this sits: across 7 companies and 72 teams Marian saw 10 to 35% of people end up red. Sorting here uses behaviours you report, and a rule of this tool: two or more red signs, or arguing the KPIs, is red; one other sign is orange on watch.",
				"The decision stays with you as the manager. HR and employment law come first, and this is not legal advice.",
				askUser(missing),
				buckets.red
					? next(
							"decide_fire_fix_or_invest",
							{ toxic: true },
							"one case at a time, for the exit steps and how to tell the team.",
						)
					: next(
							"plan_ai_transformation",
							null,
							"to put these people on the company ladder and plan the next six months.",
						),
			]),
			data: {
				counts: { ...buckets },
				red_share_pct: redShare,
			},
		};
	},
};
