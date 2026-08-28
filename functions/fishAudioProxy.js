const functions = require("firebase-functions/v1");
const axios = require("axios");

const FISH_AUDIO_API_BASE = "https://api.fish.audio";
const SERVICE_ACCOUNT_EMAIL =
  process.env.FUNCTION_SERVICE_ACCOUNT ||
  "bmessentia@biomedica-609f0.iam.gserviceaccount.com";

function applyCors(req, res) {
  const allowedOrigins = new Set([
    "https://bmessentia.com",
    "https://www.bmessentia.com",
    "http://localhost:3000",
    "http://localhost:5173",
  ]);

  const origin = req.get("origin");
  const corsOrigin = allowedOrigins.has(origin)
    ? origin
    : "https://bmessentia.com";

  res.set("Access-Control-Allow-Origin", corsOrigin);
  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");
}

function getFishApiKey() {
  return process.env.FISH_AUDIO_API_KEY || "";
}

exports.fishAudioTtsHttp = functions
  .runWith({ serviceAccount: SERVICE_ACCOUNT_EMAIL })
  .https.onRequest(async (req, res) => {
  applyCors(req, res);

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = getFishApiKey();
  if (!apiKey) {
    return res.status(500).json({ error: "Fish Audio API key is not configured" });
  }

  try {
    const fishResponse = await axios.post(
      `${FISH_AUDIO_API_BASE}/v1/tts`,
      req.body || {},
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          model: "s2-pro",
        },
        responseType: "arraybuffer",
        timeout: 120000,
      },
    );

    res.set(
      "Content-Type",
      fishResponse.headers["content-type"] || "audio/mpeg",
    );
    return res.status(200).send(Buffer.from(fishResponse.data));
  } catch (error) {
    const status = error?.response?.status || 500;
    const message =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      "Fish Audio TTS request failed";

    console.error("fishAudioTtsHttp error:", message);
    return res.status(status).json({ error: message });
  }
});

exports.fishAudioVoicesHttp = functions
  .runWith({ serviceAccount: SERVICE_ACCOUNT_EMAIL })
  .https.onRequest(async (req, res) => {
  applyCors(req, res);

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = getFishApiKey();
  if (!apiKey) {
    return res.status(500).json({ error: "Fish Audio API key is not configured" });
  }

  try {
    const query = new URLSearchParams(req.query).toString();
    const fishResponse = await axios.get(
      `${FISH_AUDIO_API_BASE}/model${query ? `?${query}` : ""}`,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        timeout: 30000,
      },
    );

    return res.status(200).json(fishResponse.data);
  } catch (error) {
    const status = error?.response?.status || 500;
    const message =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      "Fish Audio voices request failed";

    console.error("fishAudioVoicesHttp error:", message);
    return res.status(status).json({ error: message });
  }
});
