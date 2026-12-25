/**
 * About Me data: single source of truth for all About Me section content.
 *
 * Consumed by:
 *   - AboutMeApp.tsx (masthead, link row, results row)
 *   - about/OpinionsSection.tsx
 *   - about/BuildingSection.tsx
 *   - about/OutsideSection.tsx
 *   - about/ContactSection.tsx
 *
 * To update your bio, availability status, projects, or contact links:
 * edit this file. Components are thin renderers.
 *
 * Long-form narrative paragraphs (journey) remain in their component since
 * they're pure storytelling and tied to a specific layout. Structured,
 * update-prone data (contact, availability, lists) lives here.
 */

import { ROLE_LINE } from '@/lib/site';
import portfolioData from './portfolio.json';

const { personalInfo } = portfolioData;

// ---------------------------------------------------------------------------
// Personal / identity
// ---------------------------------------------------------------------------

export const identity = {
  name:         personalInfo.name,
  title:        personalInfo.title,
  location:     personalInfo.location,
  availability: 'Looking for Software Engineer, AI Engineer and Forward Deployed Engineer roles',
  /** Short form for the masthead chip; the long form renders in Contact. */
  availabilityShort: 'Looking for SWE / AI Eng roles',
  photo:        '/devanshu-photo.png',
} as const;

// ---------------------------------------------------------------------------
// What he is working on right now: the ONE place that says it. The desktop
// identity card, the DevAI grounding, llms.txt and the terminal read this.
// `project` is the projectMeta.ts key (a test keeps it real); `text` follows
// the card's "Now building <name>:" lead and describes what projectMeta says
// Overhear does: code checks the call's action log, a judge checks what the
// agent said. The job search lives in the availability line above, so this
// line stays about the work.
// ---------------------------------------------------------------------------

export const nowBuilding = {
  project: 'overhear',
  text: 'checks what a voice agent said against what it did',
} as const;

// ---------------------------------------------------------------------------
// Masthead: role + place under the name (joined with a comma), then the
// one-liner. The proof (three measured results) sits right below, so the
// masthead doesn't repeat it. No student/visa framing.
// ---------------------------------------------------------------------------

export const mastheadSpecLine = [
  ROLE_LINE,
  'Boston, MA',
] as const;

export const oneLiner =
  'I ship AI to production end to end: MCP servers, retrieval, evals that catch real failures, and voice agents.';

// ---------------------------------------------------------------------------
// Overview results: three measured numbers under the masthead. Every figure
// is copied from data/projectMeta.ts (the Projects app), never rounded or
// invented; `source` is the projectMeta key it comes from, and
// __tests__/data/aboutMe.test.ts fails if the figure drifts from it.
// ---------------------------------------------------------------------------

export interface ResultItem {
  /** The number, as projectMeta.ts states it. */
  figure:  string;
  /** Project display name (matches projectMeta[source].displayName). */
  project: string;
  /** What the number measures, with its caveat. */
  caption: string;
  /** projectMeta.ts key the figure comes from. */
  source:  string;
}

export const results: ResultItem[] = [
  // Each caption names how honest the number is: an average, a planted set,
  // a simulation. projectMeta, resume and skills use the same framing.
  // projectMeta.ts opencodeintel achievements: '94%', 'Average Hit@1, my
  // 665-query eval', '14 open-source codebases, mostly function-name queries'.
  // The project page this figure opens has the full sentence.
  { figure: '94%',      project: 'OpenCodeIntel', caption: 'Average Hit@1, 665 queries, mostly function names', source: 'opencodeintel' },
  // projectMeta.ts overhear story: "On a 39-call golden dataset, mostly
  // synthetic, ... caught 23 of 23 planted failures".
  { figure: '23 of 23', project: 'Overhear',      caption: 'Planted failures caught, 39 mostly synthetic calls', source: 'overhear' },
  // projectMeta.ts callbudget achievements: '47%', 'Fewer calls to find,
  // simulated' (4.3 to 2.3 expected calls on a 19-pharmacy simulation).
  { figure: '47%',      project: 'CallBudget',    caption: 'Fewer calls to find, simulated',  source: 'callbudget' },
];

