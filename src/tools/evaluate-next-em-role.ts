/**
 * evaluate_next_em_role: Marian's 10 questions, scored against one concrete role.
 *
 * Source: /blog/engineering-management-role-checklist/ (mc-web
 * src/content/blog/engineering-management-role-checklist.mdx). The post is a self-assessment
 * to finish before opening a job board; it has no employer red-flag list. This tool pairs the
 * person's answer with the role's attribute for the five fit questions (coding vs leading,
 * product vs project, remote vs hybrid vs on-site, company stage, international), and checks
 * the five readiness questions (reason to leave, direction, one-minute story, 90-day plan,
 * "same feeling tomorrow morning"). The pairing and the verdict thresholds are this tool's
 * rules, applied to the post's questions; the questions and their wording are the post's.
 */

import { z } from "zod";
import { askUser, bool, FREE, next, postPath, sections, type ToolModule } from "./shared";

const SLUG = "engineering-management-role-checklist";
const REASONS = [
	"had-enough",
	"misalignment",
	"burnout",
	"blocked-growth",
	"pulled-toward-something",
] as const;
const NEXT_STEPS = [
	"director",
	"cto",
	"ceo",
	"product-leader",
	"staff-engineer",
	"unsure",
] as const;
const MODES = ["hands-on-technical", "org-builder"] as const;
const FOCUS = ["product", "project"] as const;
const SETUPS = ["remote", "hybrid", "on-site"] as const;
const STAGES = ["startup", "scaleup", "enterprise"] as const;

type Fit = "match" | "mismatch" | "unknown";
const pair = (mine: string | undefined, role: string | undefined): Fit =>
	mine === undefined || role === undefined ? "unknown" : mine === role ? "match" : "mismatch";

const ASK: Record<string, string> = {
	mode: "How much hands-on coding do you expect from this manager, and how much org building? Some companies want technical leads, others want org builders.",
	focus: "Does this team own and evolve a product, or deliver initiatives and move on? Product roles run on impact and iteration, project roles on delivery.",
	setup: "What is the working setup (remote, hybrid, on-site) and the rhythm and culture that comes with it?",
	stage: "At this stage, what do you need from this manager? Startups want adaptable generalists who lead while doing, scaleups want people who stabilise and grow, enterprises want people who handle complexity and systems.",
	international:
		"How international is the team, and is English-first work or relocation part of the role?",
};

/** Below this many answers a "Go" is noise (tester got "1 of 1", 2026-12-20). */
const MIN_ANSWERED = 5;

