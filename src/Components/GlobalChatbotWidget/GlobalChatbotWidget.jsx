import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Draggable from "react-draggable";
import { useLocation } from "react-router-dom";
import { getFunctions, httpsCallable } from "firebase/functions";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import {
  getDownloadURL,
  ref as storageRef,
  uploadString,
} from "firebase/storage";
import { firestore, storage, auth, app } from "../../firebase";
import { onAuthStateChanged, signInAnonymously } from "firebase/auth";
import { isInstituteUser } from "../../utils/isInstituteUser";
import ProductTour from "../../customComponents/ProductTour/ProductTour";
import OptimizedEquationRenderer from "../../utils/OptimizedEquationRenderer";
import "../../utils/optimizedEquationStyles.css";
import "./GlobalChatbotWidget.css";
import chatbotLottie from "../../Components/NewHome/assets/Ai Robot Vector Art.lottie";
import logo from "../../assets/vite.svg";
// import chatbot_img from "../../assets/chatbot_img.png";
import chatbot_img from "../NewHome/assets/homeHD/AIMan.png";
import {
  isInTasteMode,
  recordTasteAiPrompt,
  getTasteAiPromptCount,
  getActiveTasteType,
} from "../../utils/tasteSystem";
import { getOrCreateVisitorId } from "../../utils/visitorTracking";

/** Hide the global chatbot FAB on these paths (exact `/` only; others match nested routes). */
const GLOBAL_HIDE_CHATBOTS_PATHS = [
  "/",
  "/new",
  "/taste",
  "/login",
  "/signup",
  "/auth",
  "/bme-experience",
  "/bme-preview",
  "/bme-cycles",
  "/bme-architect",
  "/learn-stack-system",
  "/learn-institutional-license",
  "/b2b-gallery",
  "/stack",
  "/mystack",
  "/institute",
  "/bme-institute-request",
  "/bme-monthly-start",
  "/bme-stack-interface",
  "/my-sub",
  "/choose-stack-duration",
  "/dashboard",
  "/payment",
  "/addstack",
  "/success",
];

function isPathGloballyHidden(pathname) {
  const path = pathname.toLowerCase();
  return GLOBAL_HIDE_CHATBOTS_PATHS.some((p) => {
    const pl = p.toLowerCase();
    if (pl === "/") return path === "/";
    return path === pl || path.startsWith(`${pl}/`);
  });
}

/** ProductTour: tooltip uses position "left" so the card sits to the left of each highlight. */
const GLOBAL_CHATBOT_TOUR_STEPS = [
  {
    selector: ".global-chatbot-fab",
    title: "Open Essentia Assistant",
    description:
      "Tap the BMEssentia icon in the bottom-right corner to open the assistant. Open it now, or press Next to continue the tour on the next screens.",
    position: "left",
  },
  {
    selector: ".chatbot-upload-button",
    title: "Step 1 — Upload anything you don't understand.",
    description: `A slide that won't click. An equation you've memorized but can't apply. A device diagram that looks like chaos. A question you got wrong.

Screenshot it. Upload it. Tell the assistant how you want it explained:
• "Dummy terms"
• "Full technical depth"
• "Like I'm five"
• "Like an engineer would think about it"

Real clarity. No "go reread the chapter." No definitions copied from Wikipedia.`,
    position: "left",
  },
  {
    selector: ".global-chatbot-composer-textarea",
    title: "Step 2 — Ask anything.",
    description: `Devices: "How does a pacemaker sense and pace?" • "What are the failure modes of an infusion pump?"

Physics: "Why does MRI use radiofrequency pulses?" • "What's the difference between biphasic and monophasic defibrillation?"

Career: "What's the fastest path from $65K to $100K?" • "Should I do a PhD or go into industry?"

Study: "I have an exam in 10 days — give me a protocol" • "I got this wrong — explain why"

No generic answers. Every response engineered for BMEs.

Use this highlighted field (placeholder: "Essentia Assistant, help me with...") to ask in your own words.`,
    position: "left",
  },
  {
    selector: ".global-chatbot-panel__messages",
    title: "Step 3 — Get direction, not drift.",
    description: `22+ courses. 70+ devices. 162+ guides. 13,000+ questions.

Without direction, it's easy to wander.

Tell the assistant where you are:
• "I'm a student trying to get sharper on devices"
• "I don't know where to start"
• "I have an interview in two weeks"
• "This is my current stack — where do I start from?"

It will tell you exactly what to do next — which course, which device, which guide, in what order, and why.`,
    position: "left",
  },
  {
    selector: ".global-chatbot-fab",
    title: "Step 4 — Tap the icon. Get unstuck in seconds.",
    description: `Bottom-right corner. Any page. Any time.

If you're stuck on something — anything — the assistant is the reason you don't stay stuck.

Don't reread it five more times. Don't skip it. Don't wait.

Tap it. Ask it. Move forward.

Always on. Always BME. Always yours.`,
    position: "left",
  },
];

