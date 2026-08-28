const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: require("path").join(__dirname, ".env") });
require("dotenv").config({ path: "../.env" });

// functions.config() throws inside the Gen2 (v2) runtime. Wrap it so loading
// this module never crashes v2 containers (e.g. scheduled functions). Gen1
// functions still receive the real config values at runtime.
function safeFunctionsConfig() {
  try {
    return functions.config() || {};
  } catch (err) {
    return {};
  }
}
const runtimeConfig = safeFunctionsConfig();

/**
 * App Engine default SA (…@appspot.gserviceaccount.com) is missing on this project.
 * Run callables as the project service account (bmessentia@…).
 * Admin SDK JSON (gitignored): functions/biomedica-609f0-firebase-adminsdk-fbsvc-380a39adbf.json
 * (also accepted from parent folder for local tooling).
 */
const SERVICE_ACCOUNT_EMAIL =
  process.env.FUNCTION_SERVICE_ACCOUNT ||
  "bmessentia@biomedica-609f0.iam.gserviceaccount.com";
const LOCAL_ADMIN_SDK_JSON_CANDIDATES = [
  path.join(__dirname, "biomedica-609f0-firebase-adminsdk-fbsvc-380a39adbf.json"),
  path.join(
    __dirname,
    "..",
    "biomedica-609f0-firebase-adminsdk-fbsvc-380a39adbf.json",
  ),
];
const LOCAL_ADMIN_SDK_JSON = LOCAL_ADMIN_SDK_JSON_CANDIDATES.find((p) =>
  fs.existsSync(p),
);
const FN_RUNTIME = {
  serviceAccount: SERVICE_ACCOUNT_EMAIL,
};

/** Callable / HTTP / scheduled with explicit runtime SA (avoids missing appspot SA). */
function onCall(handler, runtime = {}) {
  return functions
    .runWith({ ...FN_RUNTIME, ...runtime })
    .https.onCall(handler);
}
function onRequest(handler, runtime = {}) {
  return functions
    .runWith({ ...FN_RUNTIME, ...runtime })
    .https.onRequest(handler);
}
function scheduled() {
  return functions.runWith(FN_RUNTIME).pubsub;
}

const nodemailer = require("nodemailer");
const twilio = require("twilio");
const axios = require("axios");
const essentiaSystemPrompt = require("./essentiaPrompt");

/** Stripe test secret for localhost / emulator only (never used for production hosts). */
const STRIPE_TEST_SECRET_KEY =
  process.env.STRIPE_SECRET_KEY_TEST ||
  "sk_test_51RDo7XHJV1obIMWa0UQqDW7YBrlrAXAbqagATPRh1BX1aOE7TAd5nJKSfSWs75MjePFzB6t6SMTo18yA9FgRshh100IGLoO8A0";

function isLocalhostOrigin(value) {
  const s = String(value || "").toLowerCase();
  if (!s) return false;
  return (
    s.includes("localhost") ||
    s.includes("127.0.0.1") ||
    s.includes("[::1]")
  );
}

/**
 * Use Stripe TEST keys when the platform is running on localhost / emulator.
 * Production hosts keep the existing live key behavior.
 */
function shouldUseStripeTestMode(contextOrReq, data = {}) {
  if (process.env.FUNCTIONS_EMULATOR === "true") return true;
  if (process.env.STRIPE_FORCE_TEST === "true") return true;

  const flag = data?.stripeTestMode === true || data?.useStripeTest === true;
  const returnOrigin = data?.returnOrigin || "";

  const headers =
    contextOrReq?.rawRequest?.headers ||
    contextOrReq?.headers ||
    {};
  const origin =
    headers.origin ||
    headers.Origin ||
    (typeof contextOrReq?.get === "function" ? contextOrReq.get("origin") : "") ||
    "";
  const referer =
    headers.referer ||
    headers.Referer ||
    (typeof contextOrReq?.get === "function" ? contextOrReq.get("referer") : "") ||
    "";

  if (
    isLocalhostOrigin(origin) ||
    isLocalhostOrigin(referer) ||
    isLocalhostOrigin(returnOrigin)
  ) {
    return true;
  }

  // Non-local Origin/Referer present → always live (ignore spoofed flags)
  if ((origin || referer) && !isLocalhostOrigin(origin) && !isLocalhostOrigin(referer)) {
    return false;
  }

  // Origin omitted (some callables) — trust explicit localhost flag + returnOrigin
  return flag && (!returnOrigin || isLocalhostOrigin(returnOrigin));
}

function getStripeSecretKey(useTest = false) {
  if (useTest) {
    return STRIPE_TEST_SECRET_KEY || null;
  }

  // 1) Explicit env (functions/.env on deploy, or GCP Console env vars)
  const fromEnv =
    process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET || null;
  if (fromEnv) return fromEnv;

  // 2) Live functions.config() (legacy firebase functions:config:set)
  try {
    const cfg = functions.config();
    const k = cfg?.stripe?.secret_key || cfg?.stripe?.secretKey;
    if (k) return k;
  } catch (_) {
    /* FF v7 / Gen2: functions.config() may throw */
  }

  // 3) Legacy injection: CLOUD_RUNTIME_CONFIG JSON (older Gen1 deploys)
  try {
    const raw = process.env.CLOUD_RUNTIME_CONFIG;
    if (raw) {
      const parsed = JSON.parse(raw);
      const k = parsed?.stripe?.secret_key || parsed?.stripe?.secretKey;
      if (k) return k;
    }
  } catch (_) {
    /* ignore */
  }

  // 4) Module-load cache from safeFunctionsConfig()
  return (
    (runtimeConfig.stripe &&
      (runtimeConfig.stripe.secret_key || runtimeConfig.stripe.secretKey)) ||
    null
  );
}

function getStripeWebhookSecret() {
  const fromEnv = process.env.STRIPE_WEBHOOK_SECRET || null;
  if (fromEnv) return fromEnv;
  try {
    const cfg = functions.config();
    if (cfg?.stripe?.webhook_secret) return cfg.stripe.webhook_secret;
  } catch (_) {
    /* ignore */
  }
  try {
    const raw = process.env.CLOUD_RUNTIME_CONFIG;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.stripe?.webhook_secret) return parsed.stripe.webhook_secret;
    }
  } catch (_) {
    /* ignore */
  }
  return (
    (runtimeConfig.stripe && runtimeConfig.stripe.webhook_secret) || null
  );
}

/** Lazy Stripe clients — live for production, test for localhost. */
let stripe = null;
let stripeTest = null;
function getStripe(useTest = false) {
  if (useTest) {
    if (stripeTest) return stripeTest;
    const stripeSecretKey = getStripeSecretKey(true);
    if (!stripeSecretKey) return null;
    try {
      stripeTest = require("stripe")(stripeSecretKey);
    } catch (err) {
      console.warn("Stripe TEST initialization failed:", err.message);
      stripeTest = null;
    }
    return stripeTest;
  }

  if (stripe) return stripe;
  const stripeSecretKey = getStripeSecretKey(false);
  if (!stripeSecretKey) return null;
  try {
    stripe = require("stripe")(stripeSecretKey);
  } catch (err) {
    console.warn("Stripe initialization failed:", err.message);
    stripe = null;
  }
  return stripe;
}

// Eager init when key is present at module load (normal production path)
getStripe();

// Initialize Firebase Admin — prefer Admin SDK JSON; Cloud runtime uses attached SA
if (!admin.apps.length) {
  try {
    if (LOCAL_ADMIN_SDK_JSON && fs.existsSync(LOCAL_ADMIN_SDK_JSON)) {
      const sa = JSON.parse(fs.readFileSync(LOCAL_ADMIN_SDK_JSON, "utf8"));
      admin.initializeApp({
        credential: admin.credential.cert(sa),
        projectId: sa.project_id || "biomedica-609f0",
      });
    } else {
      admin.initializeApp({ projectId: "biomedica-609f0" });
    }
  } catch (initErr) {
    console.warn("Admin init with JSON failed, using default:", initErr.message);
    admin.initializeApp({ projectId: "biomedica-609f0" });
  }
}

const db = admin.firestore();
const messaging = admin.messaging();

const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";
const MAX_CHAT_MESSAGES = 8;
const MAX_IMAGE_BASE64_LENGTH = 6_000_000;

/** Only cost-efficient chat models — blocks accidental gpt-4o / o-series / preview IDs in prod env. */
const COST_SAFE_OPENAI_MODELS = new Set([
  "gpt-4o-mini",
  "gpt-4o-mini-2024-07-18",
  "gpt-3.5-turbo",
  "gpt-3.5-turbo-0125",
]);

const ESSENTIA_RATE_LIMITS = {
  chatHourly: Number(process.env.ESSENTIA_CHAT_HOURLY_LIMIT) || 30,
  chatDaily: Number(process.env.ESSENTIA_CHAT_DAILY_LIMIT) || 120,
  searchHourly: Number(process.env.ESSENTIA_SEARCH_HOURLY_LIMIT) || 20,
  searchDaily: Number(process.env.ESSENTIA_SEARCH_DAILY_LIMIT) || 60,
};

function resolveCostSafeOpenAiModel(configured) {
  const normalized = String(configured || "")
    .trim()
    .toLowerCase();
  if (COST_SAFE_OPENAI_MODELS.has(normalized)) return normalized;
  if (normalized) {
    console.warn(
      `OpenAI model "${configured}" is not cost-safe; defaulting to gpt-4o-mini`
    );
  }
  return "gpt-4o-mini";
}

function isAnonymousFirebaseAuth(context) {
  return context?.auth?.token?.firebase?.sign_in_provider === "anonymous";
}

async function enforceAiUsageLimit({
  docId,
  collectionName,
  hourlyLimit,
  dailyLimit,
}) {
  if (!docId) return;
  const usageRef = db.collection(collectionName).doc(docId);
  const now = Date.now();
  const hourMs = 60 * 60 * 1000;
  const dayMs = 24 * hourMs;

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(usageRef);
    const data = snap.exists ? snap.data() : {};
    let hourlyCount = Number(data.hourlyCount || 0);
    let dailyCount = Number(data.dailyCount || 0);
    let hourlyWindowStart = Number(data.hourlyWindowStart || now);
    let dailyWindowStart = Number(data.dailyWindowStart || now);

    if (now - hourlyWindowStart >= hourMs) {
      hourlyCount = 0;
      hourlyWindowStart = now;
    }
    if (now - dailyWindowStart >= dayMs) {
      dailyCount = 0;
      dailyWindowStart = now;
    }

    if (hourlyCount >= hourlyLimit) {
      throw new functions.https.HttpsError(
        "resource-exhausted",
        "Essentia Assistant is busy. Please wait a few minutes and try again."
      );
    }
    if (dailyCount >= dailyLimit) {
      throw new functions.https.HttpsError(
        "resource-exhausted",
        "Daily Essentia Assistant limit reached. Please try again tomorrow."
      );
    }

    tx.set(
      usageRef,
      {
        hourlyCount: hourlyCount + 1,
        dailyCount: dailyCount + 1,
        hourlyWindowStart,
        dailyWindowStart,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  });
}

function getOpenAiApiKey() {
  const trim = (v) => String(v || "").trim();

  const fromEnv = trim(process.env.OPENAI_API_KEY);
  if (fromEnv) return fromEnv;

  try {
    const cfg = functions.config();
    const fromCfg = trim(cfg?.openai?.api_key);
    if (fromCfg) return fromCfg;
  } catch (_) {
    /* FF v7 / Gen2: functions.config() may throw */
  }

  try {
    const raw = process.env.CLOUD_RUNTIME_CONFIG;
    if (raw) {
      const parsed = JSON.parse(raw);
      const fromRuntime = trim(parsed?.openai?.api_key);
      if (fromRuntime) return fromRuntime;
    }
  } catch (_) {
    /* ignore */
  }

  const openAiCfg = runtimeConfig.openai || {};
  return trim(openAiCfg.api_key);
}

function getOpenAiConfig() {
  // Gen2: functions.config() is unavailable — prefer env, then cached runtimeConfig.
  const openAiCfg = runtimeConfig.openai || {};
  let legacy = {};
  try {
    legacy = functions.config().openai || {};
  } catch {
    legacy = {};
  }
  const apiKey = getOpenAiApiKey();
  const configuredModel =
    process.env.OPENAI_MODEL ||
    openAiCfg.model ||
    legacy.model ||
    "gpt-4o-mini";
  const model = resolveCostSafeOpenAiModel(configuredModel);
  const temperatureRaw =
    process.env.OPENAI_TEMPERATURE ||
    openAiCfg.temperature ||
    legacy.temperature;
  const temperature = temperatureRaw != null ? Number(temperatureRaw) : 0.2;
  const maxTokensRaw =
    process.env.OPENAI_MAX_TOKENS ||
    openAiCfg.max_tokens ||
    legacy.max_tokens;
  const maxTokens =
    maxTokensRaw != null ? Math.min(Math.max(Number(maxTokensRaw), 256), 800) : 512;
  return { apiKey, model, temperature, maxTokens };
}

function sanitizeChatMessages(rawMessages) {
  if (!Array.isArray(rawMessages)) return [];

  return rawMessages
    .filter((msg) => msg && (msg.role === "user" || msg.role === "assistant"))
    .map((msg) => {
      if (typeof msg.content === "string") {
        const trimmed = msg.content.trim();
        if (!trimmed) return null;
        return { role: msg.role, content: trimmed.slice(0, 8000) };
      }

      const content = Array.isArray(msg.content) ? msg.content : [];
      const textParts = [];
      const imageParts = [];

      content.forEach((part) => {
        if (!part || typeof part !== "object") return;
        if (part.type === "text" && typeof part.text === "string") {
          const trimmed = part.text.trim();
          if (!trimmed) return;
          textParts.push(trimmed.slice(0, 8000));
          return;
        }
        if (
          part.type === "image" &&
          part.source &&
          part.source.type === "base64"
        ) {
          const mediaType = String(part.source.media_type || "").trim();
          const data = String(part.source.data || "");
          if (!mediaType.startsWith("image/") || !data) return;
          if (data.length > MAX_IMAGE_BASE64_LENGTH) return;
          imageParts.push({
            type: "image_url",
            image_url: {
              url: `data:${mediaType};base64,${data}`,
            },
          });
          return;
        }
        if (part.type === "image_url" && part.image_url?.url) {
          const imageUrl = String(part.image_url.url || "");
          if (!imageUrl.startsWith("data:image/")) return;
          if (imageUrl.length > MAX_IMAGE_BASE64_LENGTH * 2) return;
          imageParts.push({
            type: "image_url",
            image_url: { url: imageUrl },
          });
        }
      });

      if (textParts.length === 0 && imageParts.length === 0) return null;

      if (imageParts.length === 0) {
        return { role: msg.role, content: textParts.join("\n") };
      }

      const safeContent = [
        ...(textParts.length > 0 ? [{ type: "text", text: textParts.join("\n") }] : []),
        ...imageParts,
      ];

      return { role: msg.role, content: safeContent };
    })
    .filter(Boolean)
    .slice(-MAX_CHAT_MESSAGES);
}

function extractOpenAiText(payload) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((part) => part?.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();
  }
  return "";
}

// ───────────────────────────────────────────────────────────────────────────
// Anthropic Claude (Essentia Assistant)
// ───────────────────────────────────────────────────────────────────────────
const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";

// API key: prefer process.env (Gen2). functions/.env is not packaged unless set
// as Cloud Function env / secret. Fall back to functions.config when on Gen1.
function getAnthropicConfig() {
  let legacy = {};
  try {
    legacy = functions.config().anthropic || {};
  } catch {
    legacy = {};
  }
  const fromRuntime = (runtimeConfig && runtimeConfig.anthropic) || {};
  const apiKey =
    process.env.ANTHROPIC_API_KEY ||
    fromRuntime.api_key ||
    legacy.api_key ||
    "";
  const model =
    process.env.ANTHROPIC_MODEL ||
    fromRuntime.model ||
    legacy.model ||
    "claude-sonnet-4-6";
  const temperatureRaw =
    process.env.ANTHROPIC_TEMPERATURE ||
    fromRuntime.temperature ||
    legacy.temperature;
  const temperature = temperatureRaw != null ? Number(temperatureRaw) : 0.35;
  const maxTokensRaw =
    process.env.ANTHROPIC_MAX_TOKENS ||
    fromRuntime.max_tokens ||
    legacy.max_tokens;
  const maxTokens =
    maxTokensRaw != null
      ? Math.min(Math.max(Number(maxTokensRaw), 256), 4096)
      : 1024;
  return { apiKey, model, temperature, maxTokens };
}

// Convert the OpenAI-style content (string OR [{type:"text"}, {type:"image_url"}])
// produced by sanitizeChatMessages into Anthropic content blocks.
function toAnthropicContent(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";

  const blocks = [];
  content.forEach((part) => {
    if (!part || typeof part !== "object") return;
    if (part.type === "text" && typeof part.text === "string") {
      const trimmed = part.text.trim();
      if (trimmed) blocks.push({ type: "text", text: trimmed });
      return;
    }
    if (part.type === "image_url" && part.image_url && part.image_url.url) {
      const url = String(part.image_url.url);
      const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(url);
      if (match) {
        blocks.push({
          type: "image",
          source: {
            type: "base64",
            media_type: match[1],
            data: match[2],
          },
        });
      }
    }
  });

  return blocks.length > 0 ? blocks : "";
}

function toAnthropicMessages(messages) {
  return messages
    .map((msg) => {
      const content = toAnthropicContent(msg.content);
      if (!content || (Array.isArray(content) && content.length === 0)) {
        return null;
      }
      return {
        role: msg.role === "assistant" ? "assistant" : "user",
        content,
      };
    })
    .filter(Boolean);
}