// ---------------------------------------------------------------------------
// Spec sheet: key / value facts. The About window shows `results` instead;
// the /about page still lists these. Identity leaks from the work (MCP / OCI /
// Saar), never from a degree, a graduation date, or an availability label.
// ---------------------------------------------------------------------------

export interface SpecItem {
  key:   string;
  value: string;
}

export const specs: SpecItem[] = [
  { key: 'Discipline',  value: 'Software + AI engineering · forward deployed' },
  { key: 'Layer',       value: 'MCP · RAG · evals · voice agents' },
  { key: 'Stack',       value: 'TypeScript · Python · Go · AWS' },
  { key: 'Retrieval',   value: 'BM25 + vectors, RRF fusion, rerank' },
  { key: 'Shipping',    value: 'OpenCodeIntel · Overhear · CallBudget · Saar' },
];

// ---------------------------------------------------------------------------
// Intro section
// ---------------------------------------------------------------------------

export const quickIntro = [
  "Hey! I ship AI systems to production end to end: MCP servers, RAG with retrieval evals, LLM-as-a-judge eval harnesses and voice agents, plus the full-stack, infra and design work around them. OpenCodeIntel is a code-search platform for AI coding agents (web app, API and MCP server), and Overhear grades every call a voice agent takes: code checks the call log, and an LLM judge checks what the agent said against the clinic's real open slots. MS Software Engineering Systems from Northeastern, finished May 2026.",
  "Before that I spent two years full-time building a Java / Spring Boot quotation platform, and TA'd Network Structures & Cloud Computing for 100+ grad students across two semesters. Teaching set my bar: if I can't explain it at 11 PM to someone whose AWS setup is on fire, I don't understand it yet.",
] as const;

export interface OriginCard {
  iconName: string;   // lucide icon name (kept for non-visitor surfaces)
  title: string;
  text: string;
}

export const originStory: OriginCard[] = [
  {
    iconName: 'Gamepad2',
    title:    'The 8-year-old kid',
    text:     "My father brought home our first laptop. I went straight for the games, but Google blew my mind. This thing had answers to everything. That curiosity never stopped. It just got more focused.",
  },
  {
    iconName: 'Disc',
    title:    'Digit magazine weekends',
    text:     "Every Friday, new CDs full of software to explore. Those weekends shaped everything: breaking things, fixing them, learning how computers actually work. That hands-on exploration became my approach to learning.",
  },
  {
    iconName: 'Monitor',
    title:    'The "Hello World" moment',
    text:     "10th standard. First C program. Discovered for loops and pattern making. Right there, I knew: I wanted to be a software engineer. Not just use technology, but build it.",
  },
  {
    iconName: 'Rocket',
    title:    'Building real things',
    text:     "From struggling with a 2-month library database project to optimizing APIs at internships. Every failure taught patience. Every success unlocked new capabilities. That's still how I approach problems today.",
  },
];

export const whatImAbout = [
  "I build systems that work reliably under pressure. Distributed systems. Cloud infrastructure. APIs that respond fast. UIs that people can actually use.",
  "Half the job never makes the resume: figuring out what the customer actually needs, saying no to the clever version, and shipping the one that works.",
  "If it isn't measured, I don't trust it, my own work included. That's why every project here comes with its numbers and its caveats.",
] as const;

export interface FunFact {
  iconName: string;
  label: string;
  value: string;
}

export const funFacts: FunFact[] = [
  { iconName: 'Bot',   label: 'Current workflow', value: 'Claude + MCPs = learning on steroids' },
  { iconName: 'Gauge', label: 'F1 enthusiast',    value: 'Max Verstappen fan, love the engineering' },
  { iconName: 'Flame', label: 'Hot take',         value: 'Team pineapple on pizza, fight me' },
];

// ---------------------------------------------------------------------------
// Currently section
// ---------------------------------------------------------------------------

export const lookingFor = [
  'Teams that ship to real users every week',
  'Engineers who argue with data and change their minds when it disagrees',
  'Environment between startup energy and structured growth',
] as const;

// ---------------------------------------------------------------------------
// Opinions (strongly held). The first three are lines from his own posts; the
// rest come from what the projects actually measured. Rendered in About >
// What Excites Me, the terminal `opinions` command, and the concierge context.
// ---------------------------------------------------------------------------