/** Mirrors Home subscription checks: active paid plan or valid free trial; institute users count as entitled. */
function toSubscriptionExpiryDate(expiryDate) {
  if (!expiryDate) return null;
  if (typeof expiryDate.toDate === "function") return expiryDate.toDate();
  const parsed = new Date(expiryDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isActiveBulkSubscription(userData, subscription) {
  if (!subscription) return false;
  const isBulk =
    userData?.bulkUser === true || subscription.bulkUser === true;
  if (!isBulk) return false;
  if (subscription.status && subscription.status !== "active") return false;
  const expiry = toSubscriptionExpiryDate(subscription.expiryDate);
  if (!expiry) return true;
  return expiry > new Date();
}

function resolveChatbotSession(authUser) {
  if (typeof window === "undefined") {
    return { userId: "", isLoggedIn: false };
  }
  const uid =
    localStorage.getItem("uid") || localStorage.getItem("userId") || "";
  const isBulk = localStorage.getItem("bulkUser") === "true";

  // Bulk users are not in Firebase Auth — they sign in anonymously so that
  // Firebase callable functions (AI chatbot) accept their requests.  The
  // anonymous auth.uid must NOT be used as the Firestore userId; the real
  // document id is always the one stored in localStorage during login.
  if (isBulk && uid) {
    return { userId: uid, isLoggedIn: true };
  }

  // Anonymous Firebase auth is not an account. Never treat it as logged in.
  if (!uid || authUser?.isAnonymous) {
    return { userId: "", isLoggedIn: false };
  }

  return { userId: uid, isLoggedIn: true };
}

/** Mirrors Home subscription checks: active paid plan or valid free trial; institute users count as entitled. */
function computeHasSubscriptionEntitlement(userData) {
  if (isInstituteUser()) return true;
  if (!userData) return false;
  const subscription = userData.subscriptionPlan;
  if (isActiveBulkSubscription(userData, subscription)) return true;
  const freeTrialExpired = userData.freeTrialExpired || false;
  if (!subscription?.expiryDate) return false;
  const expiryDate = toSubscriptionExpiryDate(subscription.expiryDate);
  if (!expiryDate || expiryDate <= new Date()) return false;
  if (subscription.plan !== "free_trial") return true;
  return !freeTrialExpired;
}

const formatTime = (value) =>
  new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const MAX_THREADS = 5;
const LONG_WORD_LEN = 8;
const MAX_CONTEXT_MESSAGES = 8;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_COMPOSER_LINES = 10;

const CHAT_TEX_RE =
  /\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$\$([\s\S]+?)\$\$|\$([^\n$]+?)\$/g;
const CHAT_INLINE_MATH_HINT_RE = /[=^_\\]|\\[a-zA-Z]+|[+\-*/]/;

const escapeHtml = (value = "") =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const escapeAttr = (value = "") =>
  escapeHtml(value).replace(/`/g, "&#96;");

const buildChatHtmlFromText = (rawText = "") => {
  if (!rawText) return "";
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  let html = "";
  let lastIndex = 0;

  for (const match of normalized.matchAll(CHAT_TEX_RE)) {
    const matchText = match[0] || "";
    const latex = (match[1] || match[2] || match[3] || match[4] || "").trim();
    const isInlineDollar = Boolean(match[4]);
    const mode = match[1] || match[3] ? "block" : "inline";
    html += escapeHtml(normalized.slice(lastIndex, match.index));

    if (latex && (!isInlineDollar || CHAT_INLINE_MATH_HINT_RE.test(latex))) {
      html += `<span class="math-equation-wrapper" data-latex="${escapeAttr(
        latex,
      )}" data-original="${escapeAttr(matchText)}" data-math-mode="${mode}">${escapeHtml(
        matchText,
      )}</span>`;
    } else {
      html += escapeHtml(matchText);
    }

    lastIndex = match.index + matchText.length;
  }

  html += escapeHtml(normalized.slice(lastIndex));
  return html.replace(/\n/g, "<br />");
};

/* ───────────────────────────────────────────────────────────────────────────
 * Rich markdown + math renderer for assistant (Claude) replies.
 * Claude answers in Markdown — render it as real headings/lists/code/bold/links
 * instead of stripping it to flat text, while preserving LaTeX math wrappers so
 * OptimizedEquationRenderer can typeset them.
 * ─────────────────────────────────────────────────────────────────────────── */
const MATH_TOKEN_OPEN = "\uE000";
const MATH_TOKEN_CLOSE = "\uE001";

/** Replace math segments with placeholder tokens; non-math `$...$` stays literal. */
const tokenizeMath = (normalized) => {
  const placeholders = [];
  let out = "";
  let lastIndex = 0;

  for (const match of normalized.matchAll(CHAT_TEX_RE)) {
    const matchText = match[0] || "";
    const latex = (match[1] || match[2] || match[3] || match[4] || "").trim();
    const isInlineDollar = Boolean(match[4]);
    const mode = match[1] || match[3] ? "block" : "inline";
    out += normalized.slice(lastIndex, match.index);

    if (latex && (!isInlineDollar || CHAT_INLINE_MATH_HINT_RE.test(latex))) {
      const spanHtml = `<span class="math-equation-wrapper" data-latex="${escapeAttr(
        latex,
      )}" data-original="${escapeAttr(matchText)}" data-math-mode="${mode}">${escapeHtml(
        matchText,
      )}</span>`;
      out += `${MATH_TOKEN_OPEN}${placeholders.length}${MATH_TOKEN_CLOSE}`;
      placeholders.push(spanHtml);
    } else {
      out += matchText;
    }

    lastIndex = match.index + matchText.length;
  }

  out += normalized.slice(lastIndex);
  return { text: out, placeholders };
};

/** Inline markdown: code, bold, italics, strikethrough, links. Input is escaped first. */
const renderInlineMarkdown = (raw = "") => {
  let s = escapeHtml(raw);

  s = s.replace(
    /`([^`]+)`/g,
    (_m, code) => `<code class="chat-md-code">${code}</code>`,
  );
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
  s = s.replace(/(^|[^_\w])_([^_\s][^_]*?)_(?![_\w])/g, "$1<em>$2</em>");
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  s = s.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,
    (_m, label, url) =>
      `<a class="chat-md-link" href="${url}" target="_blank" rel="noreferrer noopener">${label}</a>`,
  );

  return s;
};