function extractAnthropicText(payload) {
  const content = payload?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((part) => part?.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();
  }
  return "";
}

// Configure Twilio + Gmail from process.env (firebase-functions v7 removed functions.config())
function getGmailConfig() {
  const fromRuntime = runtimeConfig.gmail || {};
  return {
    email:
      process.env.GMAIL_EMAIL ||
      fromRuntime.email ||
      "team@bmessentia.net",
    password: process.env.GMAIL_PASSWORD || fromRuntime.password || "",
  };
}

function getTwilioConfig() {
  const fromRuntime = runtimeConfig.twilio || {};
  return {
    accountSid:
      process.env.TWILIO_ACCOUNT_SID || fromRuntime.account_sid || "",
    authToken: process.env.TWILIO_AUTH_TOKEN || fromRuntime.auth_token || "",
    phoneNumber:
      process.env.TWILIO_PHONE_NUMBER || fromRuntime.phone_number || "",
  };
}

let twilioClient = null;
try {
  const twilioCfg = getTwilioConfig();
  if (twilioCfg.accountSid && twilioCfg.authToken) {
    twilioClient = twilio(twilioCfg.accountSid, twilioCfg.authToken);
  }
} catch (err) {
  console.warn("Twilio initialization skipped:", err.message);
}

const gmailCfg = getGmailConfig();
const mailTransport = nodemailer.createTransport({
  host: "smtpout.secureserver.net",
  port: 587,
  secure: false,
  requireTLS: true,
  auth: {
    user: gmailCfg.email,
    pass: gmailCfg.password,
  },
});

// Base URLs for success and cancel pages
const BASE_URL = "https://bmessentia.com";
const SUCCESS_URL = `${BASE_URL}/success?session_id={CHECKOUT_SESSION_ID}`;
const CANCEL_URL = `${BASE_URL}/cancel`;
const FREE_TRIAL_SUCCESS_URL = `${BASE_URL}/success`;

/** Checkout return URLs: localhost base in test mode, production otherwise. */
function getCheckoutReturnUrls(context, data = {}, useStripeTest = false) {
  let base = BASE_URL;
  if (useStripeTest) {
    const headers = context?.rawRequest?.headers || {};
    const candidates = [
      data?.returnOrigin,
      headers.origin,
      headers.Origin,
      headers.referer,
      headers.Referer,
    ];
    let localBase = "";
    for (const c of candidates) {
      const s = String(c || "").trim();
      if (!s) continue;
      try {
        const u = new URL(s);
        if (isLocalhostOrigin(u.origin)) {
          localBase = u.origin;
          break;
        }
      } catch (_) {
        /* ignore */
      }
    }
    base = localBase || "http://localhost:5173";
  }
  return {
    successUrl: `${base}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${base}/cancel`,
    freeTrialSuccessUrl: `${base}/success`,
  };
}

function normalizePlanSlug(input) {
  const value = (input || "").toString().trim().toLowerCase();
  if (!value) return "";
  if (value === "bmessentia_preview") return "free_trial";
  if (value === "essentia_architect_yearly") return "yearly";
  if (value === "3month_quarterly") return "quarterly";
  if (value === "free-trial") return "free_trial";
  return value;
}

// Plan type for success URL: free-trial | monthly | quarterly | yearly
function getPlanType(slug) {
  const normalizedSlug = normalizePlanSlug(slug);
  if (!normalizedSlug) return "monthly";
  if (normalizedSlug === "free_trial") return "free-trial";
  if (normalizedSlug === "yearly") return "yearly";
  if (normalizedSlug === "quarterly" || normalizedSlug === "3_months") {
    return "quarterly";
  }
  return "monthly";
}

// True only when user upgrades from monthly (or quarterly/3_months) to yearly. Else false.
function getUpgradedMonthlyToYearly(previousPlan, newPlan) {
  const prev = (previousPlan || "").toString().trim().toLowerCase();
  const newP = (newPlan || "").toString().trim().toLowerCase();
  const isMonthly = ["monthly", "3_months", "quarterly"].includes(prev);
  return newP === "yearly" && isMonthly;
}

// Validate URL format
function isValidUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

// Normalize interval string so every variant maps to a canonical form
function normalizeInterval(raw) {
  const v = (raw || "").toString().trim().toLowerCase();
  if (v === "yearly" || v === "year" || v === "1_year" || v === "annual") return "year";
  if (v === "monthly" || v === "month" || v === "1_month") return "month";
  if (v === "quarterly" || v === "3_months" || v === "3month_quarterly") return "3_months";
  if (v === "6_months" || v === "half_year") return "6_months";
  if (v === "7_days" || v === "7days" || v === "week") return "7_days";
  if (v === "4_days" || v === "4days") return "4_days";
  return v || "month";
}

// Helper function to calculate expiry date based on interval
function calculateExpiryDate(interval) {
  const normalized = normalizeInterval(interval);
  const now = new Date();
  let expiryDate;

  switch (normalized) {
    case "4_days":
      expiryDate = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);
      break;
    case "7_days":
      expiryDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      break;
    case "month":
      expiryDate = new Date(now);
      expiryDate.setMonth(expiryDate.getMonth() + 1);
      break;
    case "3_months":
      expiryDate = new Date(now);
      expiryDate.setMonth(expiryDate.getMonth() + 3);
      break;
    case "6_months":
      expiryDate = new Date(now);
      expiryDate.setMonth(expiryDate.getMonth() + 6);
      break;
    case "year":
      expiryDate = new Date(now);
      expiryDate.setFullYear(expiryDate.getFullYear() + 1);
      break;
    default:
      console.warn(`Unrecognised interval "${interval}", defaulting to 1 month`);
      expiryDate = new Date(now);
      expiryDate.setMonth(expiryDate.getMonth() + 1);
      break;
  }

  return admin.firestore.Timestamp.fromDate(expiryDate);
}

/** Map platform plan interval → Stripe Checkout recurring price_data. */
function mapIntervalToStripeRecurring(interval) {
  const n = String(interval || "month").toLowerCase();
  if (n === "year" || n === "12_months") {
    return { interval: "year", interval_count: 1 };
  }
  if (n === "3_months" || n === "quarterly") {
    return { interval: "month", interval_count: 3 };
  }
  if (n === "6_months") {
    return { interval: "month", interval_count: 6 };
  }
  // month / default — and short trials stay one-off (handled before checkout)
  return { interval: "month", interval_count: 1 };
}

async function getOrCreateStripeCustomerForUser(
  userId,
  userData = {},
  authEmail,
  useTest = false,
) {
  const stripeClient = getStripe(useTest);
  if (!stripeClient) {
    throw new Error("Stripe is not configured (missing STRIPE_SECRET_KEY)");
  }

  let customerId = userData.stripeCustomerId || null;
  const email =
    userData.email || userData.userEmail || authEmail || undefined;
  const name = userData.name || undefined;

  if (customerId) {
    try {
      await stripeClient.customers.retrieve(customerId);
      return customerId;
    } catch (_e) {
      customerId = null;
    }
  }

  if (email) {
    const customers = await stripeClient.customers.list({ email, limit: 1 });
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
      await db.collection("users").doc(userId).set(
        { stripeCustomerId: customerId },
        { merge: true }
      );
      return customerId;
    }
  }

  const created = await stripeClient.customers.create({
    email,
    name,
    metadata: { firebaseUid: userId },
  });
  customerId = created.id;
  await db.collection("users").doc(userId).set(
    { stripeCustomerId: customerId },
    { merge: true }
  );
  return customerId;
}

// Aliases for plan lookup
const PLAN_ALIASES = {
  "3_months": ["3_months", "quarterly", "3month_quarterly"],
  quarterly: ["quarterly", "3_months", "3month_quarterly"],
  "3month_quarterly": ["3month_quarterly", "quarterly", "3_months"],
  free_trial: ["free_trial", "free-trial", "bmessentia_preview"],
  "free-trial": ["free-trial", "free_trial", "bmessentia_preview"],
  bmessentia_preview: ["bmessentia_preview", "free_trial", "free-trial"],
  yearly: ["yearly", "essentia_architect_yearly"],
  essentia_architect_yearly: ["essentia_architect_yearly", "yearly"],
};

// Fallback plans when Firestore doc doesn't exist (work out of the box)
const FALLBACK_PLANS = {
  free_trial: {
    title: "BMEssentia Preview (7-Day Starter Stack)",
    price: 0,
    interval: "7_days",
    slug: "free_trial",
    trial_days: 7,
    features: [],
  },
  "free-trial": {
    title: "BMEssentia Preview (7-Day Starter Stack)",
    price: 0,
    interval: "7_days",
    slug: "free_trial",
    trial_days: 7,
    features: [],
  },
  quarterly: {
    title: "Quarterly Learning Plan",
    price: 74.97,
    interval: "3_months",
    slug: "quarterly",
    features: [],
  },
  "3_months": {
    title: "Quarterly Learning Plan",
    price: 74.97,
    interval: "3_months",
    slug: "quarterly",
    features: [],
  },
  yearly: {
    title: "Yearly · Essentia Architect",
    price: 249,
    interval: "year",
    slug: "yearly",
    features: [],
  },
};

// Derive interval from plan slug when metadata interval is missing
function getIntervalFromPlan(planSlug) {
  const n = (planSlug || "").toString().trim().toLowerCase();
  if (n === "yearly" || n === "essentia_architect_yearly") return "year";
  if (n === "quarterly" || n === "3_months" || n === "3month_quarterly") return "3_months";
  if (n === "free_trial" || n === "free-trial" || n === "bmessentia_preview") return "7_days";
  return "month";
}

// Ensure canonical plans always use their correct interval regardless of metadata/config drift.
function resolveIntervalForPlan(planSlug, requestedInterval) {
  const normalizedPlan = normalizePlanSlug(planSlug);
  if (normalizedPlan === "yearly") return "year";
  if (normalizedPlan === "quarterly" || normalizedPlan === "3_months" || normalizedPlan === "3month_quarterly") {
    return "3_months";
  }
  if (normalizedPlan === "free_trial" || normalizedPlan === "free-trial" || normalizedPlan === "bmessentia_preview") {
    return "7_days";
  }
  return normalizeInterval(requestedInterval || getIntervalFromPlan(normalizedPlan));
}