export const opinions = [
  "You're paying for tokens the model isn't reading.",
  "The model isn't smarter. It's just enough. And \"just enough\" is what actually ships.",
  'Scale was never the moat.',
  'Some rerankers make code search worse. I know because I tried one, measured it, and wrote it down.',
  'If code can check it, don\'t ask an LLM. In Overhear, code decides whether the caller was verified before anything got booked. The judge only rules on what the agent said.',
  '"I don\'t know" is a feature. A confident wrong "in stock" sends someone to an empty pharmacy shelf.',
  'My eval set is 39 calls, mostly synthetic, one labeler. That sentence sits right next to the F1, where it belongs.',
  "Pineapple belongs on pizza. This one isn't data-driven.",
] as const;

export interface LearningItem {
  name: string;
  detail: string;
}

export const currentlyMastering: LearningItem[] = [
  { name: 'Go / Golang',          detail: 'Building high-performance microservices. The concurrency model is beautiful.' },
  { name: 'Advanced Kubernetes',  detail: "Container orchestration at scale. Because Docker Compose isn't enough anymore." },
  { name: 'System Design',        detail: 'How services talk to each other, where the bottlenecks are, what happens when things fail.' },
];

export const readingList = [
  '"Designing Data-Intensive Applications" (the bible)',
  'system design blogs and case studies',
  'AWS whitepapers (yes, actually reading them)',
] as const;

export interface LifeItem {
  iconName: string;
  title: string;
  detail: string;
}

export const lifeItems: LifeItem[] = [
  { iconName: 'Coffee',   title: 'Exploring Boston',   detail: "Good coffee shops for coding sessions. The city's got great spots." },
  { iconName: 'Gauge',    title: 'Following F1',       detail: 'Max Verstappen fan. Love the strategy, the engineering, the speed.' },
  { iconName: 'Star',     title: 'Staying connected',  detail: 'Celebrating festivals, staying connected to my roots. Ganesh Chaturthi this year was amazing.' },
  { iconName: 'Dumbbell', title: 'Staying active',     detail: 'Gym helps clear the mind after long debugging sessions.' },
];

export const portfolioTechStack = [
  'Next.js 15', 'TypeScript', 'Framer Motion', 'Zustand', 'Tailwind CSS',
] as const;

// ---------------------------------------------------------------------------
// What I'm building: the ONE place About describes the projects. Wording
// follows projectMeta.ts (the Projects app), trimmed to a line or two each.
// ---------------------------------------------------------------------------

export interface BuildingItem {
  name: string;
  text: string;
}

export const buildingIntro = [
  "Most of my energy goes into the workflow layer between LLMs and the real work developers do. The models are incredible, but they fly blind about your codebase, your context, your intent.",
  "Most RAG is one embedding model and a prayer. Get retrieval right and the agent stops hallucinating about your code. Get it wrong and no amount of prompt engineering saves you.",
] as const;

export const building: BuildingItem[] = [
  { name: 'OpenCodeIntel', text: 'Code search for AI coding agents: a web app, a REST API and a 12-tool MCP server. Tree-sitter chunks, vector search fused with BM25 keyword scoring, then reranking, so the agent stops guessing about your codebase.' },
  { name: 'Overhear',      text: "A QA analyst for voice agents that grades every call. Code checks what the call log proves; an LLM judge checks what the agent said against the clinic's real open slots. Evaluated on a 39-call golden dataset, mostly synthetic." },
  { name: 'CallBudget',    text: 'Teach a pharmacy-finder to call less and find more: predict which pharmacy most likely has a hard-to-find drug, call that one first, and learn from every answer.' },
  { name: 'Saar',          text: 'A Chrome extension on the Web Store that meters Claude.ai tokens and cost in real time, entirely in the browser.' },
  { name: 'Portfolio OS',  text: "The site you're inside. Started as a weekend project, turned into an ongoing experiment. The OS idea came from PostHog's website, which I found on Hacker News." },
];

// ---------------------------------------------------------------------------
// Contact section
// ---------------------------------------------------------------------------

export const contactLinks = {
  email:    personalInfo.email,
  linkedin: personalInfo.linkedin,
  github:   personalInfo.github,
} as const;

/** Link text for a URL: no protocol, no www, no trailing slash. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
}