/** Block-level markdown: fenced code, headings, hr, blockquotes, lists, paragraphs. */
const renderMarkdownBlocks = (src = "") => {
  const lines = src.split("\n");
  const out = [];
  let i = 0;

  let listType = null;
  let listItems = [];
  const flushList = () => {
    if (listType) {
      out.push(
        `<${listType} class="chat-md-list">${listItems.join("")}</${listType}>`,
      );
      listType = null;
      listItems = [];
    }
  };

  let paraLines = [];
  const flushPara = () => {
    if (paraLines.length) {
      out.push(
        `<p class="chat-md-p">${paraLines
          .map(renderInlineMarkdown)
          .join("<br />")}</p>`,
      );
      paraLines = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^```/.test(trimmed)) {
      flushPara();
      flushList();
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push(
        `<pre class="chat-md-pre"><code>${escapeHtml(
          codeLines.join("\n"),
        )}</code></pre>`,
      );
      continue;
    }

    if (trimmed === "") {
      flushPara();
      flushList();
      i += 1;
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flushPara();
      flushList();
      const level = heading[1].length;
      out.push(
        `<div class="chat-md-h chat-md-h${level}">${renderInlineMarkdown(
          heading[2],
        )}</div>`,
      );
      i += 1;
      continue;
    }

    if (/^([-*_])(\s*\1){2,}$/.test(trimmed)) {
      flushPara();
      flushList();
      out.push('<hr class="chat-md-hr" />');
      i += 1;
      continue;
    }

    const quote = /^>\s?(.*)$/.exec(trimmed);
    if (quote) {
      flushPara();
      flushList();
      const quoteLines = [quote[1]];
      i += 1;
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      out.push(
        `<blockquote class="chat-md-quote">${quoteLines
          .map(renderInlineMarkdown)
          .join("<br />")}</blockquote>`,
      );
      continue;
    }

    const unordered = /^[-*+]\s+(.*)$/.exec(trimmed);
    if (unordered) {
      flushPara();
      if (listType !== "ul") {
        flushList();
        listType = "ul";
      }
      listItems.push(`<li>${renderInlineMarkdown(unordered[1])}</li>`);
      i += 1;
      continue;
    }

    const ordered = /^(\d+)[.)]\s+(.*)$/.exec(trimmed);
    if (ordered) {
      flushPara();
      if (listType !== "ol") {
        flushList();
        listType = "ol";
      }
      listItems.push(`<li>${renderInlineMarkdown(ordered[2])}</li>`);
      i += 1;
      continue;
    }

    flushList();
    paraLines.push(trimmed);
    i += 1;
  }

  flushPara();
  flushList();
  return out.join("");
};

const buildRichChatHtmlFromText = (rawText = "") => {
  if (!rawText) return "";
  const normalized = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const { text, placeholders } = tokenizeMath(normalized);
  let html = renderMarkdownBlocks(text);

  placeholders.forEach((spanHtml, index) => {
    html = html.split(`${MATH_TOKEN_OPEN}${index}${MATH_TOKEN_CLOSE}`).join(spanHtml);
  });

  return html;
};

const makeMessage = ({
  from,
  text = "",
  image = null,
  isThinking = false,
  isGreeting = false,
  hasError = false,
  time = null,
}) => ({
  id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  from,
  text,
  image,
  isThinking,
  isGreeting,
  hasError,
  time: typeof time === "number" ? time : Date.now(),
});

const welcomeMessages = (timestamp) => [
  makeMessage({
    from: "bot",
    text: "Essentia Assistant online. Ask your question and I will take it from there.",
    isGreeting: true,
    time: typeof timestamp === "number" ? timestamp : Date.now(),
  }),
];

/** 2-char thread label from the first user message (see product rules). */
function deriveThreadTitle(firstUserText, imageFileName) {
  const text = (firstUserText || "").trim();
  if (!text) {
    if (imageFileName && imageFileName.trim()) {
      const base = imageFileName.replace(/\.[^.]+$/, "");
      return base.slice(0, 2).toUpperCase() || "IM";
    }
    return "··";
  }
  const words = text.split(/\s+/).filter(Boolean);
  const first = words[0] || "";

  if (first.length >= LONG_WORD_LEN) {
    return first.slice(0, 2).toUpperCase();
  }
  if (words.length >= 2) {
    const a = first.charAt(0);
    const b = (words[1] || "").charAt(0) || "";
    return `${a}${b || "·"}`.toUpperCase();
  }
  return first.slice(0, 2).toUpperCase().padEnd(2, "·");
}

function makeThread({
  id = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
  title = "…",
  messages = null,
  createdAt = Date.now(),
  isDeleted = false,
} = {}) {
  const nextMessages = messages ?? welcomeMessages(createdAt);
  return {
    id,
    title,
    messages: nextMessages,
    createdAt,
    isDeleted,
  };
}

const resolveTimestamp = (value) => {
  if (typeof value === "number") return value;
  if (value?.toMillis) return value.toMillis();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  return null;
};

const normalizeStoredMessage = (data, id) => ({
  id,
  from: data?.from || "bot",
  text: data?.text || "",
  image: data?.image || null,
  isThinking: false,
  isGreeting: Boolean(data?.isGreeting),
  hasError: Boolean(data?.hasError),
  time: resolveTimestamp(data?.time) ?? Date.now(),
});

const ensureGreetingMessages = (messages, fallbackTime) => {
  if (!messages || messages.length === 0) return welcomeMessages(fallbackTime);
  if (messages.some((msg) => msg.isGreeting)) return messages;
  const firstTime =
    typeof messages[0]?.time === "number" ? messages[0].time : Date.now();
  return [...welcomeMessages(firstTime - 1), ...messages];
};

const getThreadRef = (userId, threadId) =>
  doc(firestore, "chatBotMessages", userId, "threads", threadId);

const getMessagesRef = (userId, threadId) =>
  collection(
    firestore,
    "chatBotMessages",
    userId,
    "threads",
    threadId,
    "messages",
  );

const uploadChatImage = async (userId, threadId, messageId, image) => {
  if (!image?.url || typeof image.url !== "string") return null;
  const isDataUrl = image.url.startsWith("data:");
  if (!isDataUrl) {
    return {
      url: image.url,
      fileName: image.fileName || "",
      mediaType: image.mediaType || "",
    };
  }
  try {
    const path = `chatBotMessages/${userId}/${threadId}/${messageId}`;
    const fileRef = storageRef(storage, path);
    await uploadString(fileRef, image.url, "data_url");
    const downloadUrl = await getDownloadURL(fileRef);
    return {
      url: downloadUrl,
      fileName: image.fileName || "",
      mediaType: image.mediaType || "",
    };
  } catch (error) {
    console.error("Chatbot image upload failed:", error);
    return null;
  }
};

const persistMessageToFirestore = async ({
  userId,
  threadId,
  message,
  threadTitle,
  threadCreatedAt,
}) => {
  if (!userId || !threadId || !message) return;
  const timeValue = resolveTimestamp(message.time) ?? Date.now();
  const imagePayload = await uploadChatImage(
    userId,
    threadId,
    message.id,
    message.image,
  );
  const messagePayload = {
    from: message.from,
    text: message.text || "",
    image: imagePayload,
    time: timeValue,
    isGreeting: Boolean(message.isGreeting),
    hasError: Boolean(message.hasError),
  };

  await setDoc(
    doc(getMessagesRef(userId, threadId), message.id),
    messagePayload,
    {
      merge: true,
    },
  );

  const threadUpdate = {
    updatedAt: Date.now(),
    lastMessageAt: timeValue,
    isDeleted: false,
  };
  if (threadTitle) threadUpdate.title = threadTitle;
  if (threadCreatedAt) threadUpdate.createdAt = threadCreatedAt;
  await setDoc(getThreadRef(userId, threadId), threadUpdate, { merge: true });
};

const createThreadInFirestore = async (userId) => {
  const now = Date.now();
  const threadRef = doc(
    collection(firestore, "chatBotMessages", userId, "threads"),
  );
  const threadData = {
    title: "…",
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
    lastMessageAt: null,
  };
  await setDoc(
    doc(firestore, "chatBotMessages", userId),
    { updatedAt: now },
    { merge: true },
  );
  await setDoc(threadRef, threadData);
  return makeThread({
    id: threadRef.id,
    title: threadData.title,
    createdAt: now,
  });
};

const clearThreadMessagesInFirestore = async (userId, threadId, nextTitle) => {
  const messagesRef = getMessagesRef(userId, threadId);
  const snap = await getDocs(messagesRef);
  if (!snap.empty) {
    const batch = writeBatch(firestore);
    snap.forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
  }
  await setDoc(
    getThreadRef(userId, threadId),
    {
      title: nextTitle,
      updatedAt: Date.now(),
      lastMessageAt: null,
    },
    { merge: true },
  );
};

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const buildApiMessages = (messages) => {
  const filtered = messages
    .filter((msg) => msg && !msg.isGreeting && !msg.isThinking && !msg.hasError)
    .slice(-MAX_CONTEXT_MESSAGES);

  return filtered
    .map((msg) => {
      const trimmedText = msg.text?.trim?.() || "";
      const hasImage = Boolean(msg.image?.base64 && msg.image?.mediaType);
      if (!trimmedText && !hasImage) return null;

      const content = [];
      if (trimmedText) {
        content.push({ type: "text", text: trimmedText });
      }
      if (hasImage) {
        content.push({
          type: "image_url",
          image_url: {
            url: `data:${msg.image.mediaType};base64,${msg.image.base64}`,
          },
        });
      }

      return {
        role: msg.from === "user" ? "user" : "assistant",
        content: content.length === 1 && content[0].type === "text" ? trimmedText : content,
      };
    })
    .filter(Boolean);
};

const normalizeChatDisplayText = (text, { stripMarkdown = false } = {}) => {
  if (!text || typeof text !== "string") return "";
  let result = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!stripMarkdown) return result.trim();

  result = result
    .replace(/#{1,6}\s*/g, "")
    .replace(/\*{1,3}(.+?)\*{1,3}/g, "$1")
    .replace(/_{1,3}(.+?)_{1,3}/g, "$1")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/==(.+?)==/g, "$1")
    .replace(/`{3}[\s\S]*?`{3}/g, "")
    .replace(/~~~[\s\S]*?~~~/g, "")
    .replace(/`(.+?)`/g, "$1")
    .replace(/^[-*_]{3,}\s*$/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/^>\s*/gm, "")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/^\|.*\|$/gm, "")
    .replace(/^[-|:\s]+$/gm, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\\/g, "")
    .replace(/:::.*$/gm, "")
    .replace(/\s*[—–]\s*/g, ": ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return result;
};

export default function GlobalChatbotWidget() {
  const location = useLocation();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("uid") || localStorage.getItem("userId") || ""
      : "",
  );
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [pendingImage, setPendingImage] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [tasteAiLocked, setTasteAiLocked] = useState(false);
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);
  const [threadLimitHint, setThreadLimitHint] = useState("");
  const [isFabDragging, setIsFabDragging] = useState(false);
  const buttonDraggedRef = useRef(false);
  /** After opening via touch `onStop`, ignore the synthetic click so the panel does not immediately close. */
  const suppressFabClickRef = useRef(false);
  /** Draggable node position at pointer down — only treat as drag after movement past threshold (avoids blocking click). */
  const fabDragOriginRef = useRef({ x: 0, y: 0 });
  /** Fat-finger / touch jitter often exceeds 8px and was treating taps as drags (blocking open on mobile). */
  const FAB_DRAG_MOVE_THRESHOLD_PX = 14;
  /** Last ProductTour step index — ignore repeated onStepChange(0) so opening the panel is not undone by tour reposition. */
  const prevChatbotTourStepRef = useRef(-1);
  const [panelWidth, setPanelWidth] = useState(430);
  const [panelHeight, setPanelHeight] = useState(500);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 768px)").matches
      : false,
  );
  const functions = useMemo(() => getFunctions(app, "us-central1"), []);
  const callEssentiaChat = useMemo(
    () => httpsCallable(functions, "essentiaChatGpt"),
    [functions],
  );
  const resizeMeta = useRef({
    active: false,
    startX: 0,
    startY: 0,
    startW: 380,
    startH: 500,
  });
  const messagesEndRef = useRef(null);
  const composerRef = useRef(null);
  const composerPreviewRef = useRef(null);
  const [composerHeight, setComposerHeight] = useState(null);
  const [composerScrollable, setComposerScrollable] = useState(false);
  const [subscriptionReady, setSubscriptionReady] = useState(false);
  const [hasSubscriptionEntitlement, setHasSubscriptionEntitlement] =
    useState(false);
  const [showChatbotTour, setShowChatbotTour] = useState(false);
  /** Synced from ProductTour onStepChange — used to lock the panel open during in-panel steps. */
  const [chatbotTourStepIndex, setChatbotTourStepIndex] = useState(0);
  const composerPreviewHtml = useMemo(
    () => buildChatHtmlFromText(inputValue || ""),
    [inputValue],
  );

  useEffect(() => {
    const scriptId = "dotlottie-player-script";
    if (document.getElementById(scriptId)) return;
    const script = document.createElement("script");
    script.id = scriptId;
    script.src =
      "https://unpkg.com/@dotlottie/player-component@latest/dist/dotlottie-player.mjs";
    script.type = "module";
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 768px)");
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", sync);
      return () => mq.removeEventListener("change", sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  useEffect(() => {
    if (!isOpen || !isMobileViewport) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, isMobileViewport]);

  useEffect(() => {
    const syncSession = (authUser = auth.currentUser) => {
      const { userId, isLoggedIn: loggedIn } = resolveChatbotSession(authUser);
      setCurrentUserId(userId);
      setIsLoggedIn(loggedIn);
      if (!loggedIn && !isInTasteMode()) setIsOpen(false);
      if (!loggedIn && isInTasteMode()) {
        setIsLoadingThreads(false);
        setSubscriptionReady(true);
      }
    };

    syncSession();

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      syncSession(user);
    });

    const onAuthChange = () => syncSession(auth.currentUser);
    window.addEventListener("authChange", onAuthChange);
    window.addEventListener("storage", onAuthChange);
    return () => {
      unsubAuth();
      window.removeEventListener("authChange", onAuthChange);
      window.removeEventListener("storage", onAuthChange);
    };
  }, []);

  useEffect(() => {
    if (!currentUserId) {
      setHasSubscriptionEntitlement(false);
      setSubscriptionReady(false);
      return;
    }

    setSubscriptionReady(false);
    const userDocRef = doc(firestore, "users", currentUserId);
    const unsubscribe = onSnapshot(
      userDocRef,
      (snap) => {
        const data = snap.exists() ? snap.data() : null;
        setHasSubscriptionEntitlement(computeHasSubscriptionEntitlement(data));
        setSubscriptionReady(true);
      },
      (err) => {
        console.error("GlobalChatbotWidget subscription listener:", err);
        setHasSubscriptionEntitlement(false);
        setSubscriptionReady(true);
      },
    );
    return () => unsubscribe();
  }, [currentUserId]);

  useEffect(() => {
    if (!currentUserId) return;
    const refreshInstituteEntitlement = () => {
      if (isInstituteUser()) {
        setHasSubscriptionEntitlement(true);
        setSubscriptionReady(true);
      }
    };
    window.addEventListener("focus", refreshInstituteEntitlement);
    return () =>
      window.removeEventListener("focus", refreshInstituteEntitlement);
  }, [currentUserId]);

  useEffect(() => {
    if (!currentUserId) {
      setThreads([]);
      setActiveThreadId(null);
      setIsLoadingThreads(false);
      return;
    }

    let cancelled = false;
    setThreads([]);
    setActiveThreadId(null);

    const loadThreads = async () => {
      setIsLoadingThreads(true);
      try {
        const threadsSnap = await getDocs(
          collection(firestore, "chatBotMessages", currentUserId, "threads"),
        );
        const activeThreads = threadsSnap.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
          .filter((thread) => !thread.isDeleted);

        activeThreads.sort(
          (a, b) =>
            (resolveTimestamp(a.createdAt) ?? 0) -
            (resolveTimestamp(b.createdAt) ?? 0),
        );

        const loadedThreads = [];
        for (const thread of activeThreads) {
          const messagesSnap = await getDocs(
            query(
              getMessagesRef(currentUserId, thread.id),
              orderBy("time", "asc"),
            ),
          );
          const messages = messagesSnap.docs.map((msgSnap) =>
            normalizeStoredMessage(msgSnap.data(), msgSnap.id),
          );
          loadedThreads.push(
            makeThread({
              id: thread.id,
              title: thread.title || "…",
              createdAt: resolveTimestamp(thread.createdAt) ?? Date.now(),
              messages: ensureGreetingMessages(
                messages,
                resolveTimestamp(thread.createdAt) ?? Date.now(),
              ),
              isDeleted: Boolean(thread.isDeleted),
            }),
          );
        }

        if (loadedThreads.length === 0) {
          const freshThread = await createThreadInFirestore(currentUserId);
          loadedThreads.push(freshThread);
        }

        if (!cancelled) {
          setThreads(loadedThreads);
          setActiveThreadId((prev) =>
            loadedThreads.some((thread) => thread.id === prev)
              ? prev
              : loadedThreads[0].id,
          );
        }
      } catch (error) {
        console.error("Chatbot thread load failed:", error);
        if (!cancelled) {
          const fallback = makeThread();
          setThreads([fallback]);
          setActiveThreadId(fallback.id);
        }
      } finally {
        if (!cancelled) setIsLoadingThreads(false);
      }
    };

    loadThreads();

    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  const activeMessages = useMemo(() => {
    const thread = threads.find((t) => t.id === activeThreadId);
    return thread?.messages ?? [];
  }, [threads, activeThreadId]);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [activeMessages, isOpen]);

  useEffect(() => {
    const onMove = (event) => {
      if (!resizeMeta.current.active || isExpanded) return;
      const deltaX = resizeMeta.current.startX - event.clientX;
      const deltaY = resizeMeta.current.startY - event.clientY;
      const nextWidth = Math.max(
        320,
        Math.min(580, resizeMeta.current.startW + deltaX),
      );
      const nextHeight = Math.max(
        380,
        Math.min(720, resizeMeta.current.startH + deltaY),
      );
      setPanelWidth(nextWidth);
      setPanelHeight(nextHeight);
    };

    const onUp = () => {
      resizeMeta.current.active = false;
      document.body.classList.remove("chatbot-resizing");
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [isExpanded]);

  const inTasteMode = isInTasteMode();

  useEffect(() => {
    if (inTasteMode && !isLoggedIn && getTasteAiPromptCount() >= 3) {
      setTasteAiLocked(true);
    }
  }, [inTasteMode, isLoggedIn]);

  /** Guest FAB only on the assigned taste study page (device / course / guide). */
  const isTasteStudyContentPath = useMemo(() => {
    const path = (location.pathname || "").toLowerCase();
    let urlTaste = null;
    try {
      const q = new URLSearchParams(location.search || "").get("taste");
      if (q === "device" || q === "course" || q === "guide") urlTaste = q;
    } catch {
      /* ignore */
    }
    const tasteType = urlTaste || (inTasteMode ? getActiveTasteType() : null);
    if (!tasteType) return false;

    if (tasteType === "device") {
      return path.startsWith("/device-details");
    }
    if (tasteType === "course") {
      return (
        path.startsWith("/course-details") || path.startsWith("/course-intro")
      );
    }
    if (tasteType === "guide") {
      return path.startsWith("/bmessence-series");
    }
    return false;
  }, [location.pathname, location.search, inTasteMode]);

  const shouldShowFab = useMemo(() => {
    if (isPathGloballyHidden(location.pathname)) return false;

    // Logged-in: show on wired (non-hidden) routes only
    if (isLoggedIn) return true;

    // Guest: only on taste Device / Course / Guide study pages
    if (inTasteMode && isTasteStudyContentPath) return true;

    return false;
  }, [
    location.pathname,
    isLoggedIn,
    inTasteMode,
    isTasteStudyContentPath,
  ]);

  useEffect(() => {
    const handleAskAssistant = (event) => {
      const detail = event?.detail;
      const nextText =
        typeof detail === "string"
          ? detail
          : typeof detail?.text === "string"
            ? detail.text
            : "";
      if (!nextText) return;
      setIsOpen(true);
      setInputValue(nextText);
      setSendError("");
      window.setTimeout(() => {
        const el = composerRef.current;
        if (!el) return;
        el.focus();
        const length = el.value.length;
        el.setSelectionRange(length, length);
      }, 0);
    };

    window.addEventListener("bmessentia:ask", handleAskAssistant);
    return () => {
      window.removeEventListener("bmessentia:ask", handleAskAssistant);
    };
  }, []);

  useEffect(() => {
    if (!currentUserId || !subscriptionReady || !hasSubscriptionEntitlement) {
      setShowChatbotTour(false);
      return;
    }
    if (isPathGloballyHidden(location.pathname)) {
      setShowChatbotTour(false);
      return;
    }

    let cancelled = false;

    const checkTour = async () => {
      try {
        const userTutorialDocRef = doc(
          firestore,
          "userTutorials",
          currentUserId,
        );
        const snap = await getDoc(userTutorialDocRef);
        if (cancelled) return;

        if (!snap.exists()) {
          setShowChatbotTour(true);
          return;
        }

        const tutorialData = snap.data();
        if (tutorialData.GlobalChatbot) {
          setShowChatbotTour(false);
          return;
        }
        if (tutorialData.Dashboard === false) {
          setShowChatbotTour(false);
          return;
        }
        setShowChatbotTour(true);
      } catch (error) {
        console.error("Error checking GlobalChatbot tour status:", error);
        if (!cancelled) setShowChatbotTour(false);
      }
    };

    checkTour();
    return () => {
      cancelled = true;
    };
  }, [
    currentUserId,
    subscriptionReady,
    hasSubscriptionEntitlement,
    location.pathname,
  ]);

  useEffect(() => {
    if (showChatbotTour) {
      prevChatbotTourStepRef.current = -1;
      setChatbotTourStepIndex(0);
      setIsExpanded(false);
    }
  }, [showChatbotTour]);

  const globalChatbotTourLastStepIndex = GLOBAL_CHATBOT_TOUR_STEPS.length - 1;
  const isGlobalChatbotTourLockingPanelOpen =
    showChatbotTour &&
    isOpen &&
    chatbotTourStepIndex >= 1 &&
    chatbotTourStepIndex < globalChatbotTourLastStepIndex;

  const resizeComposer = useCallback(() => {
    const textarea = composerRef.current;
    if (!textarea || typeof window === "undefined") return;

    textarea.style.height = "auto";
    textarea.style.overflowY = "hidden";
    const fullScroll = textarea.scrollHeight;

    const styles = window.getComputedStyle(textarea);
    const lineHeight = parseFloat(styles.lineHeight) || 18;
    const paddingTop = parseFloat(styles.paddingTop) || 0;
    const paddingBottom = parseFloat(styles.paddingBottom) || 0;
    const maxHeight = Math.round(
      lineHeight * MAX_COMPOSER_LINES + paddingTop + paddingBottom,
    );

    const shouldScroll = fullScroll > maxHeight;
    const nextHeight = shouldScroll ? maxHeight : fullScroll;

    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = shouldScroll ? "auto" : "hidden";

    setComposerHeight(nextHeight);
    setComposerScrollable(shouldScroll);

    requestAnimationFrame(() => {
      if (composerPreviewRef.current && composerRef.current) {
        composerPreviewRef.current.scrollTop = composerRef.current.scrollTop;
      }
    });
  }, []);

  useEffect(() => {
    resizeComposer();
  }, [inputValue, resizeComposer]);

  useEffect(() => {
    resizeComposer();
  }, [resizeComposer]);

  useEffect(() => {
    if (!isGlobalChatbotTourLockingPanelOpen) return;
    if (!isOpen) {
      setIsOpen(true);
    }
  }, [isOpen, isGlobalChatbotTourLockingPanelOpen]);

  const markGlobalChatbotTourCompleted = useCallback(async () => {
    setIsOpen(false);
    if (!currentUserId) {
      setShowChatbotTour(false);
      return;
    }
    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", currentUserId);
      await setDoc(
        userTutorialDocRef,
        { GlobalChatbot: true },
        { merge: true },
      );
      setShowChatbotTour(false);
    } catch (error) {
      console.error("Error marking GlobalChatbot tour completed:", error);
    }
  }, [currentUserId]);

  const handleGlobalChatbotTourStepChange = useCallback((stepIndex) => {
    setChatbotTourStepIndex(stepIndex);
    const last = GLOBAL_CHATBOT_TOUR_STEPS.length - 1;
    const prev = prevChatbotTourStepRef.current;
    prevChatbotTourStepRef.current = stepIndex;

    if (stepIndex === last) {
      setIsOpen(false);
      return;
    }
    if (stepIndex >= 1) {
      setIsOpen(true);
      return;
    }
    if (stepIndex === 0 && prev !== 0) {
      setIsOpen(false);
    }
  }, []);

  if (!shouldShowFab) return null;

  const toggleChatbotPanel = () => {
    if (isGlobalChatbotTourLockingPanelOpen) return;
    // Taste guest: ensure a local thread exists so they can send prompts
    if (inTasteMode && !isLoggedIn && !activeThreadId) {
      const tasteThread = {
        id: "taste-local",
        title: "Taste chat",
        createdAt: Date.now(),
        messages: [],
      };
      setThreads([tasteThread]);
      setActiveThreadId("taste-local");
      setIsLoadingThreads(false);
    }
    setIsOpen((prev) => !prev);
  };

  const onButtonClick = (event) => {
    if (suppressFabClickRef.current) {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      return;
    }
    if (buttonDraggedRef.current) return;
    toggleChatbotPanel();
  };

  const handleSend = async () => {
    if (isSending) return;
    if (tasteAiLocked) return;
    if (!inputValue.trim() && !pendingImage) return;

    // Taste AI: 2 free generations (allow); 3rd+ Soft/Hard — do not send to AI
    let tasteThreadFallback = null;
    const tasteAiGuest =
      inTasteMode ||
      (() => {
        try {
          const q = new URLSearchParams(window.location.search).get("taste");
          return q === "device" || q === "course" || q === "guide";
        } catch {
          return false;
        }
      })() ||
      !!(typeof localStorage !== "undefined" &&
        localStorage.getItem("bme_taste_active"));
    const hasAppLogin = !!(
      localStorage.getItem("uid") || localStorage.getItem("userId")
    );
    const treatAsTasteGuest =
      tasteAiGuest &&
      !(
        hasAppLogin &&
        auth.currentUser &&
        !auth.currentUser.isAnonymous
      );

    if (treatAsTasteGuest) {
      const gate = recordTasteAiPrompt();
      if (gate === "soft" || gate === "hard") {
        setTasteAiLocked(true);
        setInputValue("");
        setPendingImage(null);
        setSendError("");
        return;
      }
      // gate === "allow" — ensure local thread, then fall through to real API
      if (!activeThreadId) {
        tasteThreadFallback = {
          id: "taste-local",
          title: "Taste chat",
          createdAt: Date.now(),
          messages: [],
        };
        setThreads([tasteThreadFallback]);
        setActiveThreadId("taste-local");
      }
    }

    const targetThreadId = activeThreadId || tasteThreadFallback?.id;
    if (!targetThreadId) return;

    const selectedImage = pendingImage;
    const text = inputValue.trim();
    const activeThread =
      threads.find((t) => t.id === targetThreadId) || tasteThreadFallback;
    if (!activeThread) return;
    const userId = currentUserId;

    const outgoing = makeMessage({
      from: "user",
      text,
      image: selectedImage,
    });
    const thinkingMessage = makeMessage({
      from: "bot",
      text: "Thinking...",
      isThinking: true,
    });

    const hadUser = activeThread.messages.some((m) => m.from === "user");
    const nextTitle = hadUser
      ? activeThread.title
      : deriveThreadTitle(text, selectedImage?.fileName);

    setInputValue("");
    setPendingImage(null);
    setSendError("");

    setThreads((prev) => {
      const list =
        prev.length > 0
          ? prev
          : tasteThreadFallback
            ? [tasteThreadFallback]
            : [];
      return list.map((thread) => {
        if (thread.id !== targetThreadId) return thread;
        return {
          ...thread,
          title: nextTitle,
          messages: [...thread.messages, outgoing, thinkingMessage],
        };
      });
    });

    if (userId) {
      persistMessageToFirestore({
        userId,
        threadId: targetThreadId,
        message: outgoing,
        threadTitle: nextTitle,
        threadCreatedAt: activeThread.createdAt,
      }).catch((error) => {
        console.error("Chatbot message save failed:", error);
      });
    }

    const apiMessages = buildApiMessages([...activeThread.messages, outgoing]);
    if (apiMessages.length === 0) {
      const errorMessage = {
        ...thinkingMessage,
        text: "I need a bit more detail to help. Please try again.",
        isThinking: false,
        hasError: true,
        time: Date.now(),
      };
      setThreads((prev) =>
        prev.map((thread) => {
          if (thread.id !== targetThreadId) return thread;
          return {
            ...thread,
            messages: thread.messages.map((msg) =>
              msg.id === thinkingMessage.id ? { ...msg, ...errorMessage } : msg,
            ),
          };
        }),
      );
      if (userId) {
        persistMessageToFirestore({
          userId,
          threadId: targetThreadId,
          message: errorMessage,
          threadCreatedAt: activeThread.createdAt,
        }).catch((error) => {
          console.error("Chatbot message save failed:", error);
        });
      }
      return;
    }

    setIsSending(true);
    try {
      // Bulk users are not in Firebase Auth (no auth token).
      // Pass their Firestore userId so the cloud function can verify them server-side.
      const isBulkUser =
        typeof window !== "undefined" &&
        localStorage.getItem("bulkUser") === "true";

      // Always attach a Firebase ID token — Gen2 callables return 401 when auth is MISSING.
      // Taste guests: anonymous auth. Logged-in / free-trial: refresh existing token.
      try {
        if (treatAsTasteGuest) {
          if (!auth.currentUser) {
            const cred = await signInAnonymously(auth);
            await cred.user.getIdToken(true);
          } else {
            await auth.currentUser.getIdToken(true);
          }
        } else if (isBulkUser && userId) {
          // Bulk users are not in Firebase Auth — server verifies bulkUserId.
        } else if (auth.currentUser) {
          await auth.currentUser.getIdToken(true);
        } else if (hasAppLogin) {
          // localStorage has uid but Auth session not ready — wait briefly, then fail clearly
          await new Promise((r) => setTimeout(r, 400));
          if (auth.currentUser) {
            await auth.currentUser.getIdToken(true);
          } else {
            throw Object.assign(
              new Error("Your session expired. Please sign in again."),
              { code: "functions/unauthenticated" },
            );
          }
        } else {
          throw Object.assign(
            new Error("Please sign in to use Essentia Assistant."),
            { code: "functions/unauthenticated" },
          );
        }
      } catch (anonErr) {
        if (anonErr?.code === "functions/unauthenticated") throw anonErr;
        console.warn("Essentia AI auth failed:", anonErr);
        const anonCode =
          typeof anonErr?.code === "string" ? anonErr.code : "";
        throw Object.assign(
          new Error(
            anonCode.includes("operation-not-allowed")
              ? "AI needs Anonymous sign-in enabled in Firebase Authentication."
              : treatAsTasteGuest
                ? "Unable to start taste AI preview. Please refresh and try again."
                : "Unable to authenticate for Essentia Assistant. Please sign in and try again.",
          ),
          { code: anonCode || "taste-auth-failed" },
        );
      }

      const visitorId = getOrCreateVisitorId();
      const result = await callEssentiaChat({
        messages: apiMessages,
        threadId: targetThreadId,
        ...(isBulkUser && userId ? { bulkUserId: userId } : {}),
        // Server allows these without account login (max 2); Soft blocks 3rd on client
        ...(treatAsTasteGuest ? { tasteGuest: true, visitorId } : {}),
      });
      const replyText = (result?.data?.text || "").trim();
      const finalText = replyText || "I am here. What should we tackle next?";
      const responseMessage = {
        ...thinkingMessage,
        text: finalText,
        isThinking: false,
        hasError: false,
        time: Date.now(),
      };

      setThreads((prev) =>
        prev.map((thread) => {
          if (thread.id !== targetThreadId) return thread;
          return {
            ...thread,
            messages: thread.messages.map((msg) =>
              msg.id === thinkingMessage.id
                ? { ...msg, ...responseMessage }
                : msg,
            ),
          };
        }),
      );
      if (userId) {
        persistMessageToFirestore({
          userId,
          threadId: targetThreadId,
          message: responseMessage,
          threadCreatedAt: activeThread.createdAt,
        }).catch((error) => {
          console.error("Chatbot message save failed:", error);
        });
      }
    } catch (error) {
      console.error("Essentia chat error:", error);
      const rawMessage =
        typeof error?.message === "string" ? error.message : "";
      const rawCode = typeof error?.code === "string" ? error.code : "";
      const normalizedMessage = rawMessage.toLowerCase();
      let friendlyMessage =
        "Unable to reach Essentia Assistant. Please try again.";

      if (
        normalizedMessage.includes("credit") ||
        normalizedMessage.includes("billing") ||
        normalizedMessage.includes("quota") ||
        normalizedMessage.includes("429")
      ) {
        friendlyMessage =
          rawMessage ||
          "OpenAI credits are exhausted. Add credits in your OpenAI billing dashboard, then try again.";
      } else if (rawCode.includes("unauthenticated")) {
        if (inTasteMode && !isLoggedIn) {
          // Never show account/sign-in errors inside taste chat; Soft wall handles signup
          friendlyMessage = "";
        } else {
          friendlyMessage = "Your session expired. Please sign in again.";
        }
      } else if (
        rawCode.includes("not-found") ||
        normalizedMessage.includes("does not exist") ||
        normalizedMessage.includes("404")
      ) {
        friendlyMessage =
          "Essentia Assistant is not available yet. Please deploy the cloud function.";
      } else if (rawCode.includes("failed-precondition")) {
        friendlyMessage = rawMessage || "AI API key not configured.";
      } else if (rawCode.includes("resource-exhausted")) {
        // Taste Soft limit vs OpenAI billing outage
        const isOpenAiBilling =
          normalizedMessage.includes("openai") ||
          normalizedMessage.includes("credit") ||
          normalizedMessage.includes("billing") ||
          normalizedMessage.includes("quota");
        if (inTasteMode && !isLoggedIn && !isOpenAiBilling) {
          setTasteAiLocked(true);
          friendlyMessage = "";
        } else {
          friendlyMessage =
            rawMessage ||
            "OpenAI credits are exhausted. Add credits in your OpenAI billing dashboard, then try again.";
        }
      } else if (rawCode.includes("permission-denied")) {
        friendlyMessage =
          "Essentia Assistant blocked the request. Please refresh and try again.";
      } else if (
        !rawCode &&
        (normalizedMessage.includes("network") ||
          normalizedMessage.includes("fetch") ||
          normalizedMessage.includes("cors"))
      ) {
        friendlyMessage =
          "Network error reaching Essentia Assistant. Please check your connection.";
      } else if (rawCode.includes("internal")) {
        friendlyMessage =
          "Essentia Assistant could not reach the AI provider. Please try again.";
      }

      // Taste: suppress unauthenticated chatter — remove thinking bubble only
      if (!friendlyMessage && inTasteMode && !isLoggedIn) {
        setThreads((prev) =>
          prev.map((thread) => {
            if (thread.id !== targetThreadId) return thread;
            return {
              ...thread,
              messages: thread.messages.filter(
                (msg) => msg.id !== thinkingMessage.id,
              ),
            };
          }),
        );
        setSendError("");
        return;
      }

      const errorMessage = {
        ...thinkingMessage,
        text: friendlyMessage,
        isThinking: false,
        hasError: true,
        time: Date.now(),
      };

      setSendError(friendlyMessage);
      setThreads((prev) =>
        prev.map((thread) => {
          if (thread.id !== targetThreadId) return thread;
          return {
            ...thread,
            messages: thread.messages.map((msg) =>
              msg.id === thinkingMessage.id ? { ...msg, ...errorMessage } : msg,
            ),
          };
        }),
      );
      if (userId) {
        persistMessageToFirestore({
          userId,
          threadId: targetThreadId,
          message: errorMessage,
          threadCreatedAt: activeThread.createdAt,
        }).catch((persistError) => {
          console.error("Chatbot message save failed:", persistError);
        });
      }
    } finally {
      setIsSending(false);
    }
  };

  const createThread = async () => {
    if (isLoadingThreads) return;
    if (threads.length >= MAX_THREADS) {
      setThreadLimitHint("Delete any previous thread to create more.");
      window.setTimeout(() => setThreadLimitHint(""), 6000);
      return;
    }
    if (!currentUserId) return;
    setThreadLimitHint("");
    setSendError("");
    try {
      const newThread = await createThreadInFirestore(currentUserId);
      setThreads((prev) => [...prev, newThread]);
      setActiveThreadId(newThread.id);
    } catch (error) {
      console.error("Chatbot thread create failed:", error);
      setThreadLimitHint("Unable to create a new thread right now.");
      window.setTimeout(() => setThreadLimitHint(""), 6000);
    }
  };

  const deleteThread = async (id) => {
    if (!id) return;
    const remaining = threads.filter((thread) => thread.id !== id);

    if (currentUserId) {
      setDoc(
        getThreadRef(currentUserId, id),
        { isDeleted: true, deletedAt: Date.now(), updatedAt: Date.now() },
        { merge: true },
      ).catch((error) => {
        console.error("Chatbot thread delete failed:", error);
      });
    }

    if (remaining.length === 0) {
      if (currentUserId) {
        try {
          const freshThread = await createThreadInFirestore(currentUserId);
          setThreads([freshThread]);
          setActiveThreadId(freshThread.id);
          return;
        } catch (error) {
          console.error("Chatbot thread create failed:", error);
        }
      }
      const fallback = makeThread();
      setThreads([fallback]);
      setActiveThreadId(fallback.id);
      return;
    }

    setThreads(remaining);
    if (id === activeThreadId) {
      setActiveThreadId(remaining[0].id);
    }
  };

  const clearCurrentThread = async () => {
    if (!activeThreadId) return;
    const nextTitle = "…";
    setSendError("");
    setThreads((prev) =>
      prev.map((thread) =>
        thread.id === activeThreadId
          ? { ...thread, title: nextTitle, messages: welcomeMessages() }
          : thread,
      ),
    );
    if (currentUserId) {
      clearThreadMessagesInFirestore(
        currentUserId,
        activeThreadId,
        nextTitle,
      ).catch((error) => {
        console.error("Chatbot thread clear failed:", error);
      });
    }
  };

  const onUploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setSendError("Image is too large. Please use a smaller file.");
      event.target.value = "";
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const base64 = String(dataUrl).split(",")[1] || "";
      if (!base64) {
        throw new Error("Failed to read image.");
      }
      setPendingImage({
        fileName: file.name,
        url: dataUrl,
        base64,
        mediaType: file.type,
      });
      setSendError("");
    } catch (error) {
      console.error("Image read error:", error);
      setSendError("Unable to read that image. Please try another file.");
    } finally {
      event.target.value = "";
    }
  };

  const removePendingImage = () => {
    setPendingImage(null);
  };

  const startResize = (event) => {
    if (isExpanded) return;
    resizeMeta.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      startW: panelWidth,
      startH: panelHeight,
    };
    document.body.classList.add("chatbot-resizing");
  };

  return (
    <>
      {showChatbotTour && (
        <div className="global-chatbot-tour-backdrop" aria-hidden="true" />
      )}
      <div className="global-chatbot-fab-bounds">
        <Draggable
          bounds="parent"
          onStart={(_e, data) => {
            buttonDraggedRef.current = false;
            suppressFabClickRef.current = false;
            fabDragOriginRef.current = { x: data.x, y: data.y };
            setIsFabDragging(true);
          }}
          onDrag={(_e, data) => {
            const ox = fabDragOriginRef.current.x;
            const oy = fabDragOriginRef.current.y;
            const dx = data.x - ox;
            const dy = data.y - oy;
            if (
              dx * dx + dy * dy >
              FAB_DRAG_MOVE_THRESHOLD_PX * FAB_DRAG_MOVE_THRESHOLD_PX
            ) {
              buttonDraggedRef.current = true;
            }
          }}
          onStop={() => {
            const wasDragged = buttonDraggedRef.current;
            setIsFabDragging(false);
            // Mobile (and some desktop paths): Draggable often never delivers a click
            // after pointer-up. Treat a non-drag release as a tap and open here.
            if (!wasDragged) {
              suppressFabClickRef.current = true;
              toggleChatbotPanel();
              window.setTimeout(() => {
                suppressFabClickRef.current = false;
              }, 400);
            }
            window.setTimeout(() => {
              buttonDraggedRef.current = false;
            }, 80);
          }}
        >
          <div className="global_chat_columns_wise">
            <button
              type="button"
              className={`global-chatbot-fab ${isFabDragging ? "is-dragging" : ""}`}
              aria-label="Open chatbot"
              onClick={onButtonClick}
              onDragStart={(event) => event.preventDefault()}
            >
              <img src={chatbot_img} alt="" draggable={false} />
            </button>
            <div className="global_chatbot_fab__label_ea">EA<span>.</span></div>
          </div>
        </Draggable>
      </div>

      {isOpen && (
        <div
          className={`global-chatbot-panel-bounds${isMobileViewport ? " is-mobile" : ""}`}
        >
          <Draggable
            bounds="parent"
            disabled={isMobileViewport}
            handle=".global-chatbot-panel__header"
            cancel="input,textarea,button,label,.global-chatbot-resizer,.chatbot-threads-section,.chatbot-threads-bar,.chatbot-thread-chip,.chatbot-thread-chip-wrap,.chatbot-thread-chip__delete"
          >
            <section
              className={`global-chatbot-panel${isExpanded ? " expanded" : ""}${isMobileViewport ? " is-mobile" : ""}`}
              style={
                !isExpanded && !isMobileViewport
                  ? { width: `${panelWidth}px`, height: `${panelHeight}px` }
                  : undefined
              }
            >
              <header className="global-chatbot-panel__header">
                <div className="global-chatbot-panel__title-wrap">
                  <div className="global-chatbot-panel__brand">
                    <img
                      src={logo}
                      alt="BMEssentia Logo"
                      className="global-chatbot-panel__logo"
                      width={801}
                      height={876}
                      decoding="async"
                    />

                    <div className="global-chatbot-panel__brand-title">
                      <span className="brand-bme">BME</span>
                      <span className="brand-rest">ssentia</span>
                    </div>
                    <div className="global-chatbot-panel__brand-sub">
                      Assistant<span>.</span>
                    </div>
                  </div>
                </div>
                <div className="global-chatbot-panel__actions">
                  {!isMobileViewport && (
                    <button
                      type="button"
                      disabled={showChatbotTour}
                      title={
                        showChatbotTour
                          ? "Finish or skip the tour to use Expand"
                          : undefined
                      }
                      onClick={() => {
                        if (showChatbotTour) return;
                        setIsExpanded((prev) => !prev);
                      }}
                    >
                      {isExpanded ? "Compact" : "Expand"}
                    </button>
                  )}
                  <button type="button" onClick={clearCurrentThread}>
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={isGlobalChatbotTourLockingPanelOpen}
                    title={
                      isGlobalChatbotTourLockingPanelOpen
                        ? "Finish or skip the tour to close the assistant"
                        : undefined
                    }
                    onClick={() => {
                      if (isGlobalChatbotTourLockingPanelOpen) return;
                      setIsOpen(false);
                    }}
                  >
                    Close
                  </button>
                </div>
              </header>

              <div className="chatbot-threads-section">
                <div className="chatbot-threads-bar">
                  <div className="chatbot-threads-scroll">
                    {threads.map((thread, index) => (
                      <div key={thread.id} className="chatbot-thread-chip-wrap">
                        <button
                          type="button"
                          className={`chatbot-thread-chip ${thread.id === activeThreadId ? "is-active" : ""}`}
                          onClick={() => {
                            setActiveThreadId(thread.id);
                            setThreadLimitHint("");
                            setSendError("");
                          }}
                          title={`Thread ${index + 1}`}
                        >
                          <span className="chatbot-thread-chip__label">
                            {index + 1}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="chatbot-thread-chip__delete"
                          aria-label="Delete thread"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteThread(thread.id);
                          }}
                        >
                          x
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="chatbot-thread-new"
                    onClick={createThread}
                    disabled={isLoadingThreads || threads.length >= MAX_THREADS}
                    title={
                      threads.length >= MAX_THREADS
                        ? "Delete a thread to add another"
                        : "New thread"
                    }
                  >
                    <span>+</span> New
                  </button>
                </div>
                {threadLimitHint && (
                  <div className="chatbot-thread-limit-hint">
                    {threadLimitHint}
                  </div>
                )}
              </div>

              <div className="global-chatbot-panel__messages">
                {activeMessages.map((message) => (
                  <article
                    key={message.id}
                    className={`chat-msg ${message.from === "user" ? "is-user" : "is-bot"}${message.isThinking ? " is-thinking" : ""}${message.hasError ? " is-error" : ""}`}
                  >
                    {message.text && (
                      <div className="chat-msg__text">
                        <OptimizedEquationRenderer
                          className={`chat-msg__eq ${
                            message.from === "bot" && !message.isThinking
                              ? "chat-md"
                              : ""
                          }`}
                          html={
                            message.from === "bot" && !message.isThinking
                              ? buildRichChatHtmlFromText(message.text)
                              : buildChatHtmlFromText(
                                  normalizeChatDisplayText(message.text),
                                )
                          }
                          deviceTopic="physics"
                          topicTitle="physics"
                        />
                      </div>
                    )}
                    {message.image?.url && (
                      <img
                        src={message.image.url}
                        alt={message.image.fileName || "Uploaded"}
                      />
                    )}
                    <span className="chat-msg__time">
                      {formatTime(message.time)}
                    </span>
                  </article>
                ))}
                <div ref={messagesEndRef} />
              </div>

              <footer className="global-chatbot-panel__composer">
                {pendingImage?.url && (
                  <div className="chatbot-image-preview">
                    <img
                      src={pendingImage.url}
                      alt={pendingImage.fileName || "Selected"}
                    />
                    <button type="button" onClick={removePendingImage}>
                      Remove
                    </button>
                  </div>
                )}
                <div
                  className="global-chatbot-composer-input"
                  style={
                    composerHeight
                      ? { height: `${composerHeight}px` }
                      : undefined
                  }
                >
                  <div
                    className={`global-chatbot-composer-preview ${composerScrollable ? "is-scrollable" : ""}`}
                    ref={composerPreviewRef}
                    aria-hidden="true"
                    style={
                      composerHeight
                        ? {
                            height: `${composerHeight}px`,
                            overflowY: composerScrollable ? "auto" : "hidden",
                          }
                        : undefined
                    }
                  >
                    {inputValue ? (
                      <OptimizedEquationRenderer
                        className="chat-msg__eq"
                        html={composerPreviewHtml}
                        deviceTopic="physics"
                        topicTitle="physics"
                      />
                    ) : (
                      <span className="global-chatbot-composer-placeholder">
                        {isSending
                          ? "Essentia Assistant is thinking..."
                          : "Essentia Assistant, help me with..."}
                      </span>
                    )}
                  </div>
                  <textarea
                    className="global-chatbot-composer-textarea"
                    ref={composerRef}
                    rows={2}
                    placeholder=""
                    value={inputValue}
                    onChange={(event) => {
                      setInputValue(event.target.value);
                      if (sendError) setSendError("");
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        handleSend();
                      }
                    }}
                    onScroll={() => {
                      if (composerPreviewRef.current && composerRef.current) {
                        composerPreviewRef.current.scrollTop =
                          composerRef.current.scrollTop;
                        composerPreviewRef.current.scrollLeft =
                          composerRef.current.scrollLeft;
                      }
                    }}
                    disabled={isSending || tasteAiLocked}
                  />
                </div>
                <div className="global-chatbot-panel__composer-actions">
                  <label className="chatbot-upload-button">
                    Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={onUploadImage}
                      disabled={isSending || tasteAiLocked}
                    />
                  </label>
                  <button
                    type="button"
                    className="chatbot-send-button"
                    onClick={handleSend}
                    disabled={isSending || tasteAiLocked}
                  >
                    {isSending ? "Sending..." : "Send"}
                  </button>
                </div>
                {sendError && (
                  <div className="chatbot-send-error">{sendError}</div>
                )}
              </footer>
              {!isExpanded && !isMobileViewport && !showChatbotTour && (
                <button
                  type="button"
                  className="global-chatbot-resizer"
                  onMouseDown={startResize}
                  aria-label="Resize chat panel"
                />
              )}
            </section>
          </Draggable>
        </div>
      )}

      {showChatbotTour && (
        <ProductTour
          steps={GLOBAL_CHATBOT_TOUR_STEPS}
          onComplete={markGlobalChatbotTourCompleted}
          onStepChange={handleGlobalChatbotTourStepChange}
          overlayZIndex={25000}
          useCustomScrollArea
        />
      )}
    </>
  );
}