// Shared: apply subscription update from a Stripe checkout session (used by webhook and confirmCheckoutSession)
async function applySubscriptionFromSession(session, stripeClientOverride = null) {
  const stripeApi = stripeClientOverride || getStripe(false) || stripe;
  const { client_reference_id: userId, metadata } = session;
  const plan = metadata?.plan != null ? String(metadata.plan).trim() : "";
  const amount = metadata?.amount != null ? metadata.amount : null;
  const rawInterval = metadata?.interval != null ? String(metadata.interval) : null;
  const interval = resolveIntervalForPlan(plan, rawInterval);
  const couponCode = metadata?.couponCode;
  const discountPercentage = metadata?.discountPercentage;
  const discountType = metadata?.discountType;
  const discountIndex = metadata?.discountIndex != null ? parseInt(metadata.discountIndex, 10) : -1;
  const vatAmount = metadata?.vatAmount;
  const externalDiscountId = metadata?.externalDiscountId || null;

  if (!userId || !plan) {
    throw new Error("Missing required metadata: userId and plan");
  }

  const planResult = await getPlan(plan);
  if (!planResult) {
    throw new Error(`Plan ${plan} not found`);
  }

  const userDoc = await db.collection("users").doc(userId).get();
  if (!userDoc.exists) {
    throw new Error("User not found");
  }

  const previousPlan = userDoc.data().subscriptionPlan?.plan;
  const upgradedMonthlyToYearly = getUpgradedMonthlyToYearly(previousPlan, plan);
  const existingStack = userDoc.data().selectedPrebuildStack;

  let expiryDate = calculateExpiryDate(interval);
  let stripeSubscriptionId = null;
  let autoRenew =
    session.mode === "subscription" ||
    String(metadata?.autoRenew || "").toLowerCase() === "true";

  if (session.subscription) {
    const subRef = session.subscription;
    stripeSubscriptionId =
      typeof subRef === "object" && subRef?.id
        ? String(subRef.id)
        : String(subRef);
    try {
      const sub =
        typeof subRef === "object" && subRef?.current_period_end
          ? subRef
          : await stripeApi.subscriptions.retrieve(stripeSubscriptionId);
      if (sub?.current_period_end) {
        expiryDate = admin.firestore.Timestamp.fromDate(
          new Date(sub.current_period_end * 1000)
        );
      }
      autoRenew =
        sub.status !== "canceled" && sub.cancel_at_period_end !== true;
    } catch (subErr) {
      console.warn(
        `Could not load Stripe subscription ${stripeSubscriptionId}:`,
        subErr.message
      );
    }
  }

  const subscriptionData = {
    subscriptionPlan: {
      plan,
      status: "active",
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      checkoutSessionId: session.id,
      expiryDate,
      interval: String(interval),
      autoRenew: !!autoRenew,
      ...(stripeSubscriptionId && { stripeSubscriptionId }),
      ...(amount != null && amount !== "" && { amount: parseInt(amount, 10) }),
      ...(vatAmount != null && vatAmount !== "" && { vatAmount: parseInt(vatAmount, 10) }),
      ...(couponCode && {
        couponCode,
        discountPercentage: discountPercentage != null ? parseInt(discountPercentage, 10) : undefined,
      }),
      ...(discountType === "external" && {
        discountPercentage: discountPercentage != null ? parseInt(discountPercentage, 10) : undefined,
        externalDiscountId: externalDiscountId || "",
      }),
    },
    upgradedMonthlyToYearly,
  };
  // Architect is full-platform. Drop a leftover monthly/trial cycle stack only
  // after yearly payment succeeds — never before Stripe (cancel must keep it).
  if (
    normalizePlanSlug(plan) === "yearly" &&
    existingStack &&
    existingStack.yearlyStack !== true
  ) {
    subscriptionData.selectedPrebuildStack =
      admin.firestore.FieldValue.delete();
  }
  if (session.customer) {
    subscriptionData.stripeCustomerId = String(session.customer);
  }

  const paymentHistoryData = {
    userId,
    plan,
    status: "active",
    checkoutSessionId: session.id,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    expiryDate,
    interval: String(interval),
    autoRenew: !!autoRenew,
    ...(stripeSubscriptionId && { stripeSubscriptionId }),
    ...(amount != null && amount !== "" && { amount: parseInt(amount, 10) }),
    ...(vatAmount != null && vatAmount !== "" && { vatAmount: parseInt(vatAmount, 10) }),
    ...(couponCode && {
      couponCode,
      discountPercentage: discountPercentage != null ? parseInt(discountPercentage, 10) : undefined,
    }),
    ...(discountType === "external" && {
      discountPercentage: discountPercentage != null ? parseInt(discountPercentage, 10) : undefined,
      externalDiscountId: externalDiscountId || "",
    }),
  };

  const batch = db.batch();
  const userRef = db.collection("users").doc(userId);
  batch.update(userRef, subscriptionData);
  batch.set(db.collection("paymentHistory").doc(), paymentHistoryData);

  // Admin Company Reports — paid subscription notification (AUG21)
  const userEmail = userDoc.data()?.email || null;
  batch.set(db.collection("companyReports").doc(), {
    type: "paid",
    email: userEmail,
    userId,
    plan,
    amount:
      amount != null && amount !== "" ? parseInt(amount, 10) : null,
    tasteType: null,
    visitorId: null,
    itemId: null,
    itemTitle: null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  if (discountType === "oneTime" && discountIndex >= 0 && couponCode) {
    const discountsDocRef = db.collection("Discounts").doc(userId);
    const discountsDoc = await discountsDocRef.get();
    if (discountsDoc.exists) {
      const discountsData = discountsDoc.data();
      const oneTimeDiscounts = discountsData.oneTime || [];
      const discountToDeleteIndex = oneTimeDiscounts.findIndex(
        (d) => d.couponCode === couponCode && d.isActive
      );
      if (discountToDeleteIndex >= 0) {
        const updatedOneTime = oneTimeDiscounts.filter((_, index) => index !== discountToDeleteIndex);
        batch.update(discountsDocRef, {
          oneTime: updatedOneTime,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    }
  }

  if (discountType === "external") {
    batch.update(userRef, { externaluserdisocunt: admin.firestore.FieldValue.delete() });
    if (externalDiscountId) {
      const redeemRef = db.collection("redeem_discounts").doc(externalDiscountId);
      batch.update(redeemRef, {
        isRedeemed: true,
        redeemedAt: admin.firestore.FieldValue.serverTimestamp(),
        redeemedBy: userId,
      });
    }
  }

  await batch.commit();
  return { userId, plan };
}

/** Extend / sync entitlement when a Stripe subscription invoice is paid (auto-renew). */
async function applySubscriptionRenewalFromInvoice(invoice) {
  if (!invoice?.subscription) {
    return { skipped: true, reason: "no_subscription" };
  }
  if (String(invoice.billing_reason || "") === "subscription_create") {
    // Initial checkout already applied via checkout.session.completed
    return { skipped: true, reason: "subscription_create" };
  }

  const subId = String(invoice.subscription);
  const sub = await stripe.subscriptions.retrieve(subId);
  const userId =
    sub.metadata?.firebaseUid ||
    invoice.metadata?.firebaseUid ||
    null;
  if (!userId) {
    // Fallback: find user by stripeCustomerId
    if (invoice.customer) {
      const q = await db
        .collection("users")
        .where("stripeCustomerId", "==", String(invoice.customer))
        .limit(1)
        .get();
      if (!q.empty) {
        return applyRenewalForUser(q.docs[0].id, sub, invoice);
      }
    }
    throw new Error(`No firebaseUid on subscription ${subId}`);
  }
  return applyRenewalForUser(userId, sub, invoice);
}

async function applyRenewalForUser(userId, sub, invoice) {
  const userRef = db.collection("users").doc(userId);
  const userDoc = await userRef.get();
  if (!userDoc.exists) throw new Error(`User ${userId} not found`);

  const existing = userDoc.data().subscriptionPlan || {};
  const plan = sub.metadata?.plan || existing.plan;
  const interval =
    resolveIntervalForPlan(plan, sub.metadata?.interval || existing.interval) ||
    existing.interval ||
    "month";
  const expiryDate = sub.current_period_end
    ? admin.firestore.Timestamp.fromDate(new Date(sub.current_period_end * 1000))
    : calculateExpiryDate(interval);
  const autoRenew = sub.status !== "canceled" && sub.cancel_at_period_end !== true;
  const amount =
    invoice.amount_paid != null
      ? invoice.amount_paid
      : existing.amount != null
        ? existing.amount
        : null;

  const batch = db.batch();
  batch.update(userRef, {
    "subscriptionPlan.status": "active",
    "subscriptionPlan.updatedAt": admin.firestore.FieldValue.serverTimestamp(),
    "subscriptionPlan.expiryDate": expiryDate,
    "subscriptionPlan.autoRenew": autoRenew,
    "subscriptionPlan.stripeSubscriptionId": String(sub.id),
    ...(plan && { "subscriptionPlan.plan": plan }),
    ...(interval && { "subscriptionPlan.interval": String(interval) }),
    ...(amount != null && { "subscriptionPlan.amount": amount }),
    ...(invoice.customer && { stripeCustomerId: String(invoice.customer) }),
  });
  batch.set(db.collection("paymentHistory").doc(), {
    userId,
    plan: plan || existing.plan || "",
    status: "active",
    type: "auto_renew",
    stripeSubscriptionId: String(sub.id),
    stripeInvoiceId: invoice.id || null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    expiryDate,
    interval: String(interval),
    autoRenew,
    ...(amount != null && { amount }),
  });
  await batch.commit();
  return { userId, plan, renewed: true };
}

async function syncSubscriptionStatusFromStripe(sub) {
  const userId = sub?.metadata?.firebaseUid;
  let uid = userId;
  if (!uid && sub?.customer) {
    const q = await db
      .collection("users")
      .where("stripeCustomerId", "==", String(sub.customer))
      .limit(1)
      .get();
    if (!q.empty) uid = q.docs[0].id;
  }
  if (!uid) return { skipped: true };

  const autoRenew = sub.status === "active" && sub.cancel_at_period_end !== true;
  const expiryDate = sub.current_period_end
    ? admin.firestore.Timestamp.fromDate(new Date(sub.current_period_end * 1000))
    : null;
  const updates = {
    "subscriptionPlan.autoRenew": autoRenew,
    "subscriptionPlan.stripeSubscriptionId": String(sub.id),
    "subscriptionPlan.updatedAt": admin.firestore.FieldValue.serverTimestamp(),
  };
  if (expiryDate) updates["subscriptionPlan.expiryDate"] = expiryDate;
  if (sub.status === "canceled" || sub.status === "unpaid") {
    // Access remains until period end when cancel_at_period_end was used;
    // only force expire when Stripe says canceled and period already ended.
    const ended =
      !sub.current_period_end ||
      sub.current_period_end * 1000 <= Date.now();
    if (ended || sub.status === "unpaid") {
      updates["subscriptionPlan.status"] = "expired";
      updates["subscriptionPlan.autoRenew"] = false;
    }
  }
  await db.collection("users").doc(uid).update(updates);
  return { userId: uid, autoRenew };
}

// Find plan by document ID or by slug; tries aliases; returns { doc, data } or null
async function getPlan(planIdOrSlug) {
  const idsToTry = [planIdOrSlug, ...(PLAN_ALIASES[planIdOrSlug] || [])].filter((v, i, a) => a.indexOf(v) === i);
  for (const id of idsToTry) {
    const byId = await db.collection("subscription_Set").doc(id).get();
    if (byId.exists) return { doc: byId, data: byId.data() };
    const bySlug = await db.collection("subscription_Set").where("slug", "==", id).limit(1).get();
    if (!bySlug.empty) {
      const doc = bySlug.docs[0];
      return { doc, data: doc.data() };
    }
  }
  // Fallback: use built-in plan for quarterly when no Firestore doc exists
  const fallback = FALLBACK_PLANS[planIdOrSlug];
  if (fallback) {
    console.log(`Using fallback plan for ${planIdOrSlug}`);
    return { doc: null, data: fallback };
  }
  return null;
}

// Create Stripe Checkout Session (also handles session confirmation when confirmSessionId is provided)
exports.createCheckoutSession = onCall(
  async (data, context) => {
    // Ensure user is authenticated
    if (!context.auth) {
      console.error("Unauthenticated request");
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Authentication required"
      );
    }

    const useStripeTest = shouldUseStripeTestMode(context, data || {});
    const stripeClient = getStripe(useStripeTest);
    if (!stripeClient) {
      console.error(
        "createCheckoutSession: Stripe is not configured (missing STRIPE_SECRET_KEY)",
      );
      throw new functions.https.HttpsError(
        "failed-precondition",
        "Checkout is temporarily unavailable. Please try again later."
      );
    }
    if (useStripeTest) {
      console.log("createCheckoutSession: using Stripe TEST key (localhost)");
    }
    const checkoutUrls = getCheckoutReturnUrls(context, data || {}, useStripeTest);

    // ── Confirmation mode: verify a completed Stripe session and apply the subscription ──
    if (data.confirmSessionId) {
      try {
        const session = await stripeClient.checkout.sessions.retrieve(
          String(data.confirmSessionId).trim(),
          { expand: ["subscription"] }
        );
        if (session.payment_status !== "paid") {
          throw new functions.https.HttpsError("failed-precondition", "Session is not paid");
        }
        if (session.client_reference_id !== context.auth.uid) {
          throw new functions.https.HttpsError("permission-denied", "Session does not belong to this user");
        }
        const result = await applySubscriptionFromSession(session, stripeClient);
        console.log(`confirmSession: updated user ${result.userId} to plan ${result.plan}`);
        return { confirmed: true, plan: result.plan };
      } catch (err) {
        if (err instanceof functions.https.HttpsError) throw err;
        console.error("confirmSession error:", err.message);
        throw new functions.https.HttpsError("internal", err.message || "Failed to confirm session");
      }
    }

    // ── Normal checkout mode ──
    const { planId, userId, couponCode, useExternalDiscount } = data;
    console.log(
      `Received request: planId=${planId}, userId=${userId}, couponCode=${couponCode}, useExternalDiscount=${useExternalDiscount}`
    );

    // Validate input
    if (!planId || !userId || userId !== context.auth.uid) {
      console.error("Invalid input data", {
        planId,
        userId,
        authUid: context.auth.uid,
      });
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Invalid plan or user ID"
      );
    }

    try {
      // Get user data
      const userDoc = await db.collection("users").doc(userId).get();
      if (!userDoc.exists) {
        console.error(`User not found: ${userId}`);
        throw new functions.https.HttpsError("not-found", "User not found");
      }

      const { email } = userDoc.data();
      if (!email) {
        console.error(`User ${userId} has no email`);
        throw new functions.https.HttpsError(
          "failed-precondition",
          "User email not set"
        );
      }

      console.log(`Processing for user ${userId} with ${email}`);

      // Fetch the subscription plan from Firestore (or use fallback for quarterly)
      const planResult = await getPlan(planId);

      if (!planResult) {
        console.error(`Plan ${planId} not found in subscription_Set`);
        throw new functions.https.HttpsError(
          "not-found",
          `Plan ${planId} not found`
        );
      }

      const planData = planResult.data;
      console.log(`Plan data for ${planId}:`, planData);

      // Validate required plan fields (price can be 0 for free trial)
      if (
        !planData.title ||
        (planData.price === undefined || planData.price === null) ||
        !planData.interval
      ) {
        console.error(`Invalid plan data for ${planId}:`, planData);
        throw new functions.https.HttpsError(
          "invalid-argument",
          "Invalid plan configuration"
        );
      }

      const planSlug = normalizePlanSlug(planData.slug || planId);
      const checkoutInterval = resolveIntervalForPlan(planSlug, planData.interval || "month");
      const planConfig = {
        amount: Math.round(Number(planData.price) * 100), // Convert to cents
        description: planData.title,
        interval: checkoutInterval,
        ...(planData.trial_days && { trial_days: planData.trial_days }),
      };

      // Check for discount if couponCode is provided
      let discountPercentage = 0;
      let discountType = null; // 'permanent' or 'oneTime' or 'external'
      let discountIndex = -1;
      let finalCouponCode = couponCode || null; // Use let so we can reassign if needed
      let externalDiscountId = null;
      
      if (useExternalDiscount) {
        // Check externaluserdisocunt map in user document
        const userData = userDoc.data();
        const extDiscount = userData.externaluserdisocunt;
        if (extDiscount && extDiscount.value && extDiscount.type === "percentage") {
          discountPercentage = Number(extDiscount.value);
          discountType = 'external';
          externalDiscountId = extDiscount.discountId || null;
          console.log(`External user discount found: ${discountPercentage}%, discountId: ${externalDiscountId}`);
        } else {
          console.warn(`useExternalDiscount flag set but no valid externaluserdisocunt found for user ${userId}`);
        }
      } else if (finalCouponCode) {
        // Check Discounts collection (new structure)
        const discountsDocRef = db.collection("Discounts").doc(userId);
        const discountsDoc = await discountsDocRef.get();
        
        if (!discountsDoc.exists) {
          console.error(
            `No discounts document found for user ${userId}`
          );
          throw new functions.https.HttpsError(
            "invalid-argument",
            "Invalid coupon code"
          );
        }
        
        const discountsData = discountsDoc.data();
        const permanentDiscounts = discountsData.permanent || [];
        const oneTimeDiscounts = discountsData.oneTime || [];
        
        // Check permanent discounts first
        let foundDiscount = null;
        permanentDiscounts.forEach((discount, index) => {
          if (discount.couponCode === finalCouponCode && discount.isActive) {
            foundDiscount = discount;
            discountType = 'permanent';
            discountIndex = index;
          }
        });
        
        // Check one-time discounts if not found in permanent
        if (!foundDiscount) {
          oneTimeDiscounts.forEach((discount, index) => {
            if (discount.couponCode === finalCouponCode && discount.isActive) {
              // Check if expired
              let isExpired = false;
              if (discount.expiresAt) {
                const expiryMs = discount.expiresAt.toMillis ? discount.expiresAt.toMillis() : 
                                (discount.expiresAt._seconds * 1000);
                isExpired = Date.now() >= expiryMs;
              }
              
              if (!isExpired) {
                foundDiscount = discount;
                discountType = 'oneTime';
                discountIndex = index;
              }
            }
          });
        }
        
        if (!foundDiscount) {
          console.error(
            `No valid discount found for user ${userId} with coupon ${finalCouponCode}`
          );
          throw new functions.https.HttpsError(
            "invalid-argument",
            "Invalid coupon code"
          );
        }
        
        discountPercentage = foundDiscount.discountPercentage;
      } else if (data.discountType && data.discountIndex >= 0) {
        // Direct discount reference (from subscription.jsx)
        discountType = data.discountType;
        discountIndex = data.discountIndex;
        
        const discountsDocRef = db.collection("Discounts").doc(userId);
        const discountsDoc = await discountsDocRef.get();
        
        if (discountsDoc.exists) {
          const discountsData = discountsDoc.data();
          const discountArray = discountType === 'permanent' 
            ? discountsData.permanent || []
            : discountsData.oneTime || [];
          
          if (discountArray[discountIndex]) {
            const discount = discountArray[discountIndex];
            discountPercentage = discount.discountPercentage;
            finalCouponCode = discount.couponCode || "";
          }
        }
      }

      // Apply discount to amount
      let finalAmount = planConfig.amount;
      if (discountPercentage > 0) {
        finalAmount = Math.round(finalAmount * (1 - discountPercentage / 100));
        console.log(
          `Applied ${discountPercentage}% discount. Original amount: ${planConfig.amount} cents, Discounted amount: ${finalAmount} cents`
        );
      }

      // Apply 5% VAT to final amount for paid plans.
      const vatRate = 0.05;
      const vatAmount = Math.round(finalAmount * vatRate);
      finalAmount += vatAmount;
      console.log(
        `Applied 5% VAT. VAT amount: ${vatAmount} cents, Final amount with VAT: ${finalAmount} cents`
      );

      // Validate URLs
      if (
        !isValidUrl(checkoutUrls.successUrl.replace("{CHECKOUT_SESSION_ID}", "test")) ||
        !isValidUrl(checkoutUrls.cancelUrl) ||
        !isValidUrl(checkoutUrls.freeTrialSuccessUrl)
      ) {
        console.error("Invalid URLs configured", {
          SUCCESS_URL: checkoutUrls.successUrl,
          CANCEL_URL: checkoutUrls.cancelUrl,
          FREE_TRIAL_SUCCESS_URL: checkoutUrls.freeTrialSuccessUrl,
        });
        throw new functions.https.HttpsError(
          "internal",
          "Invalid URL configuration"
        );
      }

      // For free trial plans (no Stripe checkout - activate directly)
      if (planData.trial_days && planData.price === 0) {
        console.log(`Creating free trial for user ${userId}`);
        try {
          const interval = resolveIntervalForPlan(planSlug, planData.interval || "7_days");
          const checkoutSessionId = `free_trial_${Date.now()}_${userId}`;
          const subscriptionData = {
            subscriptionPlan: {
              plan: planSlug,
              status: "active",
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
              checkoutSessionId,
              expiryDate: calculateExpiryDate(interval),
              amount: 0,
              interval,
              vatAmount: 0,
              ...(finalCouponCode && {
                couponCode: finalCouponCode,
                discountPercentage: parseInt(discountPercentage),
              }),
              ...(discountType === 'external' && {
                discountPercentage: parseInt(discountPercentage),
                externalDiscountId: externalDiscountId || '',
              }),
            },
            upgradedMonthlyToYearly: false,
          };

          const paymentHistoryData = {
            userId,
            plan: planSlug,
            status: "active",
            checkoutSessionId,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            expiryDate: calculateExpiryDate(interval),
            amount: 0,
            interval,
            vatAmount: 0,
            ...(finalCouponCode && {
              couponCode: finalCouponCode,
              discountPercentage: parseInt(discountPercentage),
            }),
            ...(discountType === 'external' && {
              discountPercentage: parseInt(discountPercentage),
              externalDiscountId: externalDiscountId || '',
            }),
          };

          // Perform Firestore updates in a batch
          const batch = db.batch();
          
          // Update subscriptionPlan using updateDoc to preserve other user fields
          const userRef = db.collection("users").doc(userId);
          batch.update(userRef, subscriptionData);
          
          // Create payment history
          batch.set(db.collection("paymentHistory").doc(), paymentHistoryData);

          // Clear externaluserdisocunt and update redeem_discounts if external discount was used
          if (discountType === 'external') {
            batch.update(userRef, { externaluserdisocunt: admin.firestore.FieldValue.delete() });
            console.log(`Clearing externaluserdisocunt for user ${userId}`);
            
            if (externalDiscountId) {
              const redeemRef = db.collection("redeem_discounts").doc(externalDiscountId);
              batch.update(redeemRef, {
                isRedeemed: true,
                redeemedAt: admin.firestore.FieldValue.serverTimestamp(),
                redeemedBy: userId,
              });
              console.log(`Marking redeem_discounts/${externalDiscountId} as redeemed`);
            }
          }

          await batch.commit();
          console.log(
            `Free trial set and payment history created for user ${userId}`
          );
          return { url: `${checkoutUrls.freeTrialSuccessUrl}?plan_type=free-trial` };
        } catch (error) {
          console.error(
            `Failed to set free trial for user ${userId}: ${error.message}`
          );
          throw new functions.https.HttpsError(
            "internal",
            `Failed to set free trial: ${error.message}`
          );
        }
      }

      // Create Stripe Checkout Session for paid plans (recurring = auto-renew)
      const planType = getPlanType(planSlug);
      console.log(
        `Creating Stripe Checkout Session for plan ${planId} (plan_type=${planType}) with amount ${finalAmount} cents`
      );
      const userData = userDoc.data() || {};
      const customerId = await getOrCreateStripeCustomerForUser(
        userId,
        userData,
        email,
        useStripeTest,
      );
      const recurring = mapIntervalToStripeRecurring(planConfig.interval);
      const sessionMetadata = {
        plan: String(planSlug),
        amount: String(finalAmount),
        interval: String(planConfig.interval),
        autoRenew: "true",
        firebaseUid: String(userId),
        ...(vatAmount > 0 && { vatAmount: String(vatAmount) }),
        ...(finalCouponCode && {
          couponCode: finalCouponCode,
          discountPercentage: String(discountPercentage),
          discountType: discountType || "",
          discountIndex: discountIndex >= 0 ? String(discountIndex) : "",
        }),
        ...(discountType === "external" && {
          discountType: "external",
          discountPercentage: String(discountPercentage),
          externalDiscountId: String(externalDiscountId || ""),
        }),
      };
      const session = await stripeClient.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: planConfig.description,
                metadata: { plan: planSlug },
              },
              unit_amount: finalAmount,
              recurring,
            },
            quantity: 1,
          },
        ],
        mode: "subscription",
        success_url: `${checkoutUrls.successUrl}&plan_type=${planType}`,
        cancel_url: `${checkoutUrls.cancelUrl}?plan=${encodeURIComponent(planSlug)}`,
        client_reference_id: userId,
        metadata: sessionMetadata,
        subscription_data: {
          metadata: sessionMetadata,
        },
      });

      console.log(
        `Checkout session created: ${session.id}, URL: ${session.url}`
      );
      return { url: session.url };
    } catch (error) {
      console.error(
        `Error creating checkout session for user ${userId}: ${error.message}`,
        error
      );
      const msg = String(error?.message || "");
      if (/PERMISSION_DENIED|Missing or insufficient permissions/i.test(msg)) {
        throw new functions.https.HttpsError(
          "internal",
          "Checkout backend cannot access Firestore (PERMISSION_DENIED for the Cloud Functions service account). Grant roles/datastore.user (or Firebase Admin) to the runtime service account, then retry."
        );
      }
      throw new functions.https.HttpsError(
        "internal",
        `Failed to create checkout session: ${error.message}`
      );
    }
  }
);

