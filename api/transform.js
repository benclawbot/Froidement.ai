const MODEL = process.env.MINIMAX_MODEL || "MiniMax-M2.5";
const API_KEY = process.env.MINIMAX_API_KEY || process.env.VITE_MINIMAX_API_KEY || "";
const rawBaseUrl = process.env.MINIMAX_BASE_URL || "https://api.minimax.io/v1";
const normalizedBaseUrl = rawBaseUrl.replace(/\/$/, "");
const apiBaseUrl = normalizedBaseUrl.endsWith("/v1")
  ? normalizedBaseUrl
  : `${normalizedBaseUrl}/v1`;
const CHAT_URL = process.env.MINIMAX_CHAT_URL || `${apiBaseUrl}/chat/completions`;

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
    throw new Error("MINIMAX_API_KEY ou VITE_MINIMAX_API_KEY est absent de l'environnement Vercel.");
  }

  const response = await fetch(CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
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
          content: buildPrompt(payload)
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

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    if (!body.text || typeof body.text !== "string") {
      res.status(400).json({ error: "Le champ text est requis." });
      return;
    }

    const text = await callMiniMax(body);
    res.status(200).json({ text, model: MODEL });
  } catch (error) {
    res.status(500).json({ error: error.message || "Erreur serveur" });
  }
};
