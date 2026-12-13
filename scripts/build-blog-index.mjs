#!/usr/bin/env node
/**
 * build-blog-index.mjs: builds src/generated/blog-index.json for the search_marian_blog tool.
 *
 * No new infrastructure: the Worker scores the index in memory (BM25), so the index is a plain
 * JSON file committed to the repo and rebuilt by hand when the blog changes:
 *
 *   node scripts/build-blog-index.mjs            # reads the shared mc-web checkout
 *   MC_WEB_DIR=/path/to/mc-web node scripts/build-blog-index.mjs
 *
 * Rules
 *   - English posts only (src/content/blog/*.mdx, not cs/).
 *   - Skips `draft: true` and posts with a pubDate in the future.
 *   - Skips every file the mc-companion build excludes (its scrub/allow.json, action
 *     "exclude-file": posts that name client companies). Same list, one source of truth.
 *   - URL rule: slugs listed in mc-web src/data/resources.json live at /<slug>/, the rest at
 *     /blog/<slug>/ (same rule as mc-companion/scripts/build-corpus.mjs).
 *   - Chunks by heading; each passage is at most MAX_TEXT characters. FAQ answers from the
 *     frontmatter are indexed as passages too (question = heading).
 */
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MC_WEB_DIR = process.env.MC_WEB_DIR ?? "/Users/mariankamenistak/ai/business/mc/web/mc-web";
const BLOG_DIR = `${MC_WEB_DIR}/src/content/blog`;
const RESOURCES_JSON = `${MC_WEB_DIR}/src/data/resources.json`;
const COMPANION_ALLOW = "/Users/mariankamenistak/ai/business/mc/mcp/mc-companion/scrub/allow.json";
const SITE = "https://www.marian.coach";
const OUT = join(ROOT, "src/generated/blog-index.json");
const MAX_TEXT = 540;
const MIN_TEXT = 140;

const resources = new Set(
	JSON.parse(readFileSync(RESOURCES_JSON, "utf8")).resources.map((r) => r.en),
);
const excluded = new Set(
	existsSync(COMPANION_ALLOW)
		? JSON.parse(readFileSync(COMPANION_ALLOW, "utf8"))
				.filter((a) => a.action === "exclude-file" && !a.file.includes("/cs/"))
				.map((a) => a.file.replace(/^blog\//, ""))
		: [],
);
if (!excluded.size) {
	console.error(
		`build-blog-index: no exclusion list at ${COMPANION_ALLOW}; refusing to build without it.`,
	);
	process.exit(1);
}

const unq = (s) =>
	s
		.replace(/^['"]|['"]$/g, "")
		.replace(/''/g, "'")
		.replace(/\\"/g, '"');

function parse(raw) {
	const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
	const fm = { faqs: [] };
	if (m) {
		const lines = m[1].split("\n");
		let q = null;
		for (const line of lines) {
			const kv = line.match(/^([A-Za-z]+):\s*(.*)$/);
			if (kv && !line.startsWith(" ") && kv[1] !== "faqs") fm[kv[1]] = unq(kv[2]);
			const fq = line.match(/^\s+-\s+q:\s*(.*)$/);
			if (fq) q = unq(fq[1]);
			const fa = line.match(/^\s+a:\s*(.*)$/);
			if (fa && q) {
				fm.faqs.push({ q, a: unq(fa[1]) });
				q = null;
			}
		}
	}
	return { fm, body: m ? raw.slice(m[0].length) : raw };
}

function clean(body) {
	return body
		.replace(/^import .*$/gm, "")
		.replace(/^export .*$/gm, "")
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<figure[\s\S]*?<\/figure>/g, "")
		.replace(/!\[[^\]]*\]\([^)]*\)[^\n]*/g, "")
		.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/<[A-Z][A-Za-z]*[^>]*\/>/g, "")
		.replace(/<\/?[A-Za-z][^>]*>/g, "")
		.replace(/^\|.*\|\s*$/gm, "")
		.replace(/^\s*\* \* \*\s*$/gm, "")
		.replace(/^>\s?/gm, "")
		.replace(/\*\*|__/g, "")
		.replace(/\\([^\w\s])/g, "$1")
		.replace(/\{[^{}\n]*\}/g, "")
		.replace(/[ \t]+\n/g, "\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}

const squash = (s) => s.replace(/\s+/g, " ").trim();

function cut(text) {
	if (text.length <= MAX_TEXT) return text;
	const slice = text.slice(0, MAX_TEXT);
	const end = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("? "), slice.lastIndexOf("! "));
	return end > MAX_TEXT * 0.5
		? slice.slice(0, end + 1)
		: slice.slice(0, slice.lastIndexOf(" ")) + "…";
}

const today = new Date().toISOString().slice(0, 10);
const posts = [];
const passages = [];
let skipped = { draft: 0, future: 0, excluded: 0 };

for (const f of readdirSync(BLOG_DIR)
	.filter((x) => x.endsWith(".mdx"))
	.sort()) {
	if (excluded.has(f)) {
		skipped.excluded++;
		continue;
	}
	const slug = f.replace(/\.mdx$/, "");
	const { fm, body } = parse(readFileSync(join(BLOG_DIR, f), "utf8"));
	if (fm.draft === "true") {
		skipped.draft++;
		continue;
	}
	if (fm.pubDate && String(fm.pubDate).slice(0, 10) > today) {
		skipped.future++;
		continue;
	}
	const pi = posts.length;
	posts.push({
		slug,
		title: fm.title ?? slug,
		url: resources.has(slug) ? `${SITE}/${slug}/` : `${SITE}/blog/${slug}/`,
	});
	for (const { q, a } of fm.faqs) passages.push([pi, q, cut(squash(a))]);
	for (const s of clean(body).split(/\n(?=#{2,3} )/)) {
		const h = ((s.match(/^#{2,3} (.*)/) || [])[1] ?? "").replace(/\\([^\w\s])/g, "$1");
		const text = squash(s.replace(/^#{2,3} .*\n?/, ""));
		if (text.length < MIN_TEXT) continue;
		passages.push([pi, squash(h ?? ""), cut(text)]);
	}
}

mkdirSync(dirname(OUT), { recursive: true });
// posts: [{slug,title,url}]; passages: [postIndex, heading, text]
const json = JSON.stringify({ posts, passages });
writeFileSync(OUT, json);
console.log(
	`blog-index: ${posts.length} posts, ${passages.length} passages, ${(json.length / 1024).toFixed(0)} KB; skipped ${JSON.stringify(skipped)}`,
);
