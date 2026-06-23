import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function loadLocalEnv() {
  const envPath = path.join(__dirname, ".env.local");
  try {
    const raw = await fs.readFile(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const index = trimmed.indexOf("=");
      if (index === -1) continue;
      const key = trimmed.slice(0, index).trim();
      const value = trimmed.slice(index + 1).trim().replace(/^["']|["']$/g, "");
      if (key && process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    // Optional local secrets file. Absence is normal.
  }
}

await loadLocalEnv();

const PORT = Number(process.env.PORT || 8026);
const MODEL = process.env.MINIMAX_MODEL || "MiniMax-M2.5";
const API_KEY = process.env.MINIMAX_API_KEY || process.env.VITE_MINIMAX_API_KEY || "";
const rawBaseUrl = process.env.MINIMAX_BASE_URL || "https://api.minimax.io/v1";
const normalizedBaseUrl = rawBaseUrl.replace(/\/$/, "");
const apiBaseUrl = normalizedBaseUrl.endsWith("/v1")
  ? normalizedBaseUrl
  : `${normalizedBaseUrl}/v1`;
const CHAT_URL = process.env.MINIMAX_CHAT_URL || `${apiBaseUrl}/chat/completions`;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml; charset=utf-8",
  ".ico": "image/x-icon"
};

function json(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS"
  });
  res.end(JSON.stringify(payload));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

function stripReasoning(text) {
  return String(text || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim();
}

function getLanguageInstruction(language) {
  return language === "en"
    ? "Reply in English. Return only the transformed text, with no preamble, no markdown, and no explanation."
    : "Reponds en francais. Donne uniquement le texte transforme, sans preambule, sans markdown, sans explication.";
}

function getSystemPrompt(language) {
  return language === "en"
    ? "You are froidement.ai: a workplace-message assistant that transforms messages in both directions. Follow the request strictly and return only the final text."
    : "Tu es froidement.ai: un assistant francais qui transforme des messages de travail dans les deux sens. Tu respectes strictement la demande et tu ne renvoies que le texte final.";
}

function buildPrompt({ mode, toneLabel, text, language }) {
  const safeText = String(text || "").slice(0, 8000);
  const languageInstruction = getLanguageInstruction(language);

  if (mode === "decode") {
    return [
      "Tache: partir d'un texte final civilise et retrouver le sens d'origine.",
      `Ton inverse demande: ${toneLabel || "direct"}.`,
      languageInstruction,
      "La sortie doit etre courte, claire, directe, et conserver le sens probable sans inventer de contexte.",
      "",
      "Texte final a decoder:",
      safeText
    ].join("\n");
  }

  return [
    "Tache: transformer un message brut en reponse civilisee utilisable au travail.",
    `Ton demande: ${toneLabel || "professionnel"}.`,
    languageInstruction,
    "La sortie doit garder l'intention du message source, mais la rendre envoyable a un collegue.",
    "",
    "Message brut:",
    safeText
  ].join("\n");
}

async function callMiniMax(payload) {
  if (!API_KEY) {
    throw new Error("MINIMAX_API_KEY ou VITE_MINIMAX_API_KEY est absent de l'environnement du serveur.");
  }

  const prompt = buildPrompt(payload);
  const response = await fetch(CHAT_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        {
          role: "system",
          content: getSystemPrompt(payload.language)
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.7,
      top_p: 0.9,
      max_completion_tokens: 420,
      reasoning_split: true
    })
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const message = data?.error?.message || data?.message || response.statusText || "erreur inconnue";
    throw new Error(`MiniMax request failed (${response.status}): ${message}`);
  }

  const message = data?.choices?.[0]?.message;
  const content = Array.isArray(message?.content)
    ? message.content.map((part) => part?.text || "").join("\n")
    : message?.content;
  const text = stripReasoning(content);

  if (!text) {
    throw new Error("MiniMax a renvoye une reponse vide.");
  }

  return text;
}

async function serveStatic(req, res) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
  const requestedPath = decodeURIComponent(url.pathname);
  const fileName = requestedPath === "/" ? "froidement-ai.html" : requestedPath.slice(1);
  const filePath = path.resolve(__dirname, fileName);

  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const data = await fs.readFile(filePath);
    const type = mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") {
      json(res, 204, {});
      return;
    }

    if (req.url?.startsWith("/health")) {
      json(res, 200, { ok: true, model: MODEL, keyPresent: Boolean(API_KEY) });
      return;
    }

    if (req.url?.startsWith("/api/transform")) {
      if (req.method !== "POST") {
        json(res, 405, { error: "Method not allowed" });
        return;
      }

      const body = await readJson(req);
      if (!body.text || typeof body.text !== "string") {
        json(res, 400, { error: "Le champ text est requis." });
        return;
      }

      const text = await callMiniMax(body);
      json(res, 200, { text, model: MODEL });
      return;
    }

    await serveStatic(req, res);
  } catch (error) {
    json(res, 500, { error: error.message || "Erreur serveur" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`froidement.ai local server: http://127.0.0.1:${PORT}/`);
  console.log(`MiniMax model: ${MODEL}`);
  console.log(`MiniMax key present: ${Boolean(API_KEY)}`);
});
