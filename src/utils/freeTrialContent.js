/**
 * Free-trial starter content allowlists (shared by stack + series catalogs).
 * Keep titles in sync with the free-trial stack builder.
 *
 * Matching is intentionally loose: Firestore module titles are often the full
 * official guide name, while the stack may store a shorter / older label.
 */

const norm = (value) =>
  (value || "")
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[–—−]/g, "-")
    .replace(/\s+/g, " ");

const SERIES_PREFIX =
  /^(device intelligence|career architecture|business mastery|bmessentials cognitive|cognitive) series,?\s*(guide\s*)?\d+\s*-\s*/;

const NUMBER_PREFIX = /^\d+\s*-\s*/;

const coreTitle = (value) =>
  norm(value).replace(SERIES_PREFIX, "").replace(NUMBER_PREFIX, "");

/** Same course / module after an admin-panel rename. First entry is the historical key. */
const COURSE_ALIAS_GROUPS = [
  [
    "intro to bme",
    "introduction to bme",
    "into to bme",
    "intro to biomedical engineering",
    "the biomedical engineering blueprint",
  ],
  [
    "the exact 90-minute study structure that works for biomedical engineering",
    "the exact 90-minute study structure that works for biomedical engineering: minute-by-minute with mechanism",
    "the exact 90-minute study structure built for biomedical engineering",
  ],
  [
    "a 7-day plan to reach functional and mechanical understanding of any medical device",
    "a seven-day plan to reach functional understanding of any medical device",
    "a seven-day plan to reach functional understanding of any medical device: the complete weekly protocol",
    "a 7-day plan to reach functional understanding of any medical device: the complete weekly protocol",
    "a 7-day protocol to reach functional understanding of any medical device",
  ],
  [
    "the biomedical career path diagnostic: r&d engineer, clinical engineer, or medtech business engineer",
    "the biomedical career path diagnostic: how to identify exactly where you are and what the next move is",
    "the biomedical career path diagnostic",
    "the biomedical career path diagnostic - r&d, clinical or medtech sales- find where you actually belong",
    "the biomedical career path diagnostic — r&d, clinical or medtech sales— find where you actually belong",
  ],
  [
    "the bme salary stack: how compensation compounds from $65k to $200k+",
    "the bme salary stack: how compensation actually compounds from $65k to $200k+ and the exact decisions that drive each jump",
    "the bme salary stack",
  ],
  [
    "the vagus nerve stimulator (vns): how neuromodulation engineering suppresses seizures by talking to the brain",
    "the vagus nerve stimulator (vns)",
  ],
  [
    "the bme interview protocol: how to prove engineering competence in 30 minutes",
    "the interview protocol: how to prove bme competence in 30 minutes using the three-layer answer framework",
    "the bme interview protocol",
    "the interview protocol",
  ],
  [
    "from student to hired: the exact 6-month path to landing your first bme role",
    "from student to hired",
  ],
  [
    "the weekly routine that separates elite engineers from average ones",
    "the weekly routine that separates elite engineers from average ones: the complete 7-day operational framework",
  ],
];

function aliasCanonical(value) {
  const n = norm(value);
  const c = coreTitle(value);
  if (!n && !c) return "";
  for (const group of COURSE_ALIAS_GROUPS) {
    if (group.includes(n) || group.includes(c)) return group[0];
    // Live titles often append a subtitle after ":" — still the same module.
    for (const g of group) {
      if (!g) continue;
      if ((c && (c === g || c.startsWith(`${g}:`) || c.startsWith(`${g} -`))) ||
          (n && (n === g || n.startsWith(`${g}:`) || n.startsWith(`${g} -`)))) {
        return group[0];
      }
    }
  }
  return c || n;
}