// HTTP wrapper for browsers/environments that fail callable CORS preflight.
exports.createCheckoutSessionHttp = onRequest(async (req, res) => {
  const allowedOrigins = new Set([
    "https://bmessentia.com",
    "https://www.bmessentia.com",
    "http://localhost:3000",
    "http://localhost:5173",
  ]);

  const origin = req.get("origin");
  const corsOrigin = allowedOrigins.has(origin) ? origin : "https://bmessentia.com";
  res.set("Access-Control-Allow-Origin", corsOrigin);
  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const authHeader = String(req.get("authorization") || "");
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";

    if (!token) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const decoded = await admin.auth().verifyIdToken(token);
    const body = req.body || {};
    const payload =
      body && typeof body === "object" && body.data && typeof body.data === "object"
        ? body.data
        : body;

    if (payload?.userId && payload.userId !== decoded.uid) {
      return res.status(403).json({ error: "Invalid user context" });
    }

    const localTest =
      isLocalhostOrigin(origin) ||
      (payload?.stripeTestMode === true &&
        isLocalhostOrigin(payload?.returnOrigin));
    const safePayload = {
      ...(payload || {}),
      userId: decoded.uid,
      ...(localTest
        ? {
            stripeTestMode: true,
            ...(payload?.returnOrigin
              ? { returnOrigin: payload.returnOrigin }
              : isLocalhostOrigin(origin)
                ? { returnOrigin: origin }
                : {}),
          }
        : { stripeTestMode: false }),
    };

    const projectId =
      process.env.GCLOUD_PROJECT || admin.app().options.projectId || "biomedica-609f0";
    const callableUrl = `https://us-central1-${projectId}.cloudfunctions.net/createCheckoutSession`;

    const callableResponse = await axios.post(
      callableUrl,
      { data: safePayload },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          ...(origin ? { Origin: origin } : {}),
        },
        timeout: 30000,
      }
    );

    const result = callableResponse?.data?.result ?? callableResponse?.data ?? {};
    return res.status(200).json(result);
  } catch (error) {
    const backendMessage =
      error?.response?.data?.error?.message ||
      error?.response?.data?.error ||
      error?.message ||
      "Failed to create checkout session";
    console.error("createCheckoutSessionHttp error:", backendMessage, error?.response?.data || "");
    return res.status(500).json({ error: backendMessage });
  }
});

// Confirm checkout session from success page (fallback when webhook hasn't updated user yet)
exports.confirmCheckoutSession = onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }
  const { session_id: sessionId } = data;
  if (!sessionId || typeof sessionId !== "string") {
    throw new functions.https.HttpsError("invalid-argument", "session_id is required");
  }
  const useStripeTest = shouldUseStripeTestMode(context, data || {});
  const stripeClient = getStripe(useStripeTest);
  if (!stripeClient) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Checkout is temporarily unavailable. Please try again later.",
    );
  }
  try {
    const session = await stripeClient.checkout.sessions.retrieve(sessionId.trim(), {
      expand: [],
    });
    if (session.payment_status !== "paid") {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "Session is not paid"
      );
    }
    const userId = session.client_reference_id;
    if (!userId || userId !== context.auth.uid) {
      throw new functions.https.HttpsError(
        "permission-denied",
        "Session does not belong to this user"
      );
    }
    const result = await applySubscriptionFromSession(session, stripeClient);
    console.log(`confirmCheckoutSession: updated user ${result.userId} to plan ${result.plan}`);
    return { success: true, plan: result.plan };
  } catch (err) {
    if (err instanceof functions.https.HttpsError) throw err;
    console.error("confirmCheckoutSession error:", err.message);
    throw new functions.https.HttpsError(
      "internal",
      err.message || "Failed to confirm checkout session"
    );
  }
});

// Create Stripe Customer Portal session for billing management
exports.createBillingPortalSession = onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }
  const useStripeTest = shouldUseStripeTestMode(context, data || {});
  const stripeClient = getStripe(useStripeTest);
  if (!stripeClient) {
    console.error("createBillingPortalSession: Stripe is not configured (missing STRIPE_SECRET_KEY)");
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Billing is temporarily unavailable. Please try again later."
    );
  }
  if (useStripeTest) {
    console.log("createBillingPortalSession: using Stripe TEST key (localhost)");
  }

  try {
    const userId = context.auth.uid;
    const returnUrl = data?.returnUrl;
    if (returnUrl && !isValidUrl(returnUrl)) {
      throw new functions.https.HttpsError("invalid-argument", "Invalid returnUrl");
    }
    const userRef = db.collection("users").doc(userId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      throw new functions.https.HttpsError("not-found", "User not found");
    }

    const userData = userSnap.data() || {};
    let customerId = userData.stripeCustomerId;
    if (!customerId) {
      const email =
        userData.email ||
        userData.userEmail ||
        context.auth.token?.email;
      if (email) {
        const customers = await stripeClient.customers.list({ email, limit: 1 });
        if (customers.data.length > 0) {
          customerId = customers.data[0].id;
          await userRef.update({ stripeCustomerId: customerId });
        }
      }
    }

    if (!customerId) {
      const email = userData.email || userData.userEmail || context.auth.token?.email || undefined;
      const name = userData.name || context.auth.token?.name || undefined;
      const createdCustomer = await stripeClient.customers.create({
        email,
        name,
        metadata: {
          firebaseUid: userId,
        },
      });
      customerId = createdCustomer.id;
      await userRef.set(
        {
          stripeCustomerId: customerId,
        },
        { merge: true }
      );
    }

    const session = await stripeClient.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl || `${BASE_URL}/my-sub`,
    });

    return { url: session.url };
  } catch (error) {
    if (error instanceof functions.https.HttpsError) throw error;
    const msg = String(error?.message || error || "");
    console.error("createBillingPortalSession error:", msg, error);
    // Stripe Customer Portal not activated in Dashboard
    if (/no configuration provided|customer portal/i.test(msg)) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "Stripe Customer Portal is not configured. Activate it in Stripe Dashboard → Settings → Billing → Customer portal."
      );
    }
    // Cloud Function service account missing Firestore IAM
    if (/PERMISSION_DENIED|Missing or insufficient permissions/i.test(msg)) {
      throw new functions.https.HttpsError(
        "internal",
        "Billing portal backend cannot access user data (Firestore permission denied for the Cloud Functions service account). Grant roles/datastore.user to the function runtime service account."
      );
    }
    throw new functions.https.HttpsError(
      "internal",
      msg || "Unable to open billing portal"
    );
  }
});

// Update handleStripeWebhook to store discount information
exports.handleStripeWebhook = onRequest(async (req, res) => {
  const sig = req.headers["stripe-signature"];
  const webhookSecret = getStripeWebhookSecret();

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.rawBody, sig, webhookSecret);
    console.log(`Received webhook event: ${event.type}, ID: ${event.id}`);
  } catch (err) {
    console.error(`Webhook signature verification failed: ${err.message}`);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      console.log(`Processing checkout.session.completed for session ${session.id}`, session.metadata);
      try {
        const result = await applySubscriptionFromSession(session);
        console.log(`Successfully updated subscription for user ${result.userId} to ${result.plan}`);
      } catch (applyErr) {
        console.error("applySubscriptionFromSession failed:", applyErr.message);
        return res.status(400).send(applyErr.message || "Failed to apply subscription");
      }
      return res.status(200).json({ received: true });
    } else if (event.type === "payment_intent.succeeded") {
      const paymentIntent = event.data.object;
      console.log(
        `Processing payment_intent.succeeded for payment intent ${paymentIntent.id}`
      );

      const sessions = await stripe.checkout.sessions.list({
        payment_intent: paymentIntent.id,
        limit: 1,
      });

      if (sessions.data.length === 0) {
        // Subscription renewals often have no checkout session — handled by invoice.paid
        console.log(
          `No checkout session for payment intent ${paymentIntent.id}; skipping (likely subscription invoice)`
        );
        return res.status(200).json({ received: true });
      }

      const session = sessions.data[0];
      if (session.mode === "subscription") {
        // Entitlement already applied on checkout.session.completed / invoice.paid
        return res.status(200).json({ received: true });
      }
      console.log(`Associated checkout session: ${session.id}`, session.metadata);
      try {
        const result = await applySubscriptionFromSession(session);
        console.log(`Successfully updated subscription for user ${result.userId} to ${result.plan} (via payment_intent.succeeded)`);
      } catch (applyErr) {
        console.error("applySubscriptionFromSession failed (payment_intent):", applyErr.message);
        return res.status(400).send(applyErr.message || "Failed to apply subscription");
      }
      return res.status(200).json({ received: true });
    } else if (
      event.type === "invoice.paid" ||
      event.type === "invoice.payment_succeeded"
    ) {
      const invoice = event.data.object;
      try {
        const result = await applySubscriptionRenewalFromInvoice(invoice);
        console.log("invoice.paid handled:", result);
      } catch (invErr) {
        console.error("applySubscriptionRenewalFromInvoice failed:", invErr.message);
        return res.status(400).send(invErr.message || "Failed to apply renewal");
      }
      return res.status(200).json({ received: true });
    } else if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const sub = event.data.object;
      try {
        const result = await syncSubscriptionStatusFromStripe(sub);
        console.log(`${event.type} synced:`, result);
      } catch (subErr) {
        console.error("syncSubscriptionStatusFromStripe failed:", subErr.message);
        return res.status(400).send(subErr.message || "Failed to sync subscription");
      }
      return res.status(200).json({ received: true });
    }

    console.log(`Unhandled event type: ${event.type}`);
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error(`Error processing webhook event ${event.type}:`, error);
    return res.status(500).send(`Webhook processing error: ${error.message}`);
  }
});

// Turn off Stripe auto-renew (cancel_at_period_end); access stays until expiryDate
exports.cancelAutoRenewSubscription = onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }
  const userId = context.auth.uid;
  const userRef = db.collection("users").doc(userId);
  const userSnap = await userRef.get();
  if (!userSnap.exists) {
    throw new functions.https.HttpsError("not-found", "User not found");
  }
  const plan = userSnap.data().subscriptionPlan || {};
  const subId = plan.stripeSubscriptionId;
  if (!subId) {
    // Legacy one-time grants: expire immediately (previous behavior)
    await userRef.update({
      "subscriptionPlan.status": "expired",
      "subscriptionPlan.autoRenew": false,
      "subscriptionPlan.updatedAt": admin.firestore.FieldValue.serverTimestamp(),
    });
    return { cancelled: true, mode: "legacy_expire" };
  }

  try {
    await stripe.subscriptions.update(String(subId), {
      cancel_at_period_end: true,
    });
  } catch (err) {
    console.error("Stripe cancel_at_period_end failed:", err.message);
    throw new functions.https.HttpsError(
      "internal",
      err.message || "Failed to cancel auto-renew"
    );
  }

  await userRef.update({
    "subscriptionPlan.autoRenew": false,
    "subscriptionPlan.updatedAt": admin.firestore.FieldValue.serverTimestamp(),
  });
  return { cancelled: true, mode: "cancel_at_period_end", keepAccessUntil: plan.expiryDate || null };
});

// Scheduled function to check last visit and notify users at 12 PM daily
exports.checkLastVisitAndNotify = scheduled()
  .schedule("0 12 * * *")
  .timeZone("Asia/Karachi")
  .onRun(async (context) => {
    try {
      const now = admin.firestore.Timestamp.now();
      console.log(`Current Timestamp: ${now.toDate()} (PKT)`);

      const usersQuery = await db.collection("users").get();
      console.log(`Found ${usersQuery.size} users to check.`);

      if (usersQuery.empty) {
        console.log("No users found in the collection.");
        return null;
      }

      let notifiedCount = 0;
      const batch = db.batch();

      for (const doc of usersQuery.docs) {
        const userData = doc.data();
        const lastVisit = userData.lastVisit;
        const lastNotified = userData?.lastNotified;

        if (!lastVisit) {
          console.log(`User ${doc.id} has no lastVisit timestamp.`);
          continue;
        }

        const lastVisitDate = lastVisit.toDate();
        const timeDiffMs = now.toDate().getTime() - lastVisitDate.getTime();
        const timeDiffDays = timeDiffMs / (1000 * 60 * 60 * 24);

        console.log(
          `User ${doc.id}: Last visited ${timeDiffDays.toFixed(2)} days ago.`
        );

        if (timeDiffDays < 3) {
          console.log(`User visited too recently. Skipping.`);
          continue;
        }

        const notificationCooldownMinutes = 1;
        let shouldNotify = true;

        if (lastNotified) {
          const lastNotifiedDate = lastNotified.toDate();
          const timeSinceLastNotifiedMs =
            now.toDate().getTime() - lastNotifiedDate.getTime();
          const timeSinceLastNotifiedMinutes =
            timeSinceLastNotifiedMs / (1000 * 60);
          shouldNotify =
            timeSinceLastNotifiedMinutes >= notificationCooldownMinutes;
        }

        if (shouldNotify) {
          // Send push notification
          if (userData.fcmToken) {
            const message = {
              notification: {
                title: "We Miss You!",
                body: `You haven't visited us in over ${timeDiffDays.toFixed(
                  0
                )} days!`,
              },
              webpush: {
                fcm_options: {
                  link: BASE_URL,
                },
              },
              token: userData.fcmToken,
            };

            try {
              await messaging.send(message);
              console.log(`Push notification sent to user ${doc.id}`);
            } catch (pushError) {
              console.error(
                `Failed to send push notification to ${doc.id}:`,
                pushError
              );
            }
          } else {
            console.warn(`No FCM token for user ${doc.id}.`);
          }

          // Send email notification
          if (userData.email) {
            try {
              await sendMail({
                subject: "We Miss You!",
                body: `You haven't visited us in over ${timeDiffDays.toFixed(
                  0
                )} days!`,
                username: userData.name || "User",
                email: userData.email,
              });
              console.log(`Email sent to ${doc.id}`);
            } catch (emailError) {
              console.error(`Failed to send email to ${doc.id}:`, emailError);
            }
          } else {
            console.warn(`No email found for user ${doc.id}.`);
          }

          // Update lastNotified timestamp
          batch.update(doc.ref, {
            lastNotified: new Date(),
          });

          notifiedCount++;
        } else {
          console.log(
            `User ${doc.id} not notified: cooldown not met (last notified: ${
              lastNotified ? lastNotified.toDate() : "never"
            })`
          );
        }
      }

      if (notifiedCount > 0) {
        await batch.commit();
        console.log(`Notified ${notifiedCount} users successfully.`);
      } else {
        console.log("No users required notification.");
      }

      return null;
    } catch (err) {
      console.error("Error in checkLastVisitAndNotify:", err);
      return null;
    }
  });

// Function to send email
async function sendMail({ subject, body, username, email }) {
  try {
    const mailOptions = {
      from: getGmailConfig().email,
      to: email,
      subject,
      text: `Hello ${username},\n\n${body}`,
    };

    await mailTransport.sendMail(mailOptions);
    console.log(`Email sent successfully to ${email}`);
  } catch (err) {
    console.error(`Error sending email to ${email}:`, err);
    throw err;
  }
}

function normalizePhone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "");
}

function isValidDemoEmail(email) {
  const value = String(email || "").trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(value)) return false;

  const parts = value.split("@");
  if (parts.length !== 2) return false;
  const domain = parts[1];

  // Block frequent typo domains that lead to failed contact delivery.
  const blockedTypos = new Set([
    "gmal.com",
    "gmial.com",
    "gmail.co",
    "gmail.con",
    "gnail.com",
    "gmai.com",
  ]);
  if (blockedTypos.has(domain)) return false;

  return true;
}

