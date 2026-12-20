// Coaching cost estimator — mirrors the live tool at marian.coach/coaching-cost-calculator/.
// Anchors: ICF Global Coaching Study 2025 (234 USD/hr global avg, 297 NA, ~293 WE),
// Tandem Coach 2026 credential bands (ACC 150-300, PCC 300-600, MCC 500-1000 USD),
// Leaders Adapt 2026 (CEO-only specialists 1,500-3,000+ USD),
// Czech market survey 2026 (managers 120-245 EUR, C-level 180-330 EUR).

export const CC_TYPES = ["executive", "leadership", "engineering-leadership", "career", "life"] as const;
export const CC_ROLES = ["ic", "em", "director", "vp", "founder"] as const;
export const CC_TERRITORIES = ["us", "uk", "western-europe", "cee", "online"] as const;
export const CC_COACH_LEVELS = ["certified", "experienced", "top-tier", "practitioner-mentor"] as const;
export const CC_SCOPES = ["single-session", "monthly", "quarter", "half-year"] as const;

type CcType = (typeof CC_TYPES)[number];
type CcRole = (typeof CC_ROLES)[number];
type CcTerritory = (typeof CC_TERRITORIES)[number];
type CcCoachLevel = (typeof CC_COACH_LEVELS)[number];
type CcScope = (typeof CC_SCOPES)[number];

const COACH_BANDS: Record<CcCoachLevel, { lo: number; hi: number; label: string }> = {
	certified: { lo: 150, hi: 300, label: "Certified, early career (ICF ACC level)" },
	experienced: { lo: 300, hi: 600, label: "Experienced (ICF PCC, 10+ yrs)" },
	"top-tier": { lo: 500, hi: 1000, label: "Top tier (MCC / C-suite specialist)" },
	"practitioner-mentor": { lo: 250, hi: 500, label: "Practitioner-mentor (held the role)" },
};

const TERRITORY: Record<CcTerritory, { mult: number; cur: string; label: string }> = {
	us: { mult: 1.0, cur: "USD", label: "United States" },
	uk: { mult: 0.7, cur: "GBP", label: "United Kingdom" },
	"western-europe": { mult: 0.8, cur: "EUR", label: "Western Europe" },
	cee: { mult: 0.45, cur: "EUR", label: "Central & Eastern Europe" },
	online: { mult: 0.75, cur: "EUR", label: "Online / anywhere" },
};

const ROLE_MULT: Record<CcRole, number> = { ic: 0.85, em: 0.95, director: 1.0, vp: 1.15, founder: 1.3 };
const ROLE_LABEL: Record<CcRole, string> = {
	ic: "IC / Senior engineer",
	em: "Team Lead / EM",
	director: "Director / Head of",
	vp: "VP / CTO",
	founder: "Founder / CEO",
};

const TYPE_MULT: Record<CcType, number> = {
	executive: 1.1,
	leadership: 1.0,
	"engineering-leadership": 1.05,
	career: 0.7,
	life: 0.55,
};
const TYPE_LABEL: Record<CcType, string> = {
	executive: "Executive coaching",
	leadership: "Leadership coaching",
	"engineering-leadership": "Engineering leadership mentoring",
	career: "Career coaching",
	life: "Life coaching",
};

const SCOPE: Record<CcScope, { sessions: number; discount: number; label: string }> = {
	"single-session": { sessions: 1, discount: 1.0, label: "Single session" },
	monthly: { sessions: 2, discount: 0.95, label: "Monthly (2 sessions/mo)" },
	quarter: { sessions: 6, discount: 0.85, label: "One quarter (6 sessions)" },
	"half-year": { sessions: 12, discount: 0.8, label: "6 months (12 sessions)" },
};

const round10 = (n: number) => Math.round(n / 10) * 10;

// Public prices at marian.coach (_mentoring/offers/catalog.yaml: first-quarter, ai_coach_seat). A pack holds six
// sessions a quarter and includes the AI coach for one person.
export const PACK_EUR = 1975;
export const AI_SEAT_EUR = 32;

