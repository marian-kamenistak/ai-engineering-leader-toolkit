/**
 * assess_engineering_manager: the 27-question self-assessment at
 * https://www.marian.coach/engineering-manager-assessment/ as a tool.
 *
 * Content and scoring live in ../em-assessment.ts, mirrored by hand from the web page.
 *
 * Input choice: answers are keyed by question id (oo1..se3). A value is either the letter of the
 * option as this tool listed it (a-d, in the page's mixed order, so the person never sees a score)
 * or the score 1-4. Letters and numbers cannot be confused with each other.
 */

import { z } from "zod";
import {
	BAND_NAMES,
	DAY_90_NOTE,
	DIMENSIONS,
	EM_ASSESSMENT_PATH,
	FAIR_USE,
	HELD_NOTE,
	LEVELS,
	MID_FROM,
	PLAN_PHASES,
	PLAYBOOK_BASE,
	SENIOR_FROM,
	type BandKey,
	type Dimension,
} from "../em-assessment";
import { bullets, FREE, next, sections, str, type ToolModule } from "./shared";

const AREA_KEYS = DIMENSIONS.map((d) => d.key) as [string, ...string[]];
const LETTERS = ["a", "b", "c", "d"];
const TOTAL = DIMENSIONS.reduce((n, d) => n + d.questions.length, 0);
const PAGE_URL = `https://www.marian.coach${EM_ASSESSMENT_PATH}?ref=mcp`;

/** The order of answers is mixed, the same way as on the web page (same formula). */
function order(di: number, qi: number): number[] {
	const orders = [[2, 0, 3, 1], [1, 3, 0, 2], [3, 1, 2, 0], [0, 2, 1, 3]];
	return orders[(di + qi * 2 + di * qi) % 4]!;
}

/** The score behind one submitted value, or undefined when it is neither a-d nor 1-4. */
function scoreOf(value: unknown, di: number, qi: number): number | undefined {
	const s = String(value).trim().toLowerCase();
	const position = LETTERS.indexOf(s);
	if (position >= 0) return DIMENSIONS[di]!.questions[qi]!.options[order(di, qi)[position]!]!.score;
	return ["1", "2", "3", "4"].includes(s) ? Number(s) : undefined;
}

const band = (v: number): BandKey => (v < MID_FROM ? "junior" : v < SENIOR_FROM ? "mid" : "senior");
const round1 = (v: number) => Math.round(v * 10) / 10;

interface AreaResult {
	dm: Dimension;
	s: number;
	band: BandKey;
}

/** Same arithmetic as score() in mc-web src/lib/em-assessment.ts. Expects all 27 scores. */
function score(scores: Record<string, number>) {
	const dims: AreaResult[] = DIMENSIONS.map((dm) => {
		const s = round1(dm.questions.reduce((x, q) => x + scores[q.id]!, 0) / dm.questions.length);
		return { dm, s, band: band(s) };
	});
	const overall = round1(dims.reduce((x, d) => x + d.s, 0) / dims.length);
	let lvl = band(overall);
	let held = false;
	if (lvl === "senior" && dims.some((d) => d.band === "junior")) {
		lvl = "mid";
		held = true;
	}
	// Stable sort: ties keep the page's area order, as on the web.
	const ranked = [...dims].sort((a, b) => b.s - a.s);
	return { overall, lvl, held, ranked };
}

function areaText(dm: Dimension): string {
	const di = DIMENSIONS.indexOf(dm);
	const questions = dm.questions.map((q, qi) => {
		const options = order(di, qi).map((oi, pos) => `  ${LETTERS[pos]}) ${q.options[oi]!.text}`);
		return [`${q.id}. ${q.text}`, ...options].join("\n");
	});
	return [`## ${dm.name} (area="${dm.key}")`, ...questions].join("\n");
}

const HOW_TO_ASK =
	'Ask the user one area (3 questions) at a time, with the options as written. Each answer is what they did the last time this happened, not what they would like to do. Keep every answer, then call this tool once with answers = { "oo1": "b", "oo2": "d", ... } for all 27 ids: the letter of the chosen option (or its score 1-4 if you already have scores).';

function result(scores: Record<string, number>) {
	const { overall, lvl, held, ranked } = score(scores);
	const top = ranked.slice(0, 3);
	const low = ranked.slice(-3).reverse();
	const f = (x: number) => x.toFixed(1);
	const line = (d: AreaResult) => `${d.dm.name} ${f(d.s)} (${BAND_NAMES[d.band]})`;
	const [l1, l2, l3] = low as [AreaResult, AreaResult, AreaResult];
	const plan = PLAN_PHASES.map((title, ph) => {
		const steps = [l1.dm.plan[ph]!, l2.dm.plan[ph]!, ...(ph === 0 ? [l3.dm.plan[0]] : [])];
		return `${title}\n${bullets(steps)}`;
	});

	const follow =
		l1.dm.key === "pe"
			? next("plan_performance_review", null, "if a review or a performance case is coming up.")
			: l1.dm.key === "in"
				? next("plan_influence_pitch", null, "with the one request you want a yes for.")
				: next(
						"search_marian_blog",
						{ query: l1.dm.name },
						"for more on the weakest area.",
					);

	return {
		report: sections([
			`${LEVELS[lvl].name}: overall ${f(overall)} of 4.0.`,
			`${LEVELS[lvl].text}${held ? ` ${HELD_NOTE}` : ""}`,
			`Areas, strongest first: ${ranked.map(line).join("; ")}.`,
			`Three strengths:\n${bullets(top.map((d) => `${d.dm.name}: ${d.dm.strong}`))}`,
			`Three gaps:\n${bullets(low.map((d) => `${d.dm.name}: ${d.dm.gap} Playbook: ${PLAYBOOK_BASE}${d.dm.post}/?ref=mcp`))}`,
			`The first 90 days. Two areas, not nine: ${l1.dm.name} and ${l2.dm.name}. Plus one habit from ${l3.dm.name.toLowerCase()}.`,
			...plan,
			`${DAY_90_NOTE} The same assessment on the web: ${PAGE_URL}`,
			FAIR_USE,
			follow,
		]),
		data: {
			level: lvl,
			overall,
			held_at_mid: held,
			areas: Object.fromEntries(ranked.map((d) => [d.dm.key, d.s])),
		},
	};
}