exports.submitDemoCall = onCall(async (data) => {
  const email = String(data?.email || "").trim().toLowerCase();
  const phone = String(data?.phone || "").trim();
  const description = String(data?.description || "").trim();
  const selectedDate = String(data?.selectedDate || "").trim(); // YYYY-MM-DD
  const selectedTime = String(data?.selectedTime || "").trim(); // HH:mm
  const userId = data?.userId ? String(data.userId) : null;
  const phoneNormalized = normalizePhone(phone);

  if (!email || !phoneNormalized || !selectedDate || !selectedTime || !description) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "All fields are required."
    );
  }

  if (!isValidDemoEmail(email)) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Please provide an accurate email address."
    );
  }

  // Enforce unique email and phone across demo call requests.
  const [emailSnap, phoneSnap] = await Promise.all([
    db.collection("democall").where("emailLower", "==", email).limit(1).get(),
    db
      .collection("democall")
      .where("phoneNormalized", "==", phoneNormalized)
      .limit(1)
      .get(),
  ]);

  const isEmailUsed = !emailSnap.empty;
  const isPhoneUsed = !phoneSnap.empty;

  if (isEmailUsed || isPhoneUsed) {
    let duplicateMessage = "You already sent a demo call request.";
    if (isEmailUsed && isPhoneUsed) {
      duplicateMessage =
        "This email and phone number are already used for a demo call request.";
    } else if (isEmailUsed) {
      duplicateMessage =
        "This email is already used for a demo call request.";
    } else if (isPhoneUsed) {
      duplicateMessage =
        "This phone number is already used for a demo call request.";
    }

    throw new functions.https.HttpsError(
      "already-exists",
      duplicateMessage
    );
  }

  const demoCallData = {
    email,
    emailLower: email,
    phone,
    phoneNormalized,
    description,
    selectedDate,
    selectedTime,
    userId: userId || null,
    status: "in-progress",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  const docRef = await db.collection("democall").add(demoCallData);

  const recipientsRaw =
    process.env.DEMO_CALL_NOTIFICATION_EMAILS ||
    (runtimeConfig.democall && runtimeConfig.democall.notification_emails) ||
    "team@bmessentia.net,hasankhalid@bmessentia.com";

  const recipients = String(recipientsRaw)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (recipients.length > 0) {
    const subject = "New Demo Call Request | BMEssentia";
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 680px; margin: 0 auto; border:1px solid #e5e7eb; border-radius:12px; overflow:hidden;">
        <div style="background:#05233c; color:#fff; padding:16px 20px;">
          <h2 style="margin:0; font-weight:700;">BMEssentia Demo Call Request</h2>
        </div>
        <div style="padding:20px;">
          <p style="margin:0 0 12px;">A new user requested a 15-minute demo call.</p>
          <table style="width:100%; border-collapse: collapse;">
            <tr><td style="padding:8px; border:1px solid #e5e7eb;"><strong>Email</strong></td><td style="padding:8px; border:1px solid #e5e7eb;">${email}</td></tr>
            <tr><td style="padding:8px; border:1px solid #e5e7eb;"><strong>Phone</strong></td><td style="padding:8px; border:1px solid #e5e7eb;">${phone}</td></tr>
            <tr><td style="padding:8px; border:1px solid #e5e7eb;"><strong>Preferred Date</strong></td><td style="padding:8px; border:1px solid #e5e7eb;">${selectedDate}</td></tr>
            <tr><td style="padding:8px; border:1px solid #e5e7eb;"><strong>Preferred Time</strong></td><td style="padding:8px; border:1px solid #e5e7eb;">${selectedTime}</td></tr>
            <tr><td style="padding:8px; border:1px solid #e5e7eb;"><strong>Description</strong></td><td style="padding:8px; border:1px solid #e5e7eb;">${description}</td></tr>
            <tr><td style="padding:8px; border:1px solid #e5e7eb;"><strong>Request ID</strong></td><td style="padding:8px; border:1px solid #e5e7eb;">${docRef.id}</td></tr>
          </table>
        </div>
      </div>
    `;

    await mailTransport.sendMail({
      from: getGmailConfig().email,
      to: recipients.join(","),
      subject,
      text: `New demo call request\nEmail: ${email}\nPhone: ${phone}\nDate: ${selectedDate}\nTime: ${selectedTime}\nDescription: ${description}\nRequestId: ${docRef.id}`,
      html,
    });
  }

  return { success: true, id: docRef.id };
});

exports.sendSeatCredentials = onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const instituteUid = context.auth.uid;
  const incomingSeats = Array.isArray(data?.seats) ? data.seats : [];
  if (incomingSeats.length === 0) {
    throw new functions.https.HttpsError("invalid-argument", "A seat list is required");
  }

  const requestedIds = new Set(
    incomingSeats
      .map((seat) => (seat?.id || seat?.userId || "").toString().trim())
      .filter(Boolean)
  );

  if (requestedIds.size === 0) {
    throw new functions.https.HttpsError("invalid-argument", "No valid seat ids were provided");
  }

  const seatsRef = db.collection("Institutional").doc(instituteUid).collection("allUsers");
  const seatSnapshot = await seatsRef.get();
  const seatDocs = seatSnapshot.docs.filter((d) => requestedIds.has(d.id));

  if (seatDocs.length === 0) {
    throw new functions.https.HttpsError("not-found", "No matching seats found");
  }

  const sentSeatIds = [];
  const failed = [];
  let skippedCount = 0;

  for (const seatDoc of seatDocs) {
    const seat = seatDoc.data() || {};
    const seatEmail = String(seat.email || "").trim();
    const seatPassword = String(seat.password || "").trim();
    const seatIndex = Number(seat.index);

    if (seat.credentialsSent === true) {
      skippedCount += 1;
      continue;
    }

    if (!seatEmail || !seatPassword) {
      failed.push({
        seatId: seatDoc.id,
        email: seatEmail || null,
        reason: "missing_email_or_password",
      });
      continue;
    }

    try {
      await mailTransport.sendMail({
        from: getGmailConfig().email,
        to: seatEmail,
        subject: "Your BMEssentia Login Credentials",
        text:
          `Hello,\n\n` +
          `Your BMEssentia account has been created.\n\n` +
          `Email: ${seatEmail}\n` +
          `Password: ${seatPassword}\n\n` +
          `Login at: ${BASE_URL}\n` +
          `Use these credentials to sign in and access your seat.\n\n` +
          `Best regards,\nBMEssentia Team`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 18px;">
            <h2 style="margin:0 0 10px;">Your BMEssentia Login Details</h2>
            <p style="margin:0 0 12px;">Your institutional seat is ready. Use the credentials below to log in.</p>
            <div style="background:#f8fafc; border:1px solid #dbe4ee; border-radius:8px; padding:12px 14px;">
              <p style="margin:0 0 8px;"><strong>Seat:</strong> ${Number.isFinite(seatIndex) ? seatIndex : "-"}</p>
              <p style="margin:0 0 8px;"><strong>Email:</strong> ${seatEmail}</p>
              <p style="margin:0;"><strong>Password:</strong> ${seatPassword}</p>
            </div>
            <p style="margin:14px 0 8px;">Login URL: <a href="${BASE_URL}" target="_blank" rel="noopener noreferrer">${BASE_URL}</a></p>
            <p style="margin:0; color:#475569;">If you did not expect this email, contact your institution administrator.</p>
          </div>
        `,
      });

      await seatDoc.ref.update({
        credentialsSent: true,
        credentialsSentAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      sentSeatIds.push(seatDoc.id);
    } catch (error) {
      console.error(`sendSeatCredentials failed for ${seatDoc.id}:`, error);
      failed.push({
        seatId: seatDoc.id,
        email: seatEmail || null,
        reason: error.message || "send_failed",
      });
    }
  }

  return {
    totalRequested: requestedIds.size,
    matchedSeats: seatDocs.length,
    sentSeatIds,
    skippedCount,
    failed,
  };
});

// Parse seat count from Institutional doc (step4.estimatedNumberOfUsers or seatCount)
function parseSeatCount(data) {
  if (!data) return 0;
  const num = Number(data.seatCount);
  if (Number.isInteger(num) && num > 0) return num;
  const range = data.step4?.estimatedNumberOfUsers || "";
  const map = {
    "25-50": 50,
    "50–100": 100,
    "50-100": 100,
    "100–250": 250,
    "100-250": 250,
    "250+": 250,
  };
  return map[range] || 0;
}

function emailBaseFromFullName(fullName) {
  if (!fullName || typeof fullName !== "string") return "institute";
  return String(fullName)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9]/g, "") || "institute";
}

function generateRandomPassword(length) {
  length = length || 12;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%";
  let pass = "";
  for (let i = 0; i < length; i++) {
    pass += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pass;
}

// Create seat users for institutional dashboard (no admin password needed)
exports.createSeatUsers = onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }
  const instituteUid = context.auth.uid;

  const instRef = db.collection("Institutional").doc(instituteUid);
  const instSnap = await instRef.get();
  if (!instSnap.exists) {
    throw new functions.https.HttpsError("not-found", "Institutional document not found");
  }
  const instData = instSnap.data();
  const fullName = instData.fullName;
  const seatCount = parseSeatCount(instData);

  if (!fullName || !seatCount) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Institutional fullName and seat count are required (set fullName and Step 4 seat range or seatCount)."
    );
  }

  const seatsRef = instRef.collection("seats");
  const existingSnap = await seatsRef.limit(1).get();
  if (!existingSnap.empty) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Seats have already been generated for this institution."
    );
  }

  const base = emailBaseFromFullName(fullName);
  const seats = [];

  for (let i = 1; i <= seatCount; i++) {
    const email = `${base}${i}@gmail.com`;
    const password = generateRandomPassword(12);
    try {
      const userRecord = await admin.auth().createUser({ email, password });
      const uid = userRecord.uid;
      const seatDocId = `seat_${i}`;
      await seatsRef.doc(seatDocId).set({ email, password, index: i });
      await db.collection("users").doc(uid).set({
        uid,
        email,
        name: `${fullName} Seat ${i}`,
        GainedPoints: [],
        MessagesSeen: false,
        all_notification_seen: false,
        bio: "",
        chapters: 0,
        courses: [],
        created_at: admin.firestore.FieldValue.serverTimestamp(),
        friends: [],
        is_blocked: false,
        is_deleted: false,
        licenseType: null,
        pfp: "",
        quiz: 0,
        quizzes: [],
        saved_courses: [],
        token: "",
        user_in_chat: false,
        phone: "",
        region: "",
        isInstitute: false,
      });
      seats.push({ id: seatDocId, email, password, index: i });
    } catch (err) {
      console.error(`createSeatUsers error at seat ${i}:`, err);
      throw new functions.https.HttpsError(
        "internal",
        `Failed to create seat ${i}: ${err.message}`
      );
    }
  }

  return { seats };
});

/** Client cannot rely on fetchSignInMethodsForEmail when enumeration protection is on; Admin SDK is authoritative. */
exports.checkUserExistsForPasswordReset = onCall(
  async (data, context) => {
    const email = String(data?.email || "").trim().toLowerCase();
    if (!email) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Email is required"
      );
    }
    try {
      await admin.auth().getUserByEmail(email);
      return { exists: true };
    } catch (e) {
      if (e.code === "auth/user-not-found") {
        return { exists: false };
      }
      console.error("checkUserExistsForPasswordReset:", e);
      throw new functions.https.HttpsError(
        "internal",
        e.message || "Failed to verify email"
      );
    }
  }
);

// Function to send OTP email
exports.sendOtpEmail = onCall(async (data, context) => {
  const { email, otp, otpType } = data;

  if (!email || !otp) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Email and OTP are required"
    );
  }

  try {
    const isPasswordReset = otpType === "password_reset";
    const subject = isPasswordReset
      ? "Reset Your BMEssentia Password"
      : "Your BMEssentia Verification Code";
    const title = isPasswordReset
      ? "Password Reset Request"
      : "Verify Your Email";
    const intro = isPasswordReset
      ? "We received a request to reset your BMEssentia password."
      : "Welcome to BMEssentia.";
    const instruction = isPasswordReset
      ? "Enter this code to create a new password."
      : "Enter this code to verify your email and complete your account setup.";
    const safetyNote = isPasswordReset
      ? "If you didn't request this, ignore this email — your password will remain unchanged."
      : "If you didn't create a BMEssentia account, ignore this email.";
    const text = isPasswordReset
      ? `We received a request to reset your BMEssentia password.

Your reset code is: ${otp}

Enter this code to create a new password.

This code expires in 10 minutes.

If you didn't request this, ignore this email — your password will remain unchanged.

— The BMEssentia Team`
      : `Welcome to BMEssentia.

Your verification code is: ${otp}

Enter this code to verify your email and complete your account setup.

This code expires in 10 minutes.

If you didn't create a BMEssentia account, ignore this email.

— The BMEssentia Team`;
    const html = `
      <div style="margin:0; padding:0; background:#030c16; font-family:Arial, Helvetica, sans-serif;">
        <div style="max-width:620px; margin:0 auto; padding:28px 16px;">
          <div style="background:linear-gradient(140deg, #001a2f 0%, #021225 100%); border:1px solid #0d355a; border-radius:14px; overflow:hidden;">
            <div style="padding:20px 22px; border-bottom:1px solid #12446f; background:linear-gradient(90deg, rgba(0,144,255,0.16), rgba(68,96,255,0.1));">
              <h1 style="margin:0; font-size:22px; line-height:1.3; color:#ffffff; font-weight:700;">
                BME<span style="color:#55b7ff;">ssentia</span>
              </h1>
            </div>

            <div style="padding:24px 22px 22px; color:#dbeeff;">
              <p style="margin:0 0 14px; font-size:20px; line-height:1.3; font-weight:700; color:#ffffff;">
                ${title}
              </p>

              <p style="margin:0 0 16px; font-size:15px; line-height:1.6; color:#d6e8fb;">
                ${intro}
              </p>

              <div style="margin:18px 0; padding:16px; border-radius:12px; background:#031a31; border:1px dashed #2e85d1; text-align:center;">
                <p style="margin:0 0 8px; font-size:12px; color:#8fc8f7; text-transform:uppercase; letter-spacing:1.1px;">
                  Your verification code is
                </p>
                <div style="display:inline-block; padding:8px 14px; border-radius:10px; background:#072745; border:1px solid #2b8de2; color:#ffffff; font-weight:700; font-size:30px; letter-spacing:6px;">
                  ${otp}
                </div>
              </div>

              <p style="margin:0 0 10px; font-size:15px; line-height:1.6; color:#d6e8fb;">
                ${instruction}
              </p>
              <p style="margin:0 0 14px; font-size:14px; color:#f9b66f;">
                This code expires in 10 minutes.
              </p>
              <p style="margin:0; font-size:14px; line-height:1.6; color:#b8d6f3;">
                ${safetyNote}
              </p>
            </div>

            <div style="padding:14px 22px; border-top:1px solid #12446f; background:#031425;">
              <p style="margin:0; font-size:13px; color:#9ec2e6;">
                — The BMEssentia Team
              </p>
            </div>
          </div>
        </div>
      </div>
    `;

    const mailOptions = {
      from: getGmailConfig().email,
      to: email,
      subject,
      text,
      html,
    };

    await mailTransport.sendMail(mailOptions);
    return { success: true, message: "Email sent successfully" };
  } catch (error) {
    console.error(`Error sending OTP email to ${email}:`, error);
    throw new functions.https.HttpsError(
      "internal",
      "Failed to send OTP email"
    );
  }
});

// Reset password using email OTP (no reset link flow)
exports.resetPasswordWithOtp = onCall(async (data, context) => {
  const { email, otp, newPassword } = data || {};
  const emailNorm = String(email || "").trim().toLowerCase();

  if (!emailNorm || !otp || !newPassword) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Email, OTP and new password are required"
    );
  }

  if (String(newPassword).length < 8) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Password must be at least 8 characters long"
    );
  }

  try {
    const otpQuery = await db
      .collection("otp_verification")
      .where("email", "==", emailNorm)
      .where("emailOtp", "==", String(otp).trim())
      .where("purpose", "==", "password_reset")
      .limit(1)
      .get();

    if (otpQuery.empty) {
      throw new functions.https.HttpsError(
        "permission-denied",
        "Invalid reset OTP"
      );
    }

    const otpDoc = otpQuery.docs[0];
    const otpData = otpDoc.data() || {};
    const createdAtMs = Number(otpData.created_at || 0);
    const tenMinutes = 10 * 60 * 1000;
    if (!createdAtMs || Date.now() - createdAtMs > tenMinutes) {
      await otpDoc.ref.delete().catch(() => {});
      throw new functions.https.HttpsError(
        "deadline-exceeded",
        "Reset OTP expired"
      );
    }

    const userRecord = await admin.auth().getUserByEmail(emailNorm);
    await admin.auth().updateUser(userRecord.uid, {
      password: String(newPassword),
    });

    await otpDoc.ref.delete().catch(() => {});

    return { success: true, message: "Password reset successfully" };
  } catch (error) {
    if (error instanceof functions.https.HttpsError) throw error;
    console.error("resetPasswordWithOtp failed:", error);
    throw new functions.https.HttpsError(
      "internal",
      "Failed to reset password with OTP"
    );
  }
});

// Function to send phone OTP
exports.sendPhoneOtp = onCall(async (data, context) => {
  const { phone, otp } = data;

  if (!phone || !otp) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Phone number and OTP are required"
    );
  }

  try {
    await twilioClient.messages.create({
      body: `Your OTP is: ${otp}. It is valid for 10 minutes.`,
      from: getTwilioConfig().phoneNumber,
      to: phone,
    });
    return { success: true, message: "Phone OTP sent successfully" };
  } catch (error) {
    console.error(`Error sending OTP to ${phone}:`, error);
    throw new functions.https.HttpsError(
      "internal",
      "Failed to send phone OTP"
    );
  }
});

function mapOpenAiHttpError(status, openAiData, contextLabel = "AI") {
  const errObj = openAiData?.error || {};
  const errCode = String(errObj.code || "");
  const errType = String(errObj.type || "");
  const errMsg = String(errObj.message || "");
  console.error(
    `${contextLabel} (OpenAI) error ${status}:`,
    JSON.stringify(openAiData || {}).slice(0, 500)
  );

  if (
    status === 429 ||
    errCode === "insufficient_quota" ||
    errCode === "credit_balance_exhausted" ||
    errType === "insufficient_quota" ||
    /no credits|insufficient.?quota|credit.?balance|billing/i.test(errMsg)
  ) {
    throw new functions.https.HttpsError(
      "resource-exhausted",
      "OpenAI credits are exhausted. Add credits at https://platform.openai.com/settings/organization/billing/ then try again."
    );
  }

  if (status === 401 || errCode === "invalid_api_key") {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "OpenAI API key is invalid. Update functions/.env OPENAI_API_KEY and redeploy."
    );
  }

  throw new functions.https.HttpsError(
    "internal",
    `${contextLabel} request failed (${status})${errMsg ? `: ${errMsg}` : ""}`
  );
}