/** A team for one quarter: everyone face to face, against an AI coach plus a shared pool of sessions. */
export function teamCost(leaders: number, humanSharePct: number): string {
	const eur = (n: number) => `${n.toLocaleString("en-US")} EUR`;
	const packs = Math.min(leaders, Math.max(1, Math.ceil(Math.ceil((leaders * 6 * humanSharePct) / 100) / 6)));
	const all = leaders * PACK_EUR;
	const mixed = packs * PACK_EUR + (leaders - packs) * AI_SEAT_EUR * 3;
	return [
		`A team of ${leaders} for one quarter at marian.coach public prices, excl. VAT:`,
		`- All face to face: ${leaders} packs of 6 sessions, ${eur(all)}`,
		`- AI coach for everyday questions plus a shared pool of ${packs * 6} sessions: ${packs} packs + ${leaders - packs} AI coach seats at ${AI_SEAT_EUR} EUR a month, ${eur(mixed)}`,
		`- Difference: ${eur(all - mixed)} (${Math.round((100 * (all - mixed)) / all)}%)`,
		`It assumes ${humanSharePct}% of the questions need a person. 30% is Marian's own estimate from practice, not a measured share; raise it for teams in a crisis or a reorg.`,
	].join("\n");
}

export function estimateCoachingCost(input: {
	coaching_type: CcType;
	client_role: CcRole;
	territory: CcTerritory;
	coach_seniority: CcCoachLevel;
	scope?: CcScope;
	team_size?: number;
	human_share_pct?: number;
}): string {
	const band = COACH_BANDS[input.coach_seniority];
	const t = TERRITORY[input.territory];
	const scope = SCOPE[input.scope ?? "single-session"];
	const m = t.mult * ROLE_MULT[input.client_role] * TYPE_MULT[input.coaching_type];
	const perLo = round10(band.lo * m * scope.discount);
	const perHi = round10(band.hi * m * scope.discount);

	const lines = [
		`Fair coaching rate estimate`,
		``,
		`- Coaching type: ${TYPE_LABEL[input.coaching_type]}`,
		`- Client role: ${ROLE_LABEL[input.client_role]}`,
		`- Coach territory: ${t.label}`,
		`- Coach seniority: ${band.label}`,
		`- Engagement: ${scope.label}`,
		``,
		`Fair range per 60-minute session: ${perLo.toLocaleString("en-US")} – ${perHi.toLocaleString("en-US")} ${t.cur}`,
	];
	if (scope.sessions > 1) {
		const totalLabel = input.scope === "monthly" ? "Per month (2 sessions)" : `${scope.label} total`;
		lines.push(
			`${totalLabel}: ${(perLo * scope.sessions).toLocaleString("en-US")} – ${(perHi * scope.sessions).toLocaleString("en-US")} ${t.cur}`,
		);
		lines.push(
			`Commitment discount applied: multi-session engagements run ${Math.round((1 - scope.discount) * 100)}% under the one-off rate.`,
		);
	}

	lines.push(
		``,
		`How to read it: below this range the coach is usually not the seniority claimed; above it you are paying brand or agency margin, not a different service.`,
	);
	if (input.coach_seniority === "top-tier" && input.client_role === "founder") {
		lines.push(
			`Note: CEO-only specialists quote 1,500–3,000+ USD/hr. That market exists, but outcomes do not scale with the scarcity branding.`,
		);
	}
	if (input.coaching_type === "engineering-leadership" && input.coach_seniority !== "practitioner-mentor") {
		lines.push(
			`Note: for engineering leadership, ICF credentials are silent on whether the coach ever ran an eng org — compare against the practitioner-mentor band (250–500 USD baseline) before paying credential rates.`,
		);
	}

	lines.push(
		``,
		`Sources: ICF Global Coaching Study 2025 (234 USD/hr global avg, 297 NA), Tandem Coach 2026 credential bands, Czech market survey 2026 (CEE managers 120–245 EUR, C-level 180–330 EUR).`,
		`One public reference point: engineering leadership mentoring at marian.coach runs 395 EUR per session; a quarter is 6 sessions for 1,975 EUR (5 paid + 1 free), 329 EUR effective, same rate company-sponsored.`,
	);

	if (input.team_size) lines.push(``, teamCost(input.team_size, input.human_share_pct ?? 30));

	return lines.join("\n");
}
