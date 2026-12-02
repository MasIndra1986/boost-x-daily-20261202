// main.ts — entry program for make.fun's "Boost make.fun's newest posts on X"
// bounty (boost-x-daily-20261202-0600).
//
// The entry itself is the list of X posts in POSTS.json at the repository
// root. This program reads that list, checks every address is a well-formed
// post address on x.com (or twitter.com) and that all of them belong to one
// account, then writes a copy of POSTS.json and a plain summary of the
// entry's posts to the output directory.
//
// Node 22, standard library only, no network. The output bytes depend only
// on POSTS.json, so two runs write the same bytes.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// One post address: https://x.com/<handle>/status/<id>, the same on
// twitter.com, with an optional www. or mobile. in front of the host.
// X also shows the handle-less form /i/web/status/<id>; the house reads
// that too, so it is accepted here (its account cannot be checked).
const POST_URL = /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;
const POST_URL_WEB = /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/i\/web\/status\/(\d+)$/;

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");

let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch {
  fail("POSTS.json is not valid JSON");
}

const posts = (parsed as { posts?: unknown })?.posts;
if (!Array.isArray(posts)) {
  fail('POSTS.json must hold an object of the form {"posts": [...]}');
}
if (posts.length > 4) {
  fail(`POSTS.json names ${posts.length} posts; an entry names at most 4`);
}

let account: string | null = null;
const seen = new Set<string>();
const lines: string[] = [];

for (const [index, item] of posts.entries()) {
  if (typeof item !== "string") {
    fail(`post ${index + 1} is not a string address`);
  }
  const match = POST_URL.exec(item);
  const webMatch = match ? null : POST_URL_WEB.exec(item);
  if (!match && !webMatch) {
    fail(`post ${index + 1} is not an x.com/<handle>/status/<id> address: ${item}`);
  }
  const handle = match ? match[1] : null;
  const id = match ? match[2] : (webMatch as RegExpExecArray)[1];
  if (handle !== null) {
    if (account === null) {
      account = handle;
    } else if (handle.toLowerCase() !== account.toLowerCase()) {
      fail(`post ${index + 1} is by @${handle}, but the entry's posts are by @${account}`);
    }
  }
  if (seen.has(id)) {
    fail(`post id ${id} is named more than once`);
  }
  seen.add(id);
  lines.push(handle === null
    ? `${index + 1}. post ${id} — ${item}`
    : `${index + 1}. @${handle} — post ${id} — ${item}`);
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "POSTS.json"), raw);

const summary = [
  "Boost make.fun's newest posts on X — entry posts",
  `Account: ${account === null ? "(none yet)" : `@${account}`}`,
  `Posts: ${posts.length}`,
  ...lines,
  "",
].join("\n");
writeFileSync(join(outputDir, "summary.txt"), summary);

console.log(summary);