function isOpenAiCacheControlError(status, openAiData) {
  if (status < 400) return false;
  const msg = String(openAiData?.error?.message || "").toLowerCase();
  const param = String(openAiData?.error?.param || "").toLowerCase();
  return (
    msg.includes("cache_control") ||
    msg.includes("prompt caching") ||
    param.includes("cache") ||
    errCodeIncludes(openAiData, "unsupported")
  );
}

function errCodeIncludes(openAiData, fragment) {
  return String(openAiData?.error?.code || "")
    .toLowerCase()
    .includes(fragment);
}

async function verifyBulkUserId(bulkUserId) {
  if (!bulkUserId) return false;
  try {
    const bulkSnap = await db.collection("users").doc(bulkUserId).get();
    return bulkSnap.exists && bulkSnap.data()?.bulkUser === true;
  } catch {
    return false;
  }
}

async function postEssentiaChatCompletion({
  apiKey,
  model,
  temperature,
  maxTokens,
  incomingMessages,
  usePromptCache,
}) {
  const systemContent = usePromptCache
    ? [
        {
          type: "text",
          text: essentiaSystemPrompt,
          cache_control: { type: "ephemeral" },
        },
      ]
    : essentiaSystemPrompt;

  return axios.post(
    OPENAI_API_URL,
    {
      model,
      temperature,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemContent },
        ...incomingMessages,
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 45000,
      validateStatus: (s) => s < 500,
    }
  );
}

const essentiaChatGptHandler = async (data, context) => {
  // Taste menu: allow up to 2 free AI generations (with or without auth).
  // Client Soft-walls the 3rd prompt; this is the server-side cap.
  const tasteGuest = data?.tasteGuest === true;
  const visitorId =
    typeof data?.visitorId === "string" ? data.visitorId.trim().slice(0, 128) : "";
  const bulkUserId =
    typeof data?.bulkUserId === "string" ? data.bulkUserId.trim() : "";
  let rateLimitDocId = "";

  if (tasteGuest) {
    const tasteKey =
      visitorId ||
      (context.auth?.uid ? String(context.auth.uid).slice(0, 128) : "");
    if (!tasteKey) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Taste AI preview unavailable"
      );
    }
    const MAX_TASTE_AI = 2;
    const usageRef = db.collection("tasteAiUsage").doc(tasteKey);
    try {
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(usageRef);
        const used = Number(snap.exists ? snap.data()?.promptCount || 0 : 0);
        if (used >= MAX_TASTE_AI) {
          throw new functions.https.HttpsError(
            "resource-exhausted",
            "Taste AI preview limit reached"
          );
        }
        tx.set(
          usageRef,
          {
            promptCount: used + 1,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      });
    } catch (tasteErr) {
      if (tasteErr instanceof functions.https.HttpsError) throw tasteErr;
      console.error("tasteAiUsage transaction failed:", tasteErr);
      throw new functions.https.HttpsError(
        "internal",
        "Taste AI preview unavailable"
      );
    }
    rateLimitDocId = `taste_${tasteKey}`;
  } else if (bulkUserId && (await verifyBulkUserId(bulkUserId))) {
    // Bulk users may have no Firebase Auth, or leftover anonymous auth from taste preview.
    rateLimitDocId = `bulk_${bulkUserId}`;
  } else if (!context.auth || isAnonymousFirebaseAuth(context)) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  } else {
    rateLimitDocId = context.auth.uid;
  }

  if (rateLimitDocId) {
    await enforceAiUsageLimit({
      docId: rateLimitDocId,
      collectionName: "essentiaAiUsage",
      hourlyLimit: ESSENTIA_RATE_LIMITS.chatHourly,
      dailyLimit: ESSENTIA_RATE_LIMITS.chatDaily,
    });
  }

  const incomingMessages = sanitizeChatMessages(data?.messages);
  if (incomingMessages.length === 0) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "No messages to send"
    );
  }

  // Essentia Assistant uses OpenAI only (firebase functions.config openai + OPENAI_API_KEY).
  const { apiKey, model, temperature, maxTokens } = getOpenAiConfig();
  if (!apiKey) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "OpenAI API key not configured"
    );
  }

  try {
    let openAiRes = await postEssentiaChatCompletion({
      apiKey,
      model,
      temperature,
      maxTokens,
      incomingMessages,
      usePromptCache: true,
    });
    let openAiData = openAiRes.data;
    let status = openAiRes.status;

    if (
      (status >= 400 || openAiData?.error) &&
      isOpenAiCacheControlError(status, openAiData)
    ) {
      openAiRes = await postEssentiaChatCompletion({
        apiKey,
        model,
        temperature,
        maxTokens,
        incomingMessages,
        usePromptCache: false,
      });
      openAiData = openAiRes.data;
      status = openAiRes.status;
    }

    if (status >= 400 || openAiData?.error) {
      mapOpenAiHttpError(status, openAiData, "essentiaChat");
    }

    const text = String(
      openAiData?.choices?.[0]?.message?.content || ""
    ).trim();
    if (!text) {
      throw new functions.https.HttpsError("internal", "AI response empty");
    }
    return {
      text,
      model: openAiData?.model || model,
      usage: openAiData?.usage || null,
    };
  } catch (error) {
    if (error instanceof functions.https.HttpsError) throw error;
    console.error("essentiaChat (OpenAI) unexpected error:", error);
    throw new functions.https.HttpsError("internal", "AI request failed");
  }
};

const essentiaSearchBriefHandler = async (data, context) => {
  let rateLimitDocId = "";
  const bulkUserId =
    typeof data?.bulkUserId === "string" ? data.bulkUserId.trim() : "";

  if (!context.auth) {
    if (!(await verifyBulkUserId(bulkUserId))) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Authentication required"
      );
    }
    rateLimitDocId = `bulk_${bulkUserId}`;
  } else if (isAnonymousFirebaseAuth(context)) {
    if (bulkUserId && (await verifyBulkUserId(bulkUserId))) {
      rateLimitDocId = `bulk_${bulkUserId}`;
    } else {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Authentication required"
      );
    }
  } else {
    rateLimitDocId = context.auth.uid;
  }

  const queryText = String(data?.query || "").trim().slice(0, 200);
  if (queryText.length < 3) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Search query is too short"
    );
  }

  await enforceAiUsageLimit({
    docId: rateLimitDocId,
    collectionName: "essentiaSearchUsage",
    hourlyLimit: ESSENTIA_RATE_LIMITS.searchHourly,
    dailyLimit: ESSENTIA_RATE_LIMITS.searchDaily,
  });

  const { apiKey, model } = getOpenAiConfig();
  if (!apiKey) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "OpenAI API key not configured"
    );
  }

  try {
    const { data: openAiData, status } = await axios.post(
      OPENAI_API_URL,
      {
        model,
        temperature: 0.2,
        max_tokens: 150,
        messages: [
          {
            role: "user",
            content: `Provide a brief explanation about "${queryText}". Keep it concise, under 100 words.`,
          },
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
        validateStatus: (s) => s < 500,
      }
    );

    if (status >= 400 || openAiData?.error) {
      mapOpenAiHttpError(status, openAiData, "essentiaSearchBrief");
    }

    const text = String(openAiData?.choices?.[0]?.message?.content || "").trim();
    if (!text) {
      throw new functions.https.HttpsError("internal", "AI response empty");
    }

    return { text, model: openAiData?.model || model };
  } catch (error) {
    if (error instanceof functions.https.HttpsError) throw error;
    console.error("essentiaSearchBrief unexpected error:", error);
    throw new functions.https.HttpsError("internal", "AI search brief failed");
  }
};

// Gen2 callables — runtime + build use bmessentia@ SA (default Compute SA was deleted/restored).
const { onCall: onCallV2 } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");

setGlobalOptions({
  region: "us-central1",
  serviceAccount: SERVICE_ACCOUNT_EMAIL,
});

const tasteChatV2Opts = {
  region: "us-central1",
  serviceAccount: SERVICE_ACCOUNT_EMAIL,
  timeoutSeconds: 120,
  memory: "512MiB",
};
const adaptCallable =
  (handler) =>
  async (request) =>
    handler(request.data, {
      auth: request.auth,
      rawRequest: request.rawRequest,
    });
exports.essentiaChat = onCallV2(tasteChatV2Opts, adaptCallable(essentiaChatGptHandler));
exports.essentiaChatGpt = onCallV2(tasteChatV2Opts, adaptCallable(essentiaChatGptHandler));
exports.essentiaSearchBrief = onCallV2(
  tasteChatV2Opts,
  adaptCallable(essentiaSearchBriefHandler)
);

exports.updateDeviceOfTheDay = scheduled()
  .schedule("0 0 * * *")
  .timeZone("UTC") // Runs at midnight UTC
  .onRun(async (context) => {
    try {
      // Fetch all products
      const productsSnapshot = await db.collection("products").get();
      const products = productsSnapshot.docs.map((doc) => doc.id);

      if (products.length === 0) {
        console.error("No products found in the products collection");
        return null;
      }

      // Fetch the current device of the day (if it exists)
      const deviceOfTheDayRef = db.collection("deviceOftheDay").doc("current");
      const deviceOfTheDaySnap = await deviceOfTheDayRef.get();
      let previousDeviceId = null;

      if (deviceOfTheDaySnap.exists) {
        previousDeviceId = deviceOfTheDaySnap.data().deviceId;
      }

      // Filter out the previous day's device (if any) and select a random device
      const availableProducts = products.filter(
        (id) => id !== previousDeviceId
      );
      if (availableProducts.length === 0) {
        console.error(
          "No available products to select after filtering previous device"
        );
        return null;
      }

      const randomIndex = Math.floor(Math.random() * availableProducts.length);
      const newDeviceId = availableProducts[randomIndex];

      // Update or create the deviceOftheDay document
      await deviceOfTheDayRef.set({
        deviceId: newDeviceId,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`Device of the day updated to: ${newDeviceId}`);
      return null;
    } catch (error) {
      console.error("Error updating device of the day:", error);
      return null;
    }
  }); // Scheduled function to check EssentiaPoints streaks and send reminders
exports.checkStreakReminders = scheduled()
  .schedule("every 30 minutes")
  .timeZone("UTC")
  .onRun(async (context) => {
    try {
      console.log("Starting streak reminder check...");
      const now = new Date();
      const utcNow = new Date(now.toISOString());

      // Get all EssentiaPoints documents
      const essentiaPointsSnapshot = await db
        .collection("EssentiaPoints")
        .get();

      console.log(
        `Found ${essentiaPointsSnapshot.size} EssentiaPoints documents to check.`
      );

      if (essentiaPointsSnapshot.empty) {
        console.log("No EssentiaPoints documents found.");
        return null;
      }

      let remindersSent = 0;
      let errors = 0;

      // Process each EssentiaPoints document
      for (const doc of essentiaPointsSnapshot.docs) {
        try {
          const userData = doc.data();
          const userId = doc.id; // This is the user ID

          // Check if required fields exist
          if (!userData.lastCycleStart || userData.streakAdded === undefined) {
            console.log(
              `User ${userId} missing required fields: lastCycleStart or streakAdded`
            );
            continue;
          }

          // Get lastCycleStart as a Date object
          const lastCycleStart = userData.lastCycleStart.toDate();

          // Check if streakAdded is false
          if (userData.streakAdded === true) {
            console.log(
              `User ${userId} already has streakAdded=true, skipping...`
            );
            continue;
          }

          // Calculate the next cycle time (same time next day)
          const nextCycleTime = new Date(lastCycleStart);
          nextCycleTime.setDate(nextCycleTime.getDate() + 1);

          // Calculate reminder time (2 hours before next cycle)
          const reminderTime = new Date(nextCycleTime);
          reminderTime.setHours(reminderTime.getHours() - 2);

          // Get user info from users collection
          const userDoc = await db.collection("users").doc(userId).get();
          if (!userDoc.exists) {
            console.log(`User ${userId} not found in users collection`);
            continue;
          }

          const userInfo = userDoc.data();
          const userEmail = userInfo.email;
          const userName = userInfo.name || "Valued User";

          if (!userEmail) {
            console.log(`User ${userId} has no email address`);
            continue;
          }

          // Check if current time is within 5 minutes of reminder time
          // (We check every 30 minutes, so we need a window)
          const timeDiff = utcNow.getTime() - reminderTime.getTime();
          const timeDiffMinutes = Math.abs(timeDiff / (1000 * 60));

          // Check if we're within 15 minutes of the reminder time
          if (timeDiffMinutes <= 15 && timeDiff > 0) {
            console.log(`Sending reminder to user ${userId} (${userEmail})`);

            // Format dates for the email
            const options = {
              timeZone: "UTC",
              year: "numeric",
              month: "long",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            };

            const lastCycleFormatted = lastCycleStart.toLocaleString(
              "en-US",
              options
            );
            const nextCycleFormatted = nextCycleTime.toLocaleString(
              "en-US",
              options
            );

            // Send reminder email
            try {
              await sendStreakReminderEmail({
                email: userEmail,
                userName: userName,
                lastCycleTime: lastCycleFormatted,
                nextCycleTime: nextCycleFormatted,
              });

              console.log(`Reminder email sent to ${userEmail}`);

              // Log the reminder (optional)
              await db.collection("reminderLogs").add({
                userId: userId,
                email: userEmail,
                reminderSentAt: admin.firestore.FieldValue.serverTimestamp(),
                lastCycleStart: lastCycleStart,
                nextCycleTime: nextCycleTime,
                reminderTime: reminderTime,
              });

              remindersSent++;
            } catch (emailError) {
              console.error(
                `Failed to send email to ${userEmail}:`,
                emailError
              );
              errors++;
            }
          } else {
            console.log(`User ${userId}: Not time for reminder yet.`);
            console.log(`  Last cycle: ${lastCycleStart.toISOString()}`);
            console.log(`  Next cycle: ${nextCycleTime.toISOString()}`);
            console.log(`  Reminder time: ${reminderTime.toISOString()}`);
            console.log(`  Current time: ${utcNow.toISOString()}`);
            console.log(`  Time diff minutes: ${timeDiffMinutes.toFixed(2)}`);
          }
        } catch (userError) {
          console.error(`Error processing user ${doc.id}:`, userError);
          errors++;
        }
      }

      console.log(
        `Streak reminder check completed. Reminders sent: ${remindersSent}, Errors: ${errors}`
      );
      return null;
    } catch (error) {
      console.error("Error in checkStreakReminders function:", error);
      return null;
    }
  });

// Function to send streak reminder email
async function sendStreakReminderEmail({
  email,
  userName,
  lastCycleTime,
  nextCycleTime,
}) {
  try {
    const mailOptions = {
      from: getGmailConfig().email,
      to: email,
      subject: "Reminder: Complete Your Daily Streak!",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: rgba(219, 92, 0, 1);">Don't Break Your Streak!</h2>
          <p>Hello ${userName},</p>
          <p>This is a friendly reminder that you have <strong>2 hours left</strong> to complete your daily streak!</p>
          
          <div style="background-color: #f9f9f9; padding: 15px; border-left: 4px solid rgba(219, 92, 0, 1); margin: 20px 0;">
            <p><strong>Last Cycle:</strong> ${lastCycleTime} UTC</p>
            <p><strong>Next Cycle Starts:</strong> ${nextCycleTime} UTC</p>
            <p><strong>Time Remaining:</strong> Approximately 2 hours</p>
          </div>
          
          <p>Don't let your hard-earned streak go to waste! Complete your daily activity to keep your streak alive.</p>
          
          <a href="https://bmessentia.com" 
             style="display: inline-block; background-color: rgba(219, 92, 0, 1); color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; margin: 20px 0;">
             Complete My Streak Now
          </a>
          
          <p style="margin-top: 30px; color: #666; font-size: 14px;">
            If you've already completed your streak today, please ignore this email.<br>
            This is an automated reminder from EssentiaPoints system.
          </p>
        </div>
      `,
      text: `
Hello ${userName},

This is a friendly reminder that you have 2 hours left to complete your daily streak!

Last Cycle: ${lastCycleTime} UTC
Next Cycle Starts: ${nextCycleTime} UTC
Time Remaining: Approximately 2 hours

Don't let your hard-earned streak go to waste! Complete your daily activity to keep your streak alive.

Complete your streak now: https://bmessentia-web.netlify.app

If you've already completed your streak today, please ignore this email.
This is an automated reminder from EssentiaPoints system.
      `,
    };

    await mailTransport.sendMail(mailOptions);
    console.log(`Streak reminder email sent successfully to ${email}`);
  } catch (err) {
    console.error(`Error sending streak reminder email to ${email}:`, err);
    throw err;
  }
}

const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");

// ============================================================================
//  TUTORING ENROLLMENT (Stripe checkout + 1-month subscription per user)
// ============================================================================

const TUTOR_BASE_URL = BASE_URL;
const TUTOR_SUCCESS_URL = `${TUTOR_BASE_URL}/youIn?session_id={CHECKOUT_SESSION_ID}&type=tutoring`;
const TUTOR_CANCEL_URL = `${TUTOR_BASE_URL}/enrollmentSummary`;

const TUTOR_SUBJECT_SUBCOLLECTION = {
  course: "selectedCourses",
  device: "selectedDevices",
  guide: "selectedGuides",
  outsideSubject: "outsideSubject",
};

const {
  TUTOR_PRICE_FULL_CENTS,
  TUTOR_PRICE_MID_COHORT_CENTS,
  TUTOR_VAT_RATE,
  resolveEnrollmentPricingForItem,
  sumPricedItems,
} = require("./tutorPricing");

// ── Revenue split ────────────────────────────────────────────────────────────
// Of every student tuition payment, the platform keeps 35% and the tutor earns
// 65%. The split is computed on the base tuition (ex-VAT); VAT is a tax line that
// belongs to the platform, so the platform's cut is 35% of the base + all VAT.
const PLATFORM_FEE_RATE = 0.35;
const TUTOR_SHARE_RATE = 0.65;

function computePayoutSplit(priceCents, vatCents) {
  const base = Math.max(0, Math.round(Number(priceCents) || 0));
  const vat = Math.max(0, Math.round(Number(vatCents) || 0));
  const gross = base + vat;
  const tutorShareCents = Math.round(base * TUTOR_SHARE_RATE);
  const platformFeeCents = gross - tutorShareCents;
  return {
    grossCents: gross,
    baseCents: base,
    vatCents: vat,
    tutorShareCents,
    platformFeeCents,
  };
}

// Deterministic id for a single student->tutor cohort payment so re-confirming
// the same checkout session never creates duplicate payout ledger entries.
function buildTutorPayoutId(sessionId, tutorId, subjectId, cohortId, studentId) {
  return [sessionId, tutorId, subjectId, cohortId, studentId]
    .map((p) => String(p || "").replace(/[^a-zA-Z0-9_-]/g, "_"))
    .join("__")
    .slice(0, 480);
}

// Verifies the caller is a registered admin (admins collection, matched by email).
async function assertCallerIsPayoutAdmin(context) {
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "Authentication required."
    );
  }
  const email = context.auth.token?.email;
  if (!email) {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Admin email not found on the request."
    );
  }
  const adminSnap = await db
    .collection("admins")
    .where("email", "==", email)
    .limit(1)
    .get();
  if (adminSnap.empty) {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Only admins can manage tutor payouts."
    );
  }
  return { email, id: adminSnap.docs[0].id };
}

function sanitizeEnrollmentItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  const seen = new Set();
  return rawItems
    .map((it) => ({
      tutorId: String(it?.tutorId || "").trim(),
      subjectId: String(it?.subjectId || "").trim(),
      subjectType: String(it?.subjectType || "").trim(),
      itemName: String(it?.itemName || "").trim().slice(0, 200),
      cohortId: String(it?.cohortId || "").trim(),
      subcollection: String(it?.subcollection || "").trim(),
      enrollmentMode: String(it?.enrollmentMode || "").trim(),
      pricingTier: String(it?.pricingTier || "").trim(),
      priceCents:
        typeof it?.priceCents === "number" ? it.priceCents : undefined,
      vatCents: typeof it?.vatCents === "number" ? it.vatCents : undefined,
      totalCents:
        typeof it?.totalCents === "number" ? it.totalCents : undefined,
    }))
    .filter((it) => {
      if (!it.tutorId || !it.subjectId) return false;
      const key = `${it.tutorId}|${it.subjectId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function buildTutoringCohortKey(it) {
  const cohortId = String(it?.activeCohortId || it?.cohortId || "").trim();
  return `${it.tutorId}|${it.subjectId}|${cohortId}`;
}

function buildTutoringCohortEntry(it, meta) {
  const subcollection = TUTOR_SUBJECT_SUBCOLLECTION[it.subjectType] || null;
  const activeCohortId = it.activeCohortId || null;
  const priceCents =
    typeof it.priceCents === "number"
      ? it.priceCents
      : meta.perItemBaseCents;
  const vatCents =
    typeof it.vatCents === "number"
      ? it.vatCents
      : Math.round(priceCents * TUTOR_VAT_RATE);
  const totalCents =
    typeof it.totalCents === "number" ? it.totalCents : priceCents + vatCents;
  return {
    enrollmentKey: buildTutoringCohortKey(it),
    tutorId: it.tutorId,
    subjectId: it.subjectId,
    subjectType: it.subjectType,
    subcollection,
    activeCohortId,
    cohortId: activeCohortId,
    itemName: it.itemName || "",
    userId: meta.userId,
    email: meta.userEmail || null,
    name: meta.userName || null,
    enrolledAt: meta.startedAt,
    expiresAt: meta.expiresAt,
    status: meta.status || "active",
    checkoutSessionId: meta.sessionId,
    pendingEnrollmentId: meta.pendingId || null,
    pricingTier: it.pricingTier || "full",
    enrollmentMode: it.enrollmentMode || "standard",
    priceCents,
    vatCents,
    totalCents,
    currency: meta.currency || "usd",
    updatedAt: meta.startedAt,
  };
}

function mergeTutoringCohorts(existing, incoming) {
  const map = new Map();
  for (const entry of Array.isArray(existing) ? existing : []) {
    if (!entry || typeof entry !== "object") continue;
    const key =
      entry.enrollmentKey ||
      (entry.tutorId && entry.subjectId
        ? buildTutoringCohortKey(entry)
        : null);
    if (key) map.set(key, entry);
  }
  for (const entry of incoming) {
    if (entry?.enrollmentKey) map.set(entry.enrollmentKey, entry);
  }
  return Array.from(map.values());
}

function markTutoringCohortsExpired(existingCohorts, subscriptionItems, expiredAt) {
  const expiredKeys = new Set(
    (Array.isArray(subscriptionItems) ? subscriptionItems : []).map((it) =>
      buildTutoringCohortKey(it)
    )
  );
  return (Array.isArray(existingCohorts) ? existingCohorts : []).map((entry) => {
    if (!entry || typeof entry !== "object") return entry;
    const key =
      entry.enrollmentKey ||
      (entry.tutorId && entry.subjectId
        ? buildTutoringCohortKey(entry)
        : null);
    if (!key || !expiredKeys.has(key) || entry.status === "expired") {
      return entry;
    }
    return {
      ...entry,
      status: "expired",
      expiredAt,
    };
  });
}

exports.createTutorEnrollmentSession = onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }
  const userId = context.auth.uid;

  const items = sanitizeEnrollmentItems(data?.items);
  if (!items.length) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "No subjects in enrollment"
    );
  }

  // Validate every subject still exists under its tutor
  for (const it of items) {
    const sub = TUTOR_SUBJECT_SUBCOLLECTION[it.subjectType];
    if (!sub) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        `Invalid subjectType: ${it.subjectType}`
      );
    }
    const subjectRef = db
      .collection("tutorAccounts")
      .doc(it.tutorId)
      .collection(sub)
      .doc(it.subjectId);
    const subjectSnap = await subjectRef.get();
    if (!subjectSnap.exists) {
      throw new functions.https.HttpsError(
        "not-found",
        `Subject ${it.subjectId} not found for tutor ${it.tutorId}`
      );
    }
  }

  const userRef = db.collection("users").doc(userId);
  const userSnap = await userRef.get();
  if (!userSnap.exists) {
    throw new functions.https.HttpsError("not-found", "User not found");
  }
  const userData = userSnap.data() || {};
  const email =
    userData.email || userData.userEmail || context.auth.token?.email;
  if (!email) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "User email not set"
    );
  }

  const pricedItems = [];
  for (const it of items) {
    const pricing = await resolveEnrollmentPricingForItem(
      db,
      it,
      TUTOR_SUBJECT_SUBCOLLECTION
    );
    pricedItems.push({
      ...it,
      ...pricing,
    });
  }

  const { subtotalCents, vatCents, totalCents } = sumPricedItems(pricedItems);

  // Persist pending enrollment so we don't have to fit everything inside Stripe metadata.
  const pendingRef = db.collection("pendingTutorEnrollments").doc();
  await pendingRef.set({
    userId,
    items: pricedItems,
    pricePerItemCents: TUTOR_PRICE_FULL_CENTS,
    priceMidCohortCents: TUTOR_PRICE_MID_COHORT_CENTS,
    subtotalCents,
    vatCents,
    totalCents,
    currency: "usd",
    status: "pending",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  const description =
    items.length === 1
      ? `BMEssentia Tutoring · ${items[0].itemName || "1 Subject"}`
      : `BMEssentia Tutoring · ${items.length} Subjects`;

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: description,
            metadata: { type: "tutoring" },
          },
          unit_amount: totalCents,
        },
        quantity: 1,
      },
    ],
    mode: "payment",
    success_url: TUTOR_SUCCESS_URL,
    cancel_url: TUTOR_CANCEL_URL,
    client_reference_id: userId,
    customer_email: email,
    metadata: {
      type: "tutoring",
      pendingEnrollmentId: pendingRef.id,
      itemsCount: String(items.length),
      vatCents: String(vatCents),
      subtotalCents: String(subtotalCents),
      totalCents: String(totalCents),
    },
  });

  return { url: session.url, pendingEnrollmentId: pendingRef.id };
});

