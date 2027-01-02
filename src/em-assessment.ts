/**
 * Engineering manager self-assessment: questions, scoring bands and report texts.
 *
 * MIRRORED BY HAND from the live page https://www.marian.coach/engineering-manager-assessment/
 * (mc-web: src/data/em-assessment.ts for content, src/lib/em-assessment.ts for scoring,
 * src/lib/em-assessment-strings.ts for the report sentences; origin/master 4964be7b,
 * 2027-01-02). Copy is verbatim and approved: change it on the web first, then here.
 * English only.
 */
export const EM_ASSESSMENT_PATH = '/engineering-manager-assessment/';
export const PLAYBOOK_BASE = 'https://www.marian.coach/blog/';

export type BandKey = 'junior' | 'mid' | 'senior';
export interface Option { score: number; text: string }
export interface Question { id: string; text: string; options: Option[] }
export interface Dimension {
  key: string;
  name: string;
  /** Blog slug of the playbook under PLAYBOOK_BASE. */
  post: string;
  def: string;
  strong: string;
  blind: string;
  gap: string;
  /** Days 1-30, 31-60, 61-90. */
  plan: [string, string, string];
  questions: Question[];
}

/** Lower bound of each band on the 1.0-4.0 scale. Senior also needs every area at MID_FROM or higher. */
export const MID_FROM = 2.3;
export const SENIOR_FROM = 3.2;
export const BAND_NAMES: Record<BandKey, string> = { junior: 'Junior', mid: 'Mid', senior: 'Senior' };

export const LEVELS: Record<BandKey, { name: string; text: string }> = {
  junior: { name: "Junior engineering manager", text: "Delivery runs. The people part of the job is still mostly reaction: you act when something breaks. This is normal in the first year, and it is the fastest part to change." },
  mid: { name: "Mid-level engineering manager", text: "The basics work: 1:1s, feedback, delegation. The step to senior is doing them under pressure too, and getting results outside your own team." },
  senior: { name: "Senior engineering manager", text: "People hear hard things from you in time, work gets done without you, and your manager and peers know what your team delivers." },
};

