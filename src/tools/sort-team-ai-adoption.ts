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

const list = (names: string[]) =>
	names.length > 12
		? `${names.slice(0, 12).join(", ")} and ${names.length - 12} more`
		: names.join(", ");

export const sortTeamAiAdoption: ToolModule = {
	service: {
		id: "sort_team_ai_adoption",
		title: "Sort your team on AI adoption: green, orange, red",
		description:
			"Sorts people into Marian's AI-resistance semaphore by behaviour, not skill: green (takes the tools and delivers), orange (not there yet), red (the behaviour is the problem), and skeptics (argue in the room, worth keeping). Give each person's observed behaviours from his 10 red signs. Returns the counts, the share of red against the 10-35% he saw across 72 teams, and one move per colour: support first, then a 3-month trial with firm KPIs, and a fast written exit for reds. Computed from your inputs, no model call.",
		tags: ["ai-adoption", "team", "resistance", "change-management", "ai-transformation"],
		examples: [
			"Who on my team resists AI, and what do I do about it?",
			"Two engineers keep slowing our AI rollout in the corridor. Are they red?",
			"Should I fire employees who refuse to use AI?",
		],
		question: "Who on my team resists AI, and what do I do?",
		summary:
			"Sorts people into green / orange / red by behaviour (10 red signs), with one move per colour",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG),
		inputSchema: {
			people: z
				.record(z.string(), z.array(z.enum(TAGS)))
				.describe(
					`One entry per person: a name (or initials) mapped to the behaviours you have actually seen. Red signs: ${RED_SIGNS.join(", ")}. Other tags: uses-tools-and-delivers (green), not-there-yet (orange), argues-openly (skeptic). Example: {"Ana": ["uses-tools-and-delivers"], "Bo": ["rumors", "yes-in-meeting-no-after"]}.`,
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
		const people = a.people as Record<string, (typeof TAGS)[number][]>;
		const names = Object.keys(people);
		const buckets: Record<Colour, string[]> = {
			green: [],
			orange: [],
			red: [],
			skeptic: [],
			unsorted: [],
		};
		const watch: string[] = [];

		for (const name of names) {
			const tags = people[name];
			const signs = tags.filter((t): t is (typeof RED_SIGNS)[number] =>
				(RED_SIGNS as readonly string[]).includes(t),
			);
			if (signs.length >= 2 || signs.includes("arguing-the-kpis")) {
				buckets.red.push(name);
			} else if (signs.length === 1) {
				buckets.orange.push(name);
				watch.push(`${name} (${SIGN_TEXT[signs[0]]})`);
			} else if (tags.includes("argues-openly")) {
				buckets.skeptic.push(name);
			} else if (tags.includes("not-there-yet")) {
				buckets.orange.push(name);
			} else if (tags.includes("uses-tools-and-delivers")) {
				buckets.green.push(name);
			} else {
				buckets.unsorted.push(name);
			}
		}

		const total = names.length;
		const redShare = Math.round((buckets.red.length / total) * 100);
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
			.filter((c) => buckets[c].length)
			.map((c) => `${buckets[c].length} ${c}`)
			.join(", ");

		const verdict = buckets.red.length
			? `${buckets.red.length} of ${total} red (${redShare}%), plus ${counts || "nobody else to sort"}. Support the oranges first, then move on the reds, fast and in writing.`
			: buckets.orange.length
				? `No reds. ${counts} out of ${total}. The oranges are the work: support, then a 3-month trial with firm KPIs.`
				: `No reds and no oranges: ${counts} out of ${total}. Nothing to act on yet, so recheck after the next rollout step.`;

		const moves: string[] = [];
		if (buckets.red.length) {
			moves.push(
				`- Red (${list(buckets.red)}): the behaviour is the problem, so the exit is about behaviour. Write the behaviour down against the red signs, with examples. Once it is red, move fast: toxic exposure is cumulative. Prefer a written agreement that ends the contract on a day you both choose. Tell the team the same day: one sentence on why, one on what changes, who owns the work now. Harvard Business School, 58,542 workers: avoiding one toxic worker saved $12,489 in turnover cost, against $5,303 gained from a top-1% performer.`,
			);
		}
		if (buckets.orange.length) {
			moves.push(
				`- Orange (${list(buckets.orange)}): one honest chance, in writing. A 3-month trial with support and firm KPIs as the definition of success.${watch.length ? ` On watch for one red sign: ${watch.join("; ")}.` : ""}`,
			);
		}
		if (buckets.skeptic.length) {
			moves.push(
				`- Skeptics (${list(buckets.skeptic)}): keep them close, they are smart. A skeptic argues in the room, a red argues in the corridor.`,
			);
		}
		if (buckets.green.length)
			moves.push(`- Green (${list(buckets.green)}): nothing to fix. Use them as champions.`);
		if (buckets.unsorted.length)
			moves.push(
				`- Unsorted (${list(buckets.unsorted)}): no behaviour given, so no colour. Observe first.`,
			);

		const heads: string[] = [];
		if (buckets.orange.length && supportGaps.length) {
			heads.push(
				`support comes before any exit and these are not done yet: ${supportGaps.join("; ")}. Part of orange is a leadership gap`,
			);
		}
		if (total >= 8 && redShare > 35)
			heads.push(
				`${redShare}% red is above the 10-35% range Marian saw, so re-check the sorting against dated examples before acting`,
			);
		if (total >= 8 && buckets.red.length === 0)
			heads.push(
				"no reds in 8+ people is below the low end of his range, which sits in companies with real processes, so check the sorting is not soft",
			);
		if (country === "czechia" && (buckets.red.length || buckets.orange.length)) {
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
				askUser(missing),
				buckets.red.length
					? next(
							"decide_fire_fix_or_invest",
							{ toxic: true },
							"for each red, for the exit steps and how to tell the team.",
						)
					: next(
							"plan_ai_transformation",
							null,
							"to put these people on the company ladder and plan the next six months.",
						),
			]),
			data: {
				counts: Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, v.length])),
				red_share_pct: redShare,
			},
		};
	},
};
