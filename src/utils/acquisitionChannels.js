import { doc, getDoc } from "firebase/firestore";

export const ACQUISITION_SETTINGS_PATH = ["platformSettings", "acquisitionChannels"];

export const ACQUISITION_CHANNEL_LABELS = [
  "YouTube",
  "LinkedIn",
  "Instagram",
  "Direct",
  "Referral",
];

export const DEFAULT_ACQUISITION_CONFIG = {
  baseUrl: "https://bmessentia.com",
  channels: {
    youtube: {
      id: "youtube",
      label: "YouTube",
      currentParam: "youtube",
      legacyParams: [],
    },
    linkedin: {
      id: "linkedin",
      label: "LinkedIn",
      currentParam: "linkedin",
      legacyParams: [],
    },
    instagram: {
      id: "instagram",
      label: "Instagram",
      currentParam: "instagram",
      legacyParams: [],
    },
    direct: {
      id: "direct",
      label: "Direct",
      currentParam: "direct",
      legacyParams: [],
    },
    referral: {
      id: "referral",
      label: "Referral",
      currentParam: "referral",
      legacyParams: [],
    },
  },
};

export const ACQUISITION_STORAGE_KEY = "bm_acquisition_channel";
export const ACQUISITION_PARAM_STORAGE_KEY = "bm_acquisition_param";

export function sanitizeAcquisitionParam(value) {
  return value
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 40);
}

export function parseUrlAcquisitionParam(search = window.location.search) {
  if (!search || search === "?") return null;
  const query = search.startsWith("?") ? search.slice(1) : search;
  const firstPart = query.split("&")[0];
  if (!firstPart) return null;
  if (!firstPart.includes("=")) {
    const slug = sanitizeAcquisitionParam(firstPart);
    return slug || null;
  }

  const params = new URLSearchParams(search);
  const utmSource = params.get("utm_source");
  if (utmSource) {
    const slug = sanitizeAcquisitionParam(utmSource);
    if (slug) return slug;
  }
  const utmCampaign = params.get("utm_campaign");
  if (utmCampaign) {
    const slug = sanitizeAcquisitionParam(utmCampaign);
    if (slug) return slug;
  }
  if (params.has("fbclid")) return "facebook";
  if (params.has("gclid")) return "google";

  for (const [key] of params.entries()) {
    const slug = sanitizeAcquisitionParam(key);
    if (slug) return slug;
  }
  return null;
}

export function buildParamToChannelMap(config) {
  const map = new Map();
  Object.values(config?.channels || {}).forEach((channel) => {
    const params = new Set(
      [channel.currentParam, ...(channel.legacyParams || [])]
        .map(sanitizeAcquisitionParam)
        .filter(Boolean)
    );
    params.forEach((param) => map.set(param, channel.label));
  });
  return map;
}

export function buildAcquisitionLink(baseUrl, param) {
  const base = (baseUrl || "https://bmessentia.com").replace(/\/$/, "");
  const slug = sanitizeAcquisitionParam(param);
  return `${base}/?${slug}`;
}

export function normalizeAcquisitionLabel(value) {
  if (!value) return null;
  const raw = value.toString().trim().toLowerCase();
  const exact = ACQUISITION_CHANNEL_LABELS.find(
    (label) => label.toLowerCase() === raw
  );
  if (exact) return exact;
  if (raw.includes("youtube") || raw === "yt") return "YouTube";
  if (raw.includes("linkedin")) return "LinkedIn";
  if (raw.includes("instagram") || raw === "ig") return "Instagram";
  if (raw.includes("referral") || raw.includes("refer")) return "Referral";
  if (raw.includes("facebook") || raw === "fb" || raw.includes("meta")) return "Direct";
  if (raw.includes("google")) return "Direct";
  if (raw.includes("direct")) return "Direct";
  return null;
}

let cachedConfig = null;
let configFetchedAt = 0;
const CONFIG_TTL_MS = 5 * 60 * 1000;

export async function fetchAcquisitionConfig(firestore) {
  if (cachedConfig && Date.now() - configFetchedAt < CONFIG_TTL_MS) {
    return cachedConfig;
  }
  try {
    const snap = await getDoc(doc(firestore, ...ACQUISITION_SETTINGS_PATH));
    if (snap.exists()) {
      cachedConfig = {
        ...DEFAULT_ACQUISITION_CONFIG,
        ...snap.data(),
        channels: {
          ...DEFAULT_ACQUISITION_CONFIG.channels,
          ...(snap.data().channels || {}),
        },
      };
    } else {
      cachedConfig = DEFAULT_ACQUISITION_CONFIG;
    }
  } catch {
    cachedConfig = DEFAULT_ACQUISITION_CONFIG;
  }
  configFetchedAt = Date.now();
  return cachedConfig;
}

export function resolveAcquisitionFromParam(param, config) {
  if (!param) return null;
  const map = buildParamToChannelMap(config);
  const mapped = map.get(sanitizeAcquisitionParam(param));
  if (mapped) return mapped;
  return normalizeAcquisitionLabel(param) || null;
}

export function getStoredAcquisition() {
  return {
    channel: localStorage.getItem(ACQUISITION_STORAGE_KEY),
    param: localStorage.getItem(ACQUISITION_PARAM_STORAGE_KEY),
  };
}

export function storeAcquisition(channel, param) {
  if (!channel) return;
  localStorage.setItem(ACQUISITION_STORAGE_KEY, channel);
  if (param) localStorage.setItem(ACQUISITION_PARAM_STORAGE_KEY, param);
}

export async function captureAcquisitionFromUrl(firestore) {
  const param = parseUrlAcquisitionParam();
  if (!param) return null;

  const config = await fetchAcquisitionConfig(firestore);
  const channel = resolveAcquisitionFromParam(param, config);
  if (!channel) return null;

  storeAcquisition(channel, param);
  return { channel, param };
}

export function getActiveParamsForChannel(channel) {
  if (!channel) return [];
  return [
    ...new Set(
      [channel.currentParam, ...(channel.legacyParams || [])]
        .map(sanitizeAcquisitionParam)
        .filter(Boolean)
    ),
  ];
}