export const evaluateNextEmRole: ToolModule = {
	service: {
		id: "evaluate_next_em_role",
		title: "Should I take this engineering manager job?",
		description:
			"Scores Marian's 10 questions for finding the right engineering management role against one concrete role: why you want to leave, where you want to go, coding vs leading, product vs project, work setup, company stage, international scope, your one-minute differentiator, your 90-day plan, and whether you will feel the same tomorrow morning. Returns a verdict (go, sign only if answered, not ready to apply, wait, do not sign), the red flags, and the questions to ask before you sign. Computed from your inputs, no model call.",
		tags: ["career", "engineering-management", "job-search", "decision"],
		examples: [
			"Should I take this engineering manager offer at a startup?",
			"I'm burned out as an EM. Is it time to move or should I wait?",
			"What should I ask before signing an engineering management job?",
		],
		question: "Should I take this EM job?",
		summary:
			"Scores the 10 role-fit questions against one role into a verdict, red flags, and the questions to ask before signing",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG),
		inputSchema: {
			reason_to_leave: z
				.enum(REASONS)
				.describe(
					"Honest reason you want to move. had-enough is emotion, not a signal. pulled-toward-something means a step toward a goal.",
				),
			next_step: z
				.enum(NEXT_STEPS)
				.optional()
				.describe(
					"Where you want to go next: director, cto, ceo, product-leader, staff-engineer or unsure.",
				),
			role_moves_me_toward_next_step: z
				.boolean()
				.optional()
				.describe("Does this role move you toward that next step?"),
			my_mode: z
				.enum(MODES)
				.optional()
				.describe("What energises you: hands-on-technical or org-builder."),
			role_mode: z
				.enum(MODES)
				.optional()
				.describe("What the company expects from this manager."),
			my_focus: z
				.enum(FOCUS)
				.optional()
				.describe("Do you prefer owning a product or delivering projects?"),
			role_focus: z
				.enum(FOCUS)
				.optional()
				.describe("Is the role product-led or project-led?"),
			my_setup: z.enum(SETUPS).optional().describe("Where you work best."),
			role_setup: z.enum(SETUPS).optional().describe("The role's working setup."),
			my_company_type: z
				.enum(STAGES)
				.optional()
				.describe("Where you thrive: startup, scaleup or enterprise."),
			role_company_type: z.enum(STAGES).optional().describe("The company's stage."),
			open_to_international: z
				.boolean()
				.optional()
				.describe("Are you open to international teams or relocation?"),
			role_is_international: z
				.boolean()
				.optional()
				.describe("Does the role involve international teams or relocation?"),
			have_one_minute_story: z
				.boolean()
				.optional()
				.describe(
					"Do you have a one-minute version of what makes you better than other managers, with something real in it?",
				),
			have_90_day_plan: z
				.boolean()
				.optional()
				.describe("Can you say what success looks like in your first 90 days?"),
			still_sure_tomorrow: z
				.boolean()
				.optional()
				.describe(
					"If you wake up tomorrow morning, will you feel the same way about leaving?",
				),
		},
	},

	handler: (a) => {
		const reason = a.reason_to_leave as (typeof REASONS)[number];
		const step = a.next_step as (typeof NEXT_STEPS)[number] | undefined;
		const toward = bool(a.role_moves_me_toward_next_step);
		const story = bool(a.have_one_minute_story);
		const plan = bool(a.have_90_day_plan);
		const sure = bool(a.still_sure_tomorrow);

		const fits: Record<string, Fit> = {
			mode: pair(a.my_mode as string | undefined, a.role_mode as string | undefined),
			focus: pair(a.my_focus as string | undefined, a.role_focus as string | undefined),
			setup: pair(a.my_setup as string | undefined, a.role_setup as string | undefined),
			stage: pair(
				a.my_company_type as string | undefined,
				a.role_company_type as string | undefined,
			),
			international:
				bool(a.open_to_international) === undefined ||
				bool(a.role_is_international) === undefined
					? "unknown"
					: bool(a.role_is_international) && !bool(a.open_to_international)
						? "mismatch"
						: "match",
		};
		const mismatches = Object.keys(fits).filter((k) => fits[k] === "mismatch");
		const unknowns = Object.keys(fits).filter((k) => fits[k] === "unknown");

		const flags: string[] = [];
		if (reason === "had-enough")
			flags.push('"I\'ve had enough" is emotion talking, not a signal to move');
		if (step === "unsure")
			flags.push(
				"you don't know where you are headed, so you will say yes to the wrong things",
			);
		if (step && step !== "unsure" && toward === false)
			flags.push(`the role does not move you toward ${step.replace("-", " ")}`);
		for (const m of mismatches)
			flags.push(
				`${m === "mode" ? "coding vs leading" : m === "focus" ? "product vs project" : m === "stage" ? "company stage" : m} mismatch`,
			);

		// Score the ten questions that have an answer.
		const scored: boolean[] = [reason !== "had-enough"];
		if (step !== undefined) scored.push(step !== "unsure" && toward !== false);
		for (const k of Object.keys(fits))
			if (fits[k] !== "unknown") scored.push(fits[k] === "match");
		for (const v of [story, plan, sure]) if (v !== undefined) scored.push(v);
		const good = scored.filter(Boolean).length;

		const prep: string[] = [];
		if (story === false)
			prep.push(
				'a one-minute story with something real in it (scaled a team from 5 to 50, built a platform, turned around a toxic org), not "hardworking"',
			);
		if (plan === false)
			prep.push(
				"what you will deliver in your first 90 days, plus your ideal timeline for signing and starting",
			);

		let verdict: string;
		let key: string;
		if (sure !== false && reason !== "had-enough" && mismatches.length === 0 && scored.length < MIN_ANSWERED) {
			key = "not-enough";
			verdict = `No verdict yet: ${scored.length} of 10 questions ${scored.length === 1 ? "has" : "have"} an answer. Ask for the facts below first, or give your own view without calling it a score.`;
		} else if (sure === false || reason === "had-enough") {
			key = "wait";
			verdict =
				'Wait. If you are not sure you will feel the same way tomorrow morning, or the only reason is "I\'ve had enough", do not move yet.';
		} else if (mismatches.length >= 2) {
			key = "do-not-sign";
			verdict = `Do not sign this role. ${mismatches.length} of the fit questions point the wrong way, and fit is what the 10 questions test.`;
		} else if (mismatches.length === 1) {
			key = "sign-if-answered";
			verdict =
				"Sign only if the mismatch below gets a good answer in writing. One mismatch can be fine, an unasked one is not.";
		} else if (prep.length) {
			key = "prepare";
			verdict = "Right kind of role, not ready to apply. Close the preparation gaps first.";
		} else {
			key = "go";
			verdict = unknowns.length
				? "Go, with the open questions below answered before you sign."
				: "Go. Every answered question points the right way.";
		}

		const asks = [...mismatches, ...unknowns].map((k) => ASK[k]);
		const missing: [string, string][] = [];
		if (unknowns.length)
			missing.push([
				`my_* and role_* fields for ${unknowns.join(", ")}`,
				"unanswered role attributes become questions to ask the employer",
			]);
		if (sure === undefined) missing.push(["still_sure_tomorrow", "if the answer is no, wait"]);

		const tail =
			key === "wait"
				? next(
						"evaluate_next_em_role",
						null,
						"again tomorrow with still_sure_tomorrow filled in.",
					)
				: key === "do-not-sign"
					? next(
							"get_first_time_manager_guidance",
							null,
							"if the real gap is what you want from management.",
						)
					: next(
							"plan_new_team_first_90_days",
							null,
							"to turn question 9 into a plan you bring to the interview, before anyone asks for one.",
						);

		return {
			report: sections([
				verdict,
				key !== "not-enough" && `Score: ${good} of ${scored.length} answered questions point the right way.`,
				flags.length ? `Red flags: ${flags.join("; ")}.` : false,
				asks.length
					? `Ask before you sign:\n${asks.map((q) => `- ${q}`).join("\n")}`
					: false,
				prep.length ? `Prepare before you apply: ${prep.join("; ")}.` : false,
				askUser(missing),
				"Not covered: pay, company health and the quality of your future manager. The 10 questions test fit, so check those separately.",
				tail,
			]),
			data: { verdict: key, score: good, answered: scored.length },
		};
	},
};