function seriesNamesClose(a, b) {
  const strip = (s) =>
    String(s || "")
      .replace(/\bseries\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
  const sa = strip(a);
  const sb = strip(b);
  if (!sa || !sb) return false;
  if (sa === sb) return true;
  if (sa.includes(sb) || sb.includes(sa)) return true;
  if (sa.includes("cognitive") && sb.includes("cognitive")) return true;
  return false;
}

export function titlesLooselyMatch(a, b) {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (aliasCanonical(a) === aliasCanonical(b)) return true;

  // Series guides: same series + same guide number only (G.1 ≠ G.10 / G.17).
  // Must run before substring includes — "guide 1" is a prefix of "guide 10".
  const pa = extractSeriesGuide(a);
  const pb = extractSeriesGuide(b);
  if (pa.number != null && pb.number != null) {
    if (pa.number !== pb.number) return false;
    if (pa.series && pb.series && seriesNamesClose(pa.series, pb.series)) {
      return true;
    }
    // Both look like numbered guides but series does not line up.
    if (pa.series && pb.series) return false;
  }

  const ca = coreTitle(a);
  const cb = coreTitle(b);
  if (!ca || !cb) return false;
  if (ca === cb) return true;

  const shorter = ca.length <= cb.length ? ca : cb;
  const longer = ca.length <= cb.length ? cb : ca;
  // Avoid "Career Architecture G.1" matching "...G.10..." via includes.
  if (
    shorter.length >= 24 &&
    longer.includes(shorter) &&
    !(pa.number != null && pb.number != null && pa.number !== pb.number)
  ) {
    return true;
  }

  const clause = (s) => s.split(":")[0].trim();
  const cla = clause(ca);
  const clb = clause(cb);
  // Exact clause match (e.g. "The BME Salary Stack") — do NOT use includes here:
  // "Medical Imaging" must not unlock "Medical Imaging Physics".
  if (cla.length >= 12 && clb.length >= 12 && cla === clb) {
    return true;
  }
  if (
    cla.length >= 24 &&
    clb.length >= 24 &&
    (cla.includes(clb) || clb.includes(cla))
  ) {
    return true;
  }

  // Spelling variants used across catalog order keys vs year maps
  const brit = (s) =>
    s
      .replace(/\bmodelling\b/g, "modeling")
      .replace(/\bbiostatistics\b/g, "biostatistics");
  if (brit(ca) === brit(cb)) return true;

  return false;
}

export const FREE_TRIAL_ACCESSIBLE_COURSES = [
  "The Biomedical Engineering Blueprint",
  "Medical Imaging Physics",
];

/** Live Firestore course ids for the 2 free-trial courses (rename-safe). */
export const FREE_TRIAL_COURSE_IDS = [
  "RS2EiGEY3q0QlPYel0vS", // Intro to BME / Biomedical Engineering Blueprint
  "xuEIZC0dQXL48gRIzXr9", // Medical Imaging Physics
];

export function isFreeTrialCourseId(courseId) {
  return (
    courseId != null &&
    FREE_TRIAL_COURSE_IDS.includes(String(courseId))
  );
}

export const FREE_TRIAL_ACCESSIBLE_DEVICES = [
  "SURGICAL ROBOTS",
  "MAGNETIC RESONANCE IMAGING",
  "COMPUTED TOMOGRAPHY",
  "Cardiac Pacemaker",
  "Hemodialysis Machine and peritoneal dialysis machine",
];

/** 3 BMEssentials that ship open on the free-trial starter stack. */
export const FREE_TRIAL_ACCESSIBLE_BMESSENTIALS = [
  "The Exact 90-Minute Study Structure Built for Biomedical Engineering",
  "A 7-Day Protocol to Reach Functional Understanding of Any Medical Device",
  "The Biomedical Career Path Diagnostic — R&D, Clinical or MedTech Sales— Find Where You Actually Belong",
];

/**
 * Long descriptive labels shown on /stack/freetrial (paragraph-style),
 * keyed to the same 7 guides. Not replaced by admin short titles.
 */
export const FREE_TRIAL_BMESSENCE_DISPLAY_PARAS = [
  "Device Intelligence Series, Guide 25 — The Vagus Nerve Stimulator (VNS): How Neuromodulation Engineering Suppresses Seizures by Talking to the Brain",
  "Career Architecture Series, Guide 1 — The BME Salary Stack: How Compensation Compounds From $65K to $200K+",
  "Career Architecture Series, Guide 7 — The BME Interview Protocol: How to Prove Engineering Competence in 30 Minutes",
  "Career Architecture Series, Guide 8 — From Student to Hired: The Exact 6-Month Path to Landing Your First BME Role",
  "Business Mastery Series, Guide 1 — The Art of Selling Medical Devices: How to Explain a $500K Device to a Surgeon Who Has 4 Minutes",
  "Business Mastery Series, Guide 2 — Financial Literacy for BMEs: The 8 Financial Concepts Every Engineer Must Know Before Age 30",
  "Cognitive Series, Guide 17 — The Weekly Routine That Separates Elite Engineers From Average Ones",
];

/** 7 BMEssence guides that ship open on the free-trial starter stack. */
export const FREE_TRIAL_ACCESSIBLE_BMESSENCE = [
  "Device Intelligence Series G.25",
  "Career Architecture G.1",
  "Career Architecture G.7",
  "Career Architecture G.8",
  "Business Mastery G.1",
  "Business Mastery G.2",
  "Cognitive Intelligence G.17",
  // Legacy long labels (older stacks / docs / matching)
  ...FREE_TRIAL_BMESSENCE_DISPLAY_PARAS,
];

export const FREE_TRIAL_BMESSENTIALS_COUNT = 3;
export const FREE_TRIAL_BMESSENCE_COUNT = 7;

/**
 * Stable unlock keys for free-trial starter modules.
 * Live Firestore titles drift (series prefixes, Plan vs Protocol, subtitles);
 * these needles / series+guide pairs stay reliable.
 */
const FREE_TRIAL_BMESSENTIAL_FINGERPRINTS = [
  [
    "90-minute study structure",
    "90 minute study structure",
    "exact 90-minute study structure",
  ],
  [
    "7-day protocol to reach functional",
    "7-day plan to reach functional",
    "seven-day plan to reach functional",
    "seven-day protocol to reach functional",
    "7 day protocol to reach functional",
    "7 day plan to reach functional",
    "protocol to reach functional understanding",
    "plan to reach functional understanding",
    "functional understanding of any medical device",
  ],
  [
    "career path diagnostic",
    "biomedical career path diagnostic",
    "find where you actually belong",
  ],
];

/** Live Firestore doc ids for free-trial BMEssentials (rename-safe; admin can update). */
export const FREE_TRIAL_BMESSENTIAL_MODULE_IDS = [
  "h603V0ag9ULH2U0Z7ygE", // Exact 90-Minute Study Structure
  "LthgYLYp0kdJRkGcxhhj", // 7-Day Protocol to Reach Functional Understanding
  "6wzQ4oDWiNA5U2Oq1YaX", // Biomedical Career Path Diagnostic
];

/** Live Firestore doc ids for free-trial BMEssence (admin can update). */
export const FREE_TRIAL_BMESSENCE_MODULE_IDS = [
  "5vjEIu9pZPx2qLhdbseP", // Device Intelligence Series G.25
  "5yJG8Du0ZHPVNoZK2dLw", // Career Architecture G.1
  "3YsGnexkQq0eILuzAOmW", // Career Architecture G.7
  "xiy8Ksc76axhylBOzYlU", // Career Architecture G.8
  "An9myEa8rDpK5cu5hGHd", // Business Mastery G.1
  "6AJQqpMFxkwpwQJwYcgm", // Business Mastery G.2
  "frTjkZoryNk6KdLVvUhh", // Cognitive Intelligence G.17
];

const FREE_TRIAL_BMESSENCE_FINGERPRINTS = [
  {
    series: "device intelligence",
    guide: 25,
    needles: ["vagus nerve stimulator", "vagus nerve stimulator (vns)"],
  },
  {
    series: "career architecture",
    guide: 1,
    needles: ["bme salary stack", "salary stack"],
  },
  {
    series: "career architecture",
    guide: 7,
    needles: ["bme interview protocol", "prove engineering competence in 30"],
  },
  {
    series: "career architecture",
    guide: 8,
    needles: ["from student to hired"],
  },
  {
    series: "business mastery",
    guide: 1,
    needles: [
      "art of selling medical devices",
      "explain a $500k device",
    ],
  },
  {
    series: "business mastery",
    guide: 2,
    needles: [
      "financial literacy for bmes",
      "financial literacy for bme",
      "8 financial concepts every engineer",
    ],
  },
  {
    series: "cognitive",
    guide: 17,
    needles: [
      "weekly routine that separates elite",
      "weekly routine that separates elite engineers",
    ],
  },
];

function moduleTitleBlob(modOrTitle) {
  if (modOrTitle == null) return "";
  if (typeof modOrTitle === "string") return norm(modOrTitle);
  return norm(
    [modOrTitle.title, modOrTitle.video?.title, modOrTitle.name]
      .filter(Boolean)
      .join(" "),
  );
}

function extractSeriesGuide(title) {
  const text = norm(title);
  if (!text) return { series: "", number: null };

  let m = text.match(
    /^(device intelligence|career architecture|business mastery|cognitive intelligence|bmessentials cognitive|cognitive)(?:\s*series)?\s*,?\s*(?:guide|g\.?)\s*(\d+)\b/,
  );
  if (m) {
    let series = m[1];
    if (series === "cognitive") series = "cognitive intelligence";
    return { series, number: Number(m[2]) };
  }

  m = text.match(/^(.*?)\s+g\.?\s*(\d+)\s*$/);
  if (m) {
    let series = (m[1] || "")
      .replace(/\bseries\b/g, "")
      .replace(/[,:\s-]+$/g, "")
      .trim();
    if (series.startsWith("cognitive")) series = "cognitive intelligence";
    return { series, number: Number(m[2]) };
  }

  m = text.match(/^(.*?)(?:[\s,-]*?(?:guide|g\.|g)\s*\.?\s*(\d+))\b/);
  if (m) {
    let series = (m[1] || "")
      .replace(/\bseries\b/g, "")
      .replace(/[,:\s-]+$/g, "")
      .trim();
    if (series.startsWith("cognitive")) series = "cognitive intelligence";
    return { series, number: Number(m[2]) };
  }

  m = text.match(/^(\d+)\s*-\s*/);
  if (m) return { series: "", number: Number(m[1]) };

  return { series: "", number: null };
}

function getBmessentialFingerprintIndex(titleOrMod) {
  const t = moduleTitleBlob(titleOrMod);
  if (!t) return -1;
  return FREE_TRIAL_BMESSENTIAL_FINGERPRINTS.findIndex((needles) =>
    needles.some((n) => t.includes(norm(n))),
  );
}

function getBmessenceFingerprintIndex(titleOrMod) {
  const t = moduleTitleBlob(titleOrMod);
  if (!t) return -1;
  const parsed = extractSeriesGuide(
    typeof titleOrMod === "string"
      ? titleOrMod
      : titleOrMod?.title || titleOrMod?.video?.title || "",
  );
  return FREE_TRIAL_BMESSENCE_FINGERPRINTS.findIndex((fp) => {
    if (
      fp.series &&
      parsed.number === fp.guide &&
      parsed.series &&
      (parsed.series.includes(fp.series) ||
        fp.series.includes(parsed.series) ||
        (parsed.series.includes("cognitive") && fp.series.includes("cognitive")))
    ) {
      return true;
    }
    return (fp.needles || []).some((n) => t.includes(norm(n)));
  });
}

/** True when this live BMEssentials module is on the free-trial stack. */
export function isFreeTrialBmessentialModule(mod) {
  if (!mod) return false;
  const id = mod.id != null ? String(mod.id) : "";
  if (id && FREE_TRIAL_BMESSENTIAL_MODULE_IDS.includes(id)) return true;
  // When admin config is loaded with titles only, match allowlist titles
  if (
    FREE_TRIAL_ACCESSIBLE_BMESSENTIALS.some(
      (t) =>
        titlesLooselyMatch(t, mod.title) ||
        titlesLooselyMatch(t, mod.video?.title),
    )
  ) {
    return true;
  }
  return getBmessentialFingerprintIndex(mod) >= 0;
}

/** True when this live BMEssence guide is on the free-trial stack. */
export function isFreeTrialBmessenceModule(mod) {
  if (!mod) return false;
  const id = mod.id != null ? String(mod.id) : "";
  if (id && FREE_TRIAL_BMESSENCE_MODULE_IDS.includes(id)) return true;
  if (
    FREE_TRIAL_ACCESSIBLE_BMESSENCE.some(
      (t) =>
        titlesLooselyMatch(t, mod.title) ||
        titlesLooselyMatch(t, mod.video?.title),
    )
  ) {
    return true;
  }
  return getBmessenceFingerprintIndex(mod) >= 0;
}

function replaceArrayContents(target, next) {
  if (!Array.isArray(target) || !Array.isArray(next)) return;
  target.splice(0, target.length, ...next);
}

/**
 * Apply admin Free Trial Stack config onto the shared allowlist arrays.
 * Keeps the same exported array references so existing imports stay valid.
 * Pass null/undefined to leave hardcoded defaults unchanged.
 */
export function applyLiveFreeTrialStackConfig(cfg) {
  if (!cfg) return;

  const courseTitles = (cfg.courses || [])
    .map((c) => (typeof c === "string" ? c : c?.title))
    .filter(Boolean);
  const courseIds = (cfg.courses || [])
    .map((c) => (c && c.id != null ? String(c.id) : ""))
    .filter(Boolean);
  const deviceTitles = (cfg.devices || [])
    .map((d) => (typeof d === "string" ? d : d?.title))
    .filter(Boolean);
  const bmeTitles = (cfg.bmessentials || [])
    .map((m) => (typeof m === "string" ? m : m?.title))
    .filter(Boolean);
  const bmeIds = (cfg.bmessentials || [])
    .map((m) => (m && m.id != null ? String(m.id) : ""))
    .filter(Boolean);
  const essenceTitles = (cfg.bmessence || [])
    .map((m) => (typeof m === "string" ? m : m?.title))
    .filter(Boolean);
  const essenceIds = (cfg.bmessence || [])
    .map((m) => (m && m.id != null ? String(m.id) : ""))
    .filter(Boolean);

  if (courseTitles.length) {
    // Display/stack list only — unlock still covers "Intro to BME" via COURSE_ALIAS_GROUPS.
    // Do NOT prepend "Intro to BME" here or Blueprint appears twice on /stack/freetrial.
    replaceArrayContents(FREE_TRIAL_ACCESSIBLE_COURSES, courseTitles);
  }
  if (courseIds.length) {
    replaceArrayContents(FREE_TRIAL_COURSE_IDS, courseIds);
  }
  if (deviceTitles.length) {
    replaceArrayContents(FREE_TRIAL_ACCESSIBLE_DEVICES, deviceTitles);
  }
  if (bmeTitles.length) {
    replaceArrayContents(FREE_TRIAL_ACCESSIBLE_BMESSENTIALS, bmeTitles);
  }
  if (bmeIds.length) {
    replaceArrayContents(FREE_TRIAL_BMESSENTIAL_MODULE_IDS, bmeIds);
  }
  if (essenceTitles.length) {
    // Keep long paragraph labels available for stack display + matching
    replaceArrayContents(FREE_TRIAL_ACCESSIBLE_BMESSENCE, [
      ...essenceTitles,
      ...FREE_TRIAL_BMESSENCE_DISPLAY_PARAS,
    ]);
  }
  if (essenceIds.length) {
    replaceArrayContents(FREE_TRIAL_BMESSENCE_MODULE_IDS, essenceIds);
  }
}

/** Keep only allowlisted free-trial modules (drops extras saved on older stacks). */
export function filterToFreeTrialAllowlist(list = [], allowlist = []) {
  if (!Array.isArray(list) || list.length === 0) return [];
  return list.filter((item) => {
    const raw =
      typeof item === "string" ? item : item?.title || item?.name || item?.id || "";
    return isTitleInFreeTrialList(raw, allowlist);
  });
}

export function isTitleInFreeTrialList(title, list = []) {
  if (!title || !Array.isArray(list) || list.length === 0) return false;
  if (list.some((item) => titlesLooselyMatch(title, item))) return true;
  // Fingerprint fallback for the known free-trial starter allowlists
  if (list === FREE_TRIAL_ACCESSIBLE_BMESSENTIALS) {
    return isFreeTrialBmessentialModule({ title });
  }
  if (list === FREE_TRIAL_ACCESSIBLE_BMESSENCE) {
    return isFreeTrialBmessenceModule({ title });
  }
  return false;
}

export function freeTrialItemMatchesModule(item, mod) {
  if (!mod) return false;
  const raw =
    typeof item === "string"
      ? item
      : item?.title || item?.name || item?.id || "";
  if (!raw) return false;

  const itemId = typeof item === "object" && item?.id != null ? String(item.id) : "";
  const modIds = [mod.id, mod.moduleId]
    .filter((v) => v != null)
    .map((v) => String(v));
  if (itemId && modIds.some((id) => norm(id) === norm(itemId))) return true;
  if (modIds.some((id) => norm(id) === norm(raw))) return true;

  if (
    titlesLooselyMatch(raw, mod.title) ||
    titlesLooselyMatch(raw, mod.video?.title)
  ) {
    return true;
  }

  // Same free-trial starter module even when labels diverge
  const bi = getBmessentialFingerprintIndex(raw);
  const bm = getBmessentialFingerprintIndex(mod);
  if (bi >= 0 && bi === bm) return true;

  const ei = getBmessenceFingerprintIndex(raw);
  const em = getBmessenceFingerprintIndex(mod);
  if (ei >= 0 && ei === em) return true;

  return false;
}

export function isModuleInFreeTrialAccess(mod, stackList = [], allowlist = []) {
  if (!mod) return false;

  // Direct fingerprint unlock for the known free-trial starter sets
  if (allowlist === FREE_TRIAL_ACCESSIBLE_BMESSENTIALS) {
    if (isFreeTrialBmessentialModule(mod)) return true;
  }
  if (allowlist === FREE_TRIAL_ACCESSIBLE_BMESSENCE) {
    if (isFreeTrialBmessenceModule(mod)) return true;
  }

  const combined = [
    ...(Array.isArray(stackList) ? stackList : []),
    ...(Array.isArray(allowlist) ? allowlist : []),
  ];
  return combined.some((item) => freeTrialItemMatchesModule(item, mod));
}

export function isFreeTrialBmessentialTitle(title) {
  return isFreeTrialBmessentialModule({ title });
}

export function isFreeTrialBmessenceTitle(title) {
  return isFreeTrialBmessenceModule({ title });
}

function seriesGuideKey(title) {
  const parsed = extractSeriesGuide(title);
  if (parsed.number == null || !parsed.series) return "";
  const series = parsed.series
    .replace(/\bseries\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const seriesKey = series.includes("cognitive")
    ? "cognitive"
    : series;
  return `${seriesKey}::${parsed.number}`;
}

/**
 * Unique free-trial course titles for stack UI (Blueprint once, not Intro+Blueprint).
 */
export function uniqueFreeTrialCourseTitles(titles = []) {
  const out = [];
  const seen = new Set();
  for (const raw of titles || []) {
    const title =
      typeof raw === "string"
        ? raw.trim()
        : String(raw?.title || raw?.name || raw?.text || "").trim();
    if (!title) continue;
    // Skip legacy "Intro to BME" when Blueprint alias is already present / preferred
    const n = norm(title);
    if (n === "intro to bme") {
      const hasBlueprint = (titles || []).some((t) =>
        /blueprint/i.test(
          typeof t === "string" ? t : t?.title || t?.name || "",
        ),
      );
      if (hasBlueprint) continue;
    }
    const canon = aliasCanonical(title) || n;
    if (seen.has(canon) || seen.has(n)) continue;
    seen.add(canon);
    seen.add(n);
    out.push(title);
  }
  return out;
}

/**
 * Stack display text for a BMEssence item — paragraph-style label (as before),
 * not the short "Career Architecture G.1" admin title.
 */
export function resolveBmessenceDisplayPara(labelOrItem) {
  const raw =
    typeof labelOrItem === "string"
      ? labelOrItem.trim()
      : String(
          labelOrItem?.title ||
            labelOrItem?.name ||
            labelOrItem?.text ||
            "",
        ).trim();
  if (!raw) return "";

  // Already a long descriptive label
  if (raw.includes("—") || raw.includes(" - ") || raw.length >= 48) {
    return raw;
  }

  const key = seriesGuideKey(raw);
  if (key) {
    const hit = FREE_TRIAL_BMESSENCE_DISPLAY_PARAS.find(
      (para) => seriesGuideKey(para) === key,
    );
    if (hit) return hit;
  }

  const loose = FREE_TRIAL_BMESSENCE_DISPLAY_PARAS.find((para) =>
    titlesLooselyMatch(para, raw),
  );
  if (loose) return loose;

  return raw;
}

/** First N unique BMEssence labels for stack cards (drops duplicate long aliases). */
export function uniqueFreeTrialBmessenceTitles(
  titles = [],
  limit = FREE_TRIAL_BMESSENCE_COUNT,
) {
  const list = Array.isArray(titles) ? titles : [];
  const asTitle = (raw) =>
    typeof raw === "string"
      ? raw.trim()
      : String(raw?.title || raw?.name || raw?.text || "").trim();

  const hasShort = list.some((raw) => {
    const s = asTitle(raw);
    return s && s.length < 48 && !s.includes("—");
  });

  // When short admin titles are present, ignore legacy long aliases in the same array
  // so we don't inflate the stack past the selected count.
  const displayParaSet = new Set(
    FREE_TRIAL_BMESSENCE_DISPLAY_PARAS.map((p) => norm(p)),
  );
  const filtered = hasShort
    ? list.filter((raw) => !displayParaSet.has(norm(asTitle(raw))))
    : list;

  const out = [];
  const seen = new Set();
  for (const raw of filtered) {
    const title = asTitle(raw);
    if (!title) continue;
    const key = seriesGuideKey(title) || norm(title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(resolveBmessenceDisplayPara(title));
    if (out.length >= limit) break;
  }
  return out;
}
