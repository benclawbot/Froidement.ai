import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const requiredSnippets = [
  'id="regenerateButton"',
  "Régénérer",
  "Regenerate",
  'id="languageButton"',
  "setLanguage",
  "Reply to your colleagues like an asshole. Without regrets.",
  "Brutal / Blunt",
  "Familiar / Casual"
];

const missing = requiredSnippets.filter((snippet) => !html.includes(snippet));

if (missing.length) {
  console.error(`Missing expected UI snippets: ${missing.join(", ")}`);
  process.exit(1);
}

console.log("Static UI contract ok");