exports.confirmTutorEnrollment = onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }
  const userId = context.auth.uid;
  const sessionId = String(data?.sessionId || "").trim();
  if (!sessionId) {
    throw new functions.https.HttpsError("invalid-argument", "sessionId is required");
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== "paid") {
    throw new functions.https.HttpsError("failed-precondition", "Session is not paid");
  }
  if (session.client_reference_id !== userId) {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Session does not belong to this user"
    );
  }
  if (session.metadata?.type !== "tutoring") {
    throw new functions.https.HttpsError("invalid-argument", "Not a tutoring session");
  }
  const pendingId = session.metadata?.pendingEnrollmentId;
  if (!pendingId) {
    throw new functions.https.HttpsError("not-found", "Missing pending enrollment id");
  }

  const pendingRef = db.collection("pendingTutorEnrollments").doc(pendingId);
  const pendingSnap = await pendingRef.get();
  if (!pendingSnap.exists) {
    throw new functions.https.HttpsError("not-found", "Pending enrollment not found");
  }
  const pending = pendingSnap.data() || {};
  if (pending.userId !== userId) {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Pending enrollment user mismatch"
    );
  }

  // Idempotent confirmation
  if (pending.status === "confirmed") {
    const existingUserSnap = await db.collection("users").doc(userId).get();
    const existingCohorts = existingUserSnap.exists
      ? existingUserSnap.data()?.tutoringCohorts
      : [];
    return {
      ok: true,
      alreadyConfirmed: true,
      expiresAt: pending.expiresAt?.toMillis?.() ?? null,
      items: Array.isArray(pending.items) ? pending.items : [],
      tutoringCohorts: Array.isArray(existingCohorts) ? existingCohorts : [],
    };
  }

  const rawItems = sanitizeEnrollmentItems(pending.items);
  const startedAt = admin.firestore.Timestamp.now();
  const expiresAtDate = new Date(startedAt.toDate());
  expiresAtDate.setMonth(expiresAtDate.getMonth() + 1);
  const expiresAt = admin.firestore.Timestamp.fromDate(expiresAtDate);

  const defaultBaseCents =
    typeof pending.pricePerItemCents === "number"
      ? pending.pricePerItemCents
      : TUTOR_PRICE_FULL_CENTS;

  // Resolve the active cohort (cohortActivated === true) for each item before
  // touching Firestore writes so we can place the student under
  // activeCohort/{cohortId}/students/{userId} instead of the legacy
  // subject/students path. outsideSubject items keep the legacy path because
  // they do not have an activation flow.
  const items = [];
  for (const it of rawItems) {
    const sub = TUTOR_SUBJECT_SUBCOLLECTION[it.subjectType];
    if (!sub) {
      items.push({ ...it, activeCohortId: null });
      continue;
    }

    if (it.subjectType === "outsideSubject") {
      items.push({ ...it, activeCohortId: null });
      continue;
    }

    const activeCohortColRef = db
      .collection("tutorAccounts")
      .doc(it.tutorId)
      .collection(sub)
      .doc(it.subjectId)
      .collection("activeCohort");

    let activeCohortSnap;
    try {
      activeCohortSnap = await activeCohortColRef
        .where("cohortActivated", "==", true)
        .get();
    } catch (err) {
      console.error("Failed to query activeCohort for", it, err);
      throw new functions.https.HttpsError(
        "internal",
        "Could not verify the cohort activation. Please try again."
      );
    }

    let activeCohortId = null;
    let latestTime = -Infinity;
    activeCohortSnap.forEach((docSnap) => {
      const data = docSnap.data() || {};
      const tFromActivate =
        data.cohortActivateTime?.toMillis?.() ??
        (typeof data.cohortActivateTime?.seconds === "number"
          ? data.cohortActivateTime.seconds * 1000
          : 0);
      const tFromCreated =
        data.created_at?.toMillis?.() ??
        (typeof data.created_at?.seconds === "number"
          ? data.created_at.seconds * 1000
          : 0);
      const t = Math.max(tFromActivate || 0, tFromCreated || 0);
      if (t >= latestTime) {
        latestTime = t;
        activeCohortId = docSnap.id;
      }
    });

    

    items.push({ ...it, activeCohortId });
  }

  const userRef = db.collection("users").doc(userId);
  const userSnap = await userRef.get();
  const userData = userSnap.exists ? userSnap.data() || {} : {};
  const userEmail =
    userData.email || userData.userEmail || session.customer_email || null;
  const userName = userData.name || userData.fullName || null;

  const tutoringSubscription = {
    status: "active",
    startedAt,
    expiresAt,
    interval: "month",
    totalCents: pending.totalCents || 0,
    subtotalCents: pending.subtotalCents || 0,
    vatCents: pending.vatCents || 0,
    currency: pending.currency || "usd",
    checkoutSessionId: session.id,
    paymentIntent: session.payment_intent ? String(session.payment_intent) : null,
    items,
    pendingEnrollmentId: pendingId,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  const cohortMeta = {
    userId,
    userEmail,
    userName,
    startedAt,
    expiresAt,
    sessionId: session.id,
    pendingId,
    perItemBaseCents: defaultBaseCents,
    perItemVatCents: Math.round(defaultBaseCents * TUTOR_VAT_RATE),
    perItemTotalCents:
      defaultBaseCents + Math.round(defaultBaseCents * TUTOR_VAT_RATE),
    currency: pending.currency || "usd",
    status: "active",
  };
  const newCohortEntries = items.map((it) => {
    const baseCents =
      typeof it.priceCents === "number" ? it.priceCents : defaultBaseCents;
    const itemVatCents =
      typeof it.vatCents === "number"
        ? it.vatCents
        : Math.round(baseCents * TUTOR_VAT_RATE);
    const itemTotalCents =
      typeof it.totalCents === "number" ? it.totalCents : baseCents + itemVatCents;
    return buildTutoringCohortEntry(
      {
        ...it,
        priceCents: baseCents,
        vatCents: itemVatCents,
        totalCents: itemTotalCents,
      },
      cohortMeta
    );
  });
  const tutoringCohorts = mergeTutoringCohorts(
    userData.tutoringCohorts,
    newCohortEntries
  );

  // Pre-fetch tutor display info (name/email) once per tutor so each payout
  // ledger entry is self-describing for the admin payouts dashboard.
  const tutorInfoCache = new Map();
  for (const it of items) {
    if (!it.tutorId || tutorInfoCache.has(it.tutorId)) continue;
    try {
      const tSnap = await db.collection("tutorAccounts").doc(it.tutorId).get();
      const tData = tSnap.exists ? tSnap.data() || {} : {};
      tutorInfoCache.set(it.tutorId, {
        name: tData?.personal?.fullName || tData?.name || "Tutor",
        email: tData?.email || tData?.personal?.email || null,
      });
    } catch (e) {
      tutorInfoCache.set(it.tutorId, { name: "Tutor", email: null });
    }
  }

  const batch = db.batch();
  batch.set(
    userRef,
    {
      tutoring: true,
      tutoringSubscription,
      tutoringCohorts,
    },
    { merge: true }
  );

  for (const it of items) {
    const sub = TUTOR_SUBJECT_SUBCOLLECTION[it.subjectType];
    if (!sub) continue;

    const subjectDocRef = db
      .collection("tutorAccounts")
      .doc(it.tutorId)
      .collection(sub)
      .doc(it.subjectId);

    const studentRef = it.activeCohortId
      ? subjectDocRef
          .collection("activeCohort")
          .doc(it.activeCohortId)
          .collection("students")
          .doc(userId)
      : subjectDocRef.collection("students").doc(userId);

    batch.set(
      studentRef,
      {
        userId,
        email: userEmail,
        name: userName,
        enrolledAt: startedAt,
        expiresAt,
        checkoutSessionId: session.id,
        tutorId: it.tutorId,
        subjectId: it.subjectId,
        subjectType: it.subjectType,
        activeCohortId: it.activeCohortId || null,
        itemName: it.itemName || "",
        status: "active",
      },
      { merge: true }
    );

    // Append a payout entry onto the active cohort document itself so each
    // cohort keeps a running list of every student subscription payment:
    // who paid, when, and how much. Each new subscription appends one map.
    if (it.activeCohortId) {
      const activeCohortDocRef = subjectDocRef
        .collection("activeCohort")
        .doc(it.activeCohortId);

      const itemBaseCents =
        typeof it.priceCents === "number" ? it.priceCents : defaultBaseCents;
      const itemVatCents =
        typeof it.vatCents === "number"
          ? it.vatCents
          : Math.round(itemBaseCents * TUTOR_VAT_RATE);
      const itemTotalCents =
        typeof it.totalCents === "number"
          ? it.totalCents
          : itemBaseCents + itemVatCents;

      // 35% platform / 65% tutor split for this single student payment.
      const split = computePayoutSplit(itemBaseCents, itemVatCents);
      const currency = pending.currency || "usd";

      const payoutEntry = {
        studentId: userId,
        studentName: userName,
        studentEmail: userEmail,
        // Timestamp of this subscription (arrayUnion forbids serverTimestamp,
        // so use a concrete client timestamp).
        timestamp: startedAt,
        pricingTier: it.pricingTier || "full",
        enrollmentMode: it.enrollmentMode || "standard",
        priceCents: itemBaseCents,
        vatCents: itemVatCents,
        totalCents: itemTotalCents,
        platformFeeCents: split.platformFeeCents,
        tutorShareCents: split.tutorShareCents,
        payoutStatus: "pending",
        currency,
        checkoutSessionId: session.id,
        expiresAt,
      };

      batch.set(
        activeCohortDocRef,
        {
          studentPayouts: admin.firestore.FieldValue.arrayUnion(payoutEntry),
          studentPayoutsTotalCents:
            admin.firestore.FieldValue.increment(itemTotalCents),
          studentPayoutsTutorShareCents:
            admin.firestore.FieldValue.increment(split.tutorShareCents),
          studentPayoutsUpdatedAt:
            admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      // Dedicated payout ledger entry (one per student->tutor cohort payment).
      // This is the source of truth for payout status used by both the tutor
      // earnings page and the admin payouts dashboard. Deterministic id keeps
      // re-confirmation idempotent.
      const tutorInfo = tutorInfoCache.get(it.tutorId) || {
        name: "Tutor",
        email: null,
      };
      const payoutDocId = buildTutorPayoutId(
        session.id,
        it.tutorId,
        it.subjectId,
        it.activeCohortId,
        userId
      );
      const payoutLedgerRef = db.collection("tutorPayouts").doc(payoutDocId);
      batch.set(
        payoutLedgerRef,
        {
          tutorId: it.tutorId,
          tutorName: tutorInfo.name,
          tutorEmail: tutorInfo.email,
          studentId: userId,
          studentName: userName,
          studentEmail: userEmail,
          subjectId: it.subjectId,
          subjectType: it.subjectType,
          subcollection: sub,
          itemName: it.itemName || "",
          cohortId: it.activeCohortId,
          pricingTier: it.pricingTier || "full",
          enrollmentMode: it.enrollmentMode || "standard",
          baseCents: split.baseCents,
          vatCents: split.vatCents,
          grossCents: split.grossCents,
          platformFeeCents: split.platformFeeCents,
          tutorShareCents: split.tutorShareCents,
          currency,
          status: "pending",
          checkoutSessionId: session.id,
          paymentIntent: session.payment_intent
            ? String(session.payment_intent)
            : null,
          enrolledAt: startedAt,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  }

  const paymentHistoryRef = db.collection("paymentHistory").doc();
  batch.set(paymentHistoryRef, {
    userId,
    type: "tutoring",
    status: "active",
    checkoutSessionId: session.id,
    items,
    totalCents: pending.totalCents || 0,
    subtotalCents: pending.subtotalCents || 0,
    vatCents: pending.vatCents || 0,
    currency: pending.currency || "usd",
    interval: "month",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    expiresAt,
  });

  batch.update(pendingRef, {
    status: "confirmed",
    confirmedAt: admin.firestore.FieldValue.serverTimestamp(),
    checkoutSessionId: session.id,
    expiresAt,
  });

  await batch.commit();

  return {
    ok: true,
    expiresAt: expiresAt.toMillis(),
    items,
    tutoringCohorts,
    studentId: userId,
  };
});

// ============================================================================
//  TUTOR PAYOUTS (Stripe Connect Express onboarding + admin-triggered transfers)
// ============================================================================

const TUTOR_PAYOUT_REFRESH_URL = `${BASE_URL}/tutor-dashboard?section=my-earnings&payout=refresh`;
const TUTOR_PAYOUT_RETURN_URL = `${BASE_URL}/tutor-dashboard?section=my-earnings&payout=return`;

function ensureStripeReady() {
  if (!stripe) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Stripe is not configured on the server."
    );
  }
}

async function syncConnectAccountStatus(tutorId, accountId) {
  const account = await stripe.accounts.retrieve(accountId);
  const status = {
    stripeConnectAccountId: accountId,
    payoutsEnabled: !!account.payouts_enabled,
    chargesEnabled: !!account.charges_enabled,
    payoutDetailsSubmitted: !!account.details_submitted,
    payoutRequirementsDue:
      account.requirements?.currently_due?.length || 0,
    payoutAccountUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };
  await db
    .collection("tutorAccounts")
    .doc(tutorId)
    .set({ payoutAccount: status }, { merge: true });
  return { account, status };
}

// Tutor-facing: create (or reuse) a Stripe Connect Express account and return a
// hosted onboarding link where the tutor securely enters their bank/payout
// details. Called from the "My Earnings" → "Manage payouts" flow.
exports.createTutorPayoutOnboardingLink = onCall(
  async (data, context) => {
    ensureStripeReady();
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Authentication required."
      );
    }
    const tutorId = context.auth.uid;
    const tutorRef = db.collection("tutorAccounts").doc(tutorId);
    const tutorSnap = await tutorRef.get();
    if (!tutorSnap.exists) {
      throw new functions.https.HttpsError(
        "not-found",
        "Tutor account not found."
      );
    }
    const tutorData = tutorSnap.data() || {};
    let accountId = tutorData?.payoutAccount?.stripeConnectAccountId || null;

    const tutorEmail =
      tutorData.email ||
      tutorData?.personal?.email ||
      context.auth.token?.email ||
      undefined;

    const createExpressAccount = async () => {
      const account = await stripe.accounts.create({
        type: "express",
        email: tutorEmail,
        capabilities: { transfers: { requested: true } },
        metadata: { tutorId },
      });
      await tutorRef.set(
        {
          payoutAccount: {
            stripeConnectAccountId: account.id,
            payoutsEnabled: false,
            payoutDetailsSubmitted: false,
            payoutAccountCreatedAt:
              admin.firestore.FieldValue.serverTimestamp(),
          },
        },
        { merge: true }
      );
      return account.id;
    };

    try {
      if (!accountId) {
        accountId = await createExpressAccount();
      }

      let accountLink;
      try {
        accountLink = await stripe.accountLinks.create({
          account: accountId,
          refresh_url: TUTOR_PAYOUT_REFRESH_URL,
          return_url: TUTOR_PAYOUT_RETURN_URL,
          type: "account_onboarding",
        });
      } catch (linkErr) {
        // If the stored account no longer exists in Stripe (e.g. deleted, or
        // created on a different Stripe account), recreate it once and retry.
        const code = linkErr?.code || linkErr?.raw?.code;
        const isMissing =
          code === "resource_missing" ||
          /No such account/i.test(linkErr?.message || "");
        if (isMissing) {
          accountId = await createExpressAccount();
          accountLink = await stripe.accountLinks.create({
            account: accountId,
            refresh_url: TUTOR_PAYOUT_REFRESH_URL,
            return_url: TUTOR_PAYOUT_RETURN_URL,
            type: "account_onboarding",
          });
        } else {
          throw linkErr;
        }
      }

      return { url: accountLink.url, accountId };
    } catch (err) {
      console.error("createTutorPayoutOnboardingLink failed:", {
        message: err?.message,
        type: err?.type,
        code: err?.code || err?.raw?.code,
        param: err?.param || err?.raw?.param,
      });
      // Surface the real Stripe reason so the tutor/admin can act on it
      // instead of a blank INTERNAL error.
      const reason =
        err?.raw?.message ||
        err?.message ||
        "Could not start payout setup.";
      throw new functions.https.HttpsError("failed-precondition", reason);
    }
  }
);