export const DIMENSIONS: Dimension[] = [
  {
    key: "oo", name: "1:1s and trust", post: "one-on-ones",
    def: "Regular 1:1s that belong to the person, not to the status report.",
    strong: "Your people bring the real topics to you early. You hear about a problem while it is still cheap to fix.",
    blind: "Close relationships make it harder to say an unpleasant thing. Watch that trust does not turn into staying nice.",
    gap: "Without working 1:1s you learn about problems from the tracker or from a resignation letter.",
    plan: [
      "Book 60-minute 1:1s: bi-weekly with engineers, weekly with a new starter. Ask each person to own the invite and the agenda.",
      "Open with \"How can I help you?\". Talk less than half the time. Close with action items written down.",
      "Ask each person what changed in your 1:1s. Reschedule a 1:1, do not cancel it.",
    ],
    questions: [
      { id: "oo1", text: "Who sets the agenda of your 1:1s?", options: [
        { score: 1, text: "I do. We go through tickets and status." },
        { score: 2, text: "Mostly me, with some room for their topics at the end." },
        { score: 3, text: "They bring the topics. I listen more than I talk." },
        { score: 4, text: "They own the invite and the agenda. We close with action items and I ask how I can help." },
      ] },
      { id: "oo2", text: "A busy week. Three 1:1s collide with a release.", options: [
        { score: 1, text: "I cancel them. Delivery comes first." },
        { score: 2, text: "I cancel and promise to catch up next time." },
        { score: 3, text: "I keep them but cut them short." },
        { score: 4, text: "I move them to another day in the same week. I reschedule, I do not cancel." },
      ] },
      { id: "oo3", text: "A new engineer joins your team. What do your first sessions with them look like?", options: [
        { score: 1, text: "The onboarding checklist and access rights." },
        { score: 2, text: "A welcome chat, then regular 1:1s once they are productive." },
        { score: 3, text: "Weekly 1:1s from week one to see how they are doing." },
        { score: 4, text: "Weekly 1:1s for the first months. The first sessions are about them as a person, the mission and what success looks like." },
      ] },
    ],
  },
  {
    key: "fb", name: "Feedback and hard conversations", post: "senior-engineering-manager-or-out",
    def: "Saying the uncomfortable thing in time, with facts, and asking for the same in return.",
    strong: "People on your team know where they stand. Problems get named while they are small.",
    blind: "Fast, direct feedback can land as pressure. Check that praise is as specific as the criticism.",
    gap: "The whole team knows about the underperformer except that person. Your best people watch and draw their conclusion.",
    plan: [
      "List the hard conversations you owe. Have the oldest one this week: the fact, the date, your own part, one question.",
      "Give a hard conversation two weeks at most. Use \"I enjoyed seeing...\" and \"I was troubled to see...\".",
      "Ask your team for feedback on you. Pick one thing, change it, tell them what you changed.",
    ],
    questions: [
      { id: "fb1", text: "A strong engineer is rude in code reviews. Two people have complained.", options: [
        { score: 1, text: "I wait. They deliver, and it may pass." },
        { score: 2, text: "I remind the whole team about respectful reviews." },
        { score: 3, text: "I talk to them this week with one concrete example." },
        { score: 4, text: "I talk to them this week: the fact, the date, my own part, one question. We agree a change and I check it in two weeks." },
      ] },
      { id: "fb2", text: "How long does a hard conversation you owe someone usually wait?", options: [
        { score: 1, text: "Until the performance review." },
        { score: 2, text: "A month or more. I look for the right moment." },
        { score: 3, text: "Up to two weeks." },
        { score: 4, text: "Days. The person hears it from me before the rest of the team talks about it." },
      ] },
      { id: "fb3", text: "When did you last ask your team for feedback on you?", options: [
        { score: 1, text: "I have not. They would tell me if something was wrong." },
        { score: 2, text: "In the yearly survey." },
        { score: 3, text: "I ask in 1:1s a few times a year." },
        { score: 4, text: "I ask regularly, act on one thing and tell the team what I changed." },
      ] },
    ],
  },
  {
    key: "co", name: "Coaching and growing people", post: "manager-as-coach",
    def: "Keeping the thinking with the person, and giving each one a growth goal they chose.",
    strong: "Your people solve more without you each quarter. You are building your own replacement, which is how you get a bigger job.",
    blind: "Coaching is wrong when production is down or the person has no experience to draw on. Say which hat you wear.",
    gap: "If you answer each question yourself, you become the bottleneck and your engineers stop growing.",
    plan: [
      "Before you answer a question, ask: \"What is your proposal?\". Count how often you manage it in a week.",
      "Ask each person to propose 1 or 2 objectives for the next six months. Write them down together.",
      "Check the objectives monthly in the 1:1. Name one person who could run the team for two weeks without you.",
    ],
    questions: [
      { id: "co1", text: "An engineer asks you: \"How should I solve this?\"", options: [
        { score: 1, text: "I give the answer. It is faster." },
        { score: 2, text: "I explain how I would do it." },
        { score: 3, text: "I ask what options they see." },
        { score: 4, text: "I ask for their proposal first. In a production incident I decide. Otherwise the thinking stays with them." },
      ] },
      { id: "co2", text: "Development plans in your team:", options: [
        { score: 1, text: "We do not have them." },
        { score: 2, text: "An HR form, filled in once a year." },
        { score: 3, text: "People have goals and we look at them a few times a year." },
        { score: 4, text: "Each person proposes 1 or 2 objectives for six months. We check them monthly in the 1:1." },
      ] },
      { id: "co3", text: "A junior ships fast with AI tools but cannot explain the code.", options: [
        { score: 1, text: "Fine, as long as it works." },
        { score: 2, text: "I limit their use of AI." },
        { score: 3, text: "I ask them to walk me through the output before merge." },
        { score: 4, text: "I set up pairing and review habits that build their judgment, and we agree which work gets a deep review." },
      ] },
    ],
  },
  {
    key: "de", name: "Delegation and ownership", post: "delegation-for-managers",
    def: "Handing over the outcome, not the task list, and staying close without taking it back.",
    strong: "Work moves while you are in meetings or on holiday. Your team owns results, not tickets.",
    blind: "Handing over and disappearing is not delegation. Keep the short update rhythm, even with your strongest people.",
    gap: "You are the fastest pair of hands on the team and the slowest part of its system.",
    plan: [
      "Write down what you did last week that someone else could do about 70% as well. Hand over the first item with an outcome, a number and a date.",
      "Ask for a proposal, not a plan from you. Agree an update rhythm of 1 to 2 weeks. Keep at most two big initiatives per team.",
      "Let go of the most interesting ticket. Check how many hours of your week went into work only you can do.",
    ],
    questions: [
      { id: "de1", text: "An important initiative lands on your team.", options: [
        { score: 1, text: "I take it. I am the fastest." },
        { score: 2, text: "I split it into tasks and assign them." },
        { score: 3, text: "I give one person the outcome and the date." },
        { score: 4, text: "One named owner gets the outcome, the number and the date, and brings a proposal. We agree updates each 1 to 2 weeks." },
      ] },
      { id: "de2", text: "You see two flaws in the plan your engineer proposes.", options: [
        { score: 1, text: "I rewrite the plan." },
        { score: 2, text: "I tell them what to fix." },
        { score: 3, text: "I point at the weak areas and ask questions." },
        { score: 4, text: "I say I see two things that will not work and let them find them." },
      ] },
      { id: "de3", text: "How much of your week goes into work someone on your team could do?", options: [
        { score: 1, text: "Most of it. I still take the hardest tickets." },
        { score: 2, text: "About half." },
        { score: 3, text: "Some. I am handing things over." },
        { score: 4, text: "Little. If someone can do it about 70% as well as me, it is theirs." },
      ] },
    ],
  },
  {
    key: "pe", name: "Performance decisions", post: "3-performance-criteria-every-leader-needs",
    def: "Deciding between fire, fix and invest in time, with a written definition of success.",
    strong: "Your team sees that standards are real. Strong people stay because weak performance gets handled.",
    blind: "Quick decisions need a fair process behind them. Keep the written definition of success and the dates.",
    gap: "Hoping for change without acting costs you months, and most of your management time goes to one person.",
    plan: [
      "For each person, write in two lines what success looks like in this half-year. Spot the one case you have been avoiding.",
      "Run the three questions on that case: toxic, more than 60% of your time, or a fixable gap. For a fixable gap set 10 to 15 minute check-ins and a date.",
      "Decide by the date. Move reviews to monthly outcome check-ins so the half-year review holds no surprise.",
    ],
    questions: [
      { id: "pe1", text: "One person has been underperforming for two months.", options: [
        { score: 1, text: "I hope it improves and give them easier work." },
        { score: 2, text: "I cover the gap myself." },
        { score: 3, text: "I told them clearly and we agreed what to change." },
        { score: 4, text: "They have a written definition of success, short check-ins and a date. I know if this is a skills gap or a fit problem." },
      ] },
      { id: "pe2", text: "One person takes more than half of your management time.", options: [
        { score: 1, text: "That is the job." },
        { score: 2, text: "I keep investing. I do not give up on people." },
        { score: 3, text: "I set a time limit for improvement." },
        { score: 4, text: "I decide. Toxic means I act now. A fixable gap gets a plan and a date. Otherwise we part ways and I handle the exit myself." },
      ] },
      { id: "pe3", text: "Performance reviews in your team:", options: [
        { score: 1, text: "I fill in the form when HR asks." },
        { score: 2, text: "I write the review and present it." },
        { score: 3, text: "We review agreed goals, with examples." },
        { score: 4, text: "No surprises. We looked at outcomes monthly, so the review confirms what we both know and sets the next 1 or 2 objectives." },
      ] },
    ],
  },
  {
    key: "cl", name: "Team clarity and rhythm", post: "team-charter-guide",
    def: "A team that knows what it is here for, what done means and why each meeting exists.",
    strong: "New people get productive fast and decisions do not wait for you, because the rules are written and shared.",
    blind: "A charter written once and forgotten is decoration. Review it each quarter and use it in real decisions.",
    gap: "Without shared rules, each disagreement comes to you, and meetings fill the week with status.",
    plan: [
      "Ask three people on the team what the team is here for and what done means. Compare the answers.",
      "Write the team charter together in two 90-minute sessions. Open each regular meeting with its outcome.",
      "Cut or move to async one meeting that does not earn its slot. Put the first charter review in the calendar.",
    ],
    questions: [
      { id: "cl1", text: "Can your team say what \"done\" means and what the team is here for?", options: [
        { score: 1, text: "Done is merged. Goals come from the product manager." },
        { score: 2, text: "We have a definition of done somewhere." },
        { score: 3, text: "We agreed goals and working rules together." },
        { score: 4, text: "We wrote a team charter together, review it each quarter and use it in decisions." },
      ] },
      { id: "cl2", text: "Your regular meetings:", options: [
        { score: 1, text: "They grew over time. Many are status rounds." },
        { score: 2, text: "Standard ceremonies. I run most of them." },
        { score: 3, text: "Each meeting has a purpose and an owner." },
        { score: 4, text: "Each meeting opens with its outcome. I cut or move to async what does not earn its slot, and keep focus time free." },
      ] },
      { id: "cl3", text: "Leadership announces a decision your team will not like.", options: [
        { score: 1, text: "I forward the message." },
        { score: 2, text: "I tell the team I disagree too." },
        { score: 3, text: "I explain the why and what it means for us." },
        { score: 4, text: "I explain the why, collect concerns, take them upward and come back with answers." },
      ] },
    ],
  },
  {
    key: "in", name: "Influence: manager, peers, executives", post: "how-to-influence-my-manager",
    def: "Getting a yes outside your own team, in the currency the other side counts in.",
    strong: "Your team gets the people, time and priorities it needs, because you bring options with a return, not complaints.",
    blind: "Influence without delivery wears out fast. Keep the promises small enough to keep.",
    gap: "You can be right in the wrong currency. The team pays with dates it did not choose and requests that go nowhere.",
    plan: [
      "Take one open request to your manager and rewrite it: two options, best and worst case, return within 3 to 6 months.",
      "Talk to the key people one by one before the meeting. In the room, say \"let me come back with the analysis\" and return the next day.",
      "Move one level up on the influence ladder: come back with \"I fixed it, and this is the impact\".",
    ],
    questions: [
      { id: "in1", text: "You want your manager to approve something: a hire, a tool, time for tech debt.", options: [
        { score: 1, text: "I raise the problem again and again." },
        { score: 2, text: "I bring the problem with a solution." },
        { score: 3, text: "I bring a solution with data and a metric." },
        { score: 4, text: "Two options with a return in money within 3 to 6 months, and the key people already talked to one by one." },
      ] },
      { id: "in2", text: "Product wants a date you do not believe in.", options: [
        { score: 1, text: "I accept and push the team." },
        { score: 2, text: "I say no." },
        { score: 3, text: "I show the trade-offs in scope, date and people." },
        { score: 4, text: "I question the urgency first, then offer two options with best and worst case, and we agree a review point." },
      ] },
      { id: "in3", text: "An executive challenges your numbers in a meeting.", options: [
        { score: 1, text: "I go quiet or get defensive." },
        { score: 2, text: "I explain the technical detail until they understand." },
        { score: 3, text: "I answer what I know and note the rest." },
        { score: 4, text: "I say \"let me come back with the analysis\" and return the next day with value or risk in money." },
      ] },
    ],
  },
  {
    key: "ch", name: "Leading change and AI adoption", post: "change-leadership-large-changes",
    def: "Landing one change at a time, with a metric, and answering the fear honestly.",
    strong: "Changes stick on your team. People trust you with the hard question about their own job.",
    blind: "People who land change well get handed many changes. Keep to one large change at a time.",
    gap: "Launch and leave. Six months later the old way is back and the team trusts the next change less.",
    plan: [
      "Pick the one change that matters this quarter. Write its metric and the names of the peers whose support you need.",
      "Start small, with one team or one workflow. For AI work, agree what gets a deep review, what gets sampled and what is trusted.",
      "Hold a short review of what stuck. Ask your own manager if your role will get wider or deeper over the next four quarters.",
    ],
    questions: [
      { id: "ch1", text: "You roll out a new way of working.", options: [
        { score: 1, text: "I announce it." },
        { score: 2, text: "I announce it and run one training." },
        { score: 3, text: "I pilot it with one team and collect feedback." },
        { score: 4, text: "One change at a time, with a metric, peer buy-in first, a small start and a check after six months." },
      ] },
      { id: "ch2", text: "An engineer asks you: \"Will AI take my job?\"", options: [
        { score: 1, text: "I change the topic." },
        { score: 2, text: "I say there is nothing to worry about." },
        { score: 3, text: "I say honestly what I know and what I do not know." },
        { score: 4, text: "An honest answer, then we plan how their role grows: what they review deeply, what they sample, what they trust." },
      ] },
      { id: "ch3", text: "A senior engineer refuses to use AI tools.", options: [
        { score: 1, text: "I let it be." },
        { score: 2, text: "I make the tools mandatory." },
        { score: 3, text: "I ask what stands behind it." },
        { score: 4, text: "We test their objection on real work together and use their scepticism to set the team's review rules." },
      ] },
    ],
  },
  {
    key: "se", name: "Self-management and visibility", post: "introverted-engineering-manager",
    def: "Running your own week, and making sure the right people know what your team achieved.",
    strong: "You have time to think, and your team's results are known above you. Both protect the team in a hard quarter.",
    blind: "A well-run calendar can hide you from the team. Keep the unplanned ten minutes with people.",
    gap: "If you cannot organise yourself, it is hard to organise a team. And work that stays unseen counts for little in a reorganisation.",
    plan: [
      "Block focus time and keep 30 to 40% of the week free of meetings. Send your manager one short note a week: outcomes, risks, what you need.",
      "List the 15 to 20 people your team depends on. Meet about four a week and ask \"How can I help?\".",
      "Look at the calendar of the last month: how many evenings did you code? Hand over what caused them.",
    ],
    questions: [
      { id: "se1", text: "Your calendar this month:", options: [
        { score: 1, text: "Back to back. I code in the evenings." },
        { score: 2, text: "Full. I react to what comes." },
        { score: 3, text: "Planned, with some focus blocks." },
        { score: 4, text: "About 60 to 70% booked, focus time protected, and I let go of the most interesting ticket." },
      ] },
      { id: "se2", text: "How does your manager learn what your team achieved?", options: [
        { score: 1, text: "They ask when they need to know." },
        { score: 2, text: "From the tracker and status meetings." },
        { score: 3, text: "I report in our 1:1." },
        { score: 4, text: "One short note a week with outcomes, risks and what I need." },
      ] },
      { id: "se3", text: "Do you know the 15 to 20 people your team depends on?", options: [
        { score: 1, text: "I know my team and my manager." },
        { score: 2, text: "I meet others when something breaks." },
        { score: 3, text: "I have regular contact with product and a few peers." },
        { score: 4, text: "I meet a few of them each week and ask how I can help." },
      ] },
    ],
  },
];

/** Answers behind the sample report, three per dimension. */
export const SAMPLE_SCORES: Record<string, number[]> = {"oo":[4,3,4],"fb":[3,2,3],"co":[4,3,3],"de":[3,3,2],"pe":[2,2,3],"cl":[3,2,3],"in":[2,2,1],"ch":[3,3,2],"se":[2,1,2]};

export const HELD_NOTE = 'The overall score reaches the senior band, but one area is still at junior level, and that holds the result at mid.';
export const DAY_90_NOTE = 'On day 90, answer the 27 questions again and compare the two profiles.';
export const PLAN_PHASES = ['Days 1 to 30 · Start', 'Days 31 to 60 · Practise', 'Days 61 to 90 · Check'];
export const FAIR_USE = 'This is a development tool. It is not a validated psychometric test. Do not use it as the sole or main basis for a hiring, promotion, pay or dismissal decision. The report belongs to the person who filled it in.';