export const assessEngineeringManager: ToolModule = {
	service: {
		id: "assess_engineering_manager",
		title: "Engineering manager self-assessment",
		description: `A self-assessment of your own soft skills as an engineering manager: 27 situation questions in 9 areas (1:1s, feedback, coaching, delegation, performance, team clarity, influence, change and AI, self-management). Without answers it returns the questions, all at once or one area at a time. With all 27 answers it returns your level (junior, mid or senior), nine area scores, three strengths, three gaps and a 90-day plan. It is for the person answering, not for rating someone else. ${FAIR_USE}`,
		tags: ["career", "engineering-management", "assessment", "self-assessment"],
		examples: [
			"How good am I as an engineering manager?",
			"Am I a junior, mid or senior engineering manager?",
			"Give me the engineering manager self-assessment, one area at a time.",
		],
		question: "Where do I stand as an engineering manager?",
		summary:
			"27-question self-assessment across 9 areas; level (junior / mid / senior), three strengths, three gaps and a 90-day plan",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: EM_ASSESSMENT_PATH,
		inputSchema: {
			answers: z
				.record(z.string(), z.union([z.string(), z.number()]))
				.optional()
				.describe(
					"Your answers keyed by question id (oo1 to se3, 27 in total). Each value is the letter of the chosen option as listed (a, b, c or d) or its score (1 to 4). Omit to receive the questions first.",
				),
			area: z
				.enum(AREA_KEYS)
				.optional()
				.describe(
					`Return the three questions of one area only: ${DIMENSIONS.map((d) => `${d.key} = ${d.name}`).join(", ")}. Ignored once all 27 answers are sent.`,
				),
		},
	},

	handler: (a) => {
		const given = Object.fromEntries(
			Object.entries((a.answers ?? {}) as Record<string, unknown>).map(([k, v]) => [
				k.trim().toLowerCase(),
				v,
			]),
		);
		const scores: Record<string, number> = {};
		const invalid: string[] = [];
		DIMENSIONS.forEach((dm, di) =>
			dm.questions.forEach((q, qi) => {
				if (!(q.id in given)) return;
				const s = scoreOf(given[q.id], di, qi);
				if (s === undefined) invalid.push(q.id);
				else scores[q.id] = s;
			}),
		);
		const ids = DIMENSIONS.flatMap((d) => d.questions.map((q) => q.id));
		const unknown = Object.keys(given).filter((k) => !ids.includes(k));
		const missing = ids.filter((id) => !(id in scores) && !invalid.includes(id));

		if (missing.length === 0 && invalid.length === 0 && unknown.length === 0) return result(scores);

		const area = str(a.area);
		const shown = area ? DIMENSIONS.filter((d) => d.key === area) : DIMENSIONS;
		const answered = Object.keys(given).length > 0;

		if (answered) {
			return {
				report: sections([
					`No level yet. Usable answers: ${Object.keys(scores).length} of ${TOTAL}.`,
					missing.length > 0 && `Missing: ${missing.join(", ")}.`,
					invalid.length > 0 && `Not a-d or 1-4: ${invalid.join(", ")}.`,
					unknown.length > 0 && `Unknown question ids: ${unknown.join(", ")}.`,
					area && shown.map(areaText).join("\n\n"),
					"Send every answer again in one call, the earlier ones too: nothing is stored between calls.",
					next(
						"assess_engineering_manager",
						area ? null : { area: DIMENSIONS.find((d) => d.questions.some((q) => !(q.id in scores)))?.key ?? AREA_KEYS[0] },
						area ? "again with all 27 answers." : "to read the questions of the first unfinished area.",
					),
				]),
			};
		}

		return {
			report: sections([
				`Engineering manager self-assessment: ${TOTAL} questions in ${DIMENSIONS.length} areas, about 8 minutes, for your own role. No level until all are answered.`,
				HOW_TO_ASK,
				!area && `One area at a time: area = ${AREA_KEYS.join(", ")}.`,
				...shown.map(areaText),
				FAIR_USE,
				next(
					"assess_engineering_manager",
					null,
					"with all 27 answers once the user has given them.",
				),
			]),
		};
	},
};