// Tutor-facing: returns the live onboarding/payout status of the connected
// account so the earnings page can show "ready to receive payouts" vs "finish
// setup".
exports.getTutorPayoutStatus = onCall(async (data, context) => {
  ensureStripeReady();
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "Authentication required."
    );
  }
  const tutorId = context.auth.uid;
  const tutorSnap = await db.collection("tutorAccounts").doc(tutorId).get();
  const accountId =
    tutorSnap.exists &&
    tutorSnap.data()?.payoutAccount?.stripeConnectAccountId;
  if (!accountId) {
    return { connected: false, payoutsEnabled: false, detailsSubmitted: false };
  }
  const { status } = await syncConnectAccountStatus(tutorId, accountId);
  return {
    connected: true,
    accountId,
    payoutsEnabled: status.payoutsEnabled,
    detailsSubmitted: status.payoutDetailsSubmitted,
    requirementsDue: status.payoutRequirementsDue,
  };
});

// Admin-facing: pay one or more pending payout ledger entries that all belong
// to the SAME tutor. Creates a single Stripe transfer to the tutor's connected
// account, records a payout batch ("transfer slip"), and flips the ledger
// entries to "paid". The three admin actions (pay-all-for-tutor,
// pay-one-cohort, pay-one-student) just pass the relevant set of payout ids.
exports.payTutorPayouts = onCall(async (data, context) => {
  ensureStripeReady();
  const adminInfo = await assertCallerIsPayoutAdmin(context);

  const payoutIds = Array.isArray(data?.payoutIds)
    ? data.payoutIds.map((x) => String(x || "").trim()).filter(Boolean)
    : [];
  if (!payoutIds.length) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "No payouts selected."
    );
  }
  if (payoutIds.length > 400) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Too many payouts in a single request."
    );
  }

  // Load all selected ledger docs.
  const refs = payoutIds.map((id) => db.collection("tutorPayouts").doc(id));
  const snaps = await db.getAll(...refs);

  const pending = [];
  let tutorId = null;
  let currency = null;
  for (const snap of snaps) {
    if (!snap.exists) continue;
    const d = snap.data() || {};
    if (d.status !== "pending") continue; // skip already-paid (idempotent)
    if (!tutorId) tutorId = d.tutorId;
    if (d.tutorId !== tutorId) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "All payouts in one transfer must belong to the same tutor."
      );
    }
    currency = currency || d.currency || "usd";
    pending.push({ ref: snap.ref, id: snap.id, data: d });
  }

  if (!pending.length) {
    return { ok: true, alreadyPaid: true, amountCents: 0, count: 0 };
  }

  const tutorSnap = await db.collection("tutorAccounts").doc(tutorId).get();
  const tutorData = tutorSnap.exists ? tutorSnap.data() || {} : {};
  const accountId = tutorData?.payoutAccount?.stripeConnectAccountId || null;
  if (!accountId) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "This tutor has not added their payout account yet."
    );
  }

  // Confirm the connected account can actually receive transfers.
  const account = await stripe.accounts.retrieve(accountId);
  if (!account.payouts_enabled) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "This tutor's payout account is not ready to receive transfers yet."
    );
  }

  const amountCents = pending.reduce(
    (sum, p) => sum + (Number(p.data.tutorShareCents) || 0),
    0
  );
  if (amountCents <= 0) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Selected payouts total zero."
    );
  }

  const batchRef = db.collection("payoutBatches").doc();

  // Create the Stripe transfer (platform balance -> tutor connected account).
  let transfer;
  try {
    transfer = await stripe.transfers.create(
      {
        amount: amountCents,
        currency: (currency || "usd").toLowerCase(),
        destination: accountId,
        description: `BMEssentia tutor payout (${pending.length} payment${
          pending.length === 1 ? "" : "s"
        })`,
        metadata: {
          tutorId,
          batchId: batchRef.id,
          payoutCount: String(pending.length),
        },
      },
      { idempotencyKey: `payout_${batchRef.id}` }
    );
  } catch (err) {
    console.error("payTutorPayouts transfer failed:", err);
    throw new functions.https.HttpsError(
      "internal",
      err?.message || "Stripe transfer failed."
    );
  }

  // Record the batch (this is the "transfer slip" BMEssentia issues) and flip
  // each ledger entry to paid in one atomic commit.
  const writeBatch = db.batch();
  const paidAt = admin.firestore.FieldValue.serverTimestamp();
  const lineItems = pending.map((p) => ({
    payoutId: p.id,
    studentId: p.data.studentId,
    studentName: p.data.studentName || p.data.studentEmail || "Student",
    cohortId: p.data.cohortId,
    subjectId: p.data.subjectId,
    itemName: p.data.itemName || "",
    tutorShareCents: Number(p.data.tutorShareCents) || 0,
    grossCents: Number(p.data.grossCents) || 0,
    platformFeeCents: Number(p.data.platformFeeCents) || 0,
  }));

  writeBatch.set(batchRef, {
    tutorId,
    tutorName: pending[0].data.tutorName || tutorData?.personal?.fullName || "Tutor",
    tutorEmail: pending[0].data.tutorEmail || tutorData?.email || null,
    amountCents,
    currency: (currency || "usd").toLowerCase(),
    payoutIds: pending.map((p) => p.id),
    items: lineItems,
    count: pending.length,
    transferId: transfer.id,
    destinationAccountId: accountId,
    status: "paid",
    paidByAdmin: adminInfo.email,
    slipNumber: `BME-${batchRef.id.slice(0, 8).toUpperCase()}`,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    paidAt,
  });

  for (const p of pending) {
    writeBatch.set(
      p.ref,
      {
        status: "paid",
        paidAt,
        transferId: transfer.id,
        payoutBatchId: batchRef.id,
        paidByAdmin: adminInfo.email,
      },
      { merge: true }
    );
  }

  await writeBatch.commit();

  return {
    ok: true,
    amountCents,
    count: pending.length,
    transferId: transfer.id,
    batchId: batchRef.id,
    slipNumber: `BME-${batchRef.id.slice(0, 8).toUpperCase()}`,
  };
});

// Hourly sweep that flips active tutoring subscriptions to "expired" once the
// expiresAt timestamp has passed, and mirrors the same status onto every
// student doc under each tutor's subject.
exports.expireTutorEnrollments = scheduled()
  .schedule("every 60 minutes")
  .timeZone("UTC")
  .onRun(async () => {
    const now = admin.firestore.Timestamp.now();
    const usersSnap = await db
      .collection("users")
      .where("tutoringSubscription.status", "==", "active")
      .get();
    if (usersSnap.empty) {
      console.log("expireTutorEnrollments: no active subscriptions");
      return null;
    }

    let processed = 0;
    let batch = db.batch();
    let opCount = 0;

    for (const userDoc of usersSnap.docs) {
      const data = userDoc.data() || {};
      const sub = data.tutoringSubscription || {};
      const expiresAt = sub.expiresAt;
      if (!expiresAt || expiresAt.toMillis() > now.toMillis()) continue;

      const items = Array.isArray(sub.items) ? sub.items : [];
      const updatedCohorts = markTutoringCohortsExpired(
        data.tutoringCohorts,
        items,
        now
      );

      batch.update(userDoc.ref, {
        "tutoringSubscription.status": "expired",
        "tutoringSubscription.expiredAt":
          admin.firestore.FieldValue.serverTimestamp(),
        tutoringCohorts: updatedCohorts,
      });
      opCount++;

      for (const it of items) {
        const subc = TUTOR_SUBJECT_SUBCOLLECTION[it?.subjectType];
        if (!subc || !it?.tutorId || !it?.subjectId) continue;
        const subjectDocRef = db
          .collection("tutorAccounts")
          .doc(it.tutorId)
          .collection(subc)
          .doc(it.subjectId);
        const studentRef = it.activeCohortId
          ? subjectDocRef
              .collection("activeCohort")
              .doc(it.activeCohortId)
              .collection("students")
              .doc(userDoc.id)
          : subjectDocRef.collection("students").doc(userDoc.id);
        batch.update(studentRef, {
          status: "expired",
          expiredAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        opCount++;
        if (opCount >= 400) {
          await batch.commit();
          batch = db.batch();
          opCount = 0;
        }
      }

      processed++;
    }

    if (opCount > 0) await batch.commit();
    console.log(`expireTutorEnrollments: expired ${processed} user(s)`);
    return null;
  });

// ============================================================================
//  LIVE LECTURE — scheduled meeting creation (LiveKit via backend API)
// ============================================================================

const { runLiveLectureMeetingScheduler } = require("./liveLectureScheduler");

exports.scheduleLiveLectureMeetings = onSchedule(
  {
    schedule: "every 1 minutes",
    timeZone: "Asia/Karachi",
    timeoutSeconds: 540,
    memory: "512MiB",
    serviceAccount: SERVICE_ACCOUNT_EMAIL,
  },
  async () => {
    try {
      await runLiveLectureMeetingScheduler(
        db,
        admin.firestore.FieldValue
      );
    } catch (error) {
      console.error("scheduleLiveLectureMeetings:", error);
    }
    return null;
  }
);

exports.sendMessageNotification = onDocumentCreated(
  {
    document: "users/{uid}/messages/{userId}/usersMessages/{messageId}",
    region: "us-central1",
    serviceAccount: SERVICE_ACCOUNT_EMAIL,
  },
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) {
      console.log("No data found.");
      return;
    }

    const messageData = snapshot.data();
    const receiverId = messageData.receiverId;
    const senderId = messageData.senderId;

    if (event.params.uid !== receiverId) {
      return null;
    }

    if (!messageData || !receiverId || !senderId) {
      console.log("Missing required data.");
      return null;
    }

    try {
      const receiverDoc = await admin.firestore().collection("users").doc(receiverId).get();
      if (!receiverDoc.exists || !receiverDoc.data().token) {
        console.log("Receiver FCM token not found.");
        return null;
      }
      const receiverFcmToken = receiverDoc.data().token;

      const senderDoc = await admin.firestore().collection("users").doc(senderId).get();
      if (!senderDoc.exists) {
        console.log("Sender details not found.");
        return null;
      }
      const senderName = senderDoc.data().name || "Unknown User";
      const senderImage = senderDoc.data().pfp || "";

      const payload = {
        notification: {
          title: `${senderName} sent you a message`,
          body: messageData.message || "You have a new message!",
          image: senderImage,
          sound: "default",
        },
        data: {
          senderId: senderId,
          messageId: event.params.messageId,
          click_action: "FLUTTER_NOTIFICATION_CLICK",
        },
        token: receiverFcmToken,
      };

      await admin.messaging().send(payload);
      console.log("Notification sent successfully!");
    } catch (error) {
      console.error("Error sending notification:", error);
    }

    return null;
  }
);

const fishAudioProxy = require("./fishAudioProxy");
exports.fishAudioTtsHttp = fishAudioProxy.fishAudioTtsHttp;
exports.fishAudioVoicesHttp = fishAudioProxy.fishAudioVoicesHttp;
