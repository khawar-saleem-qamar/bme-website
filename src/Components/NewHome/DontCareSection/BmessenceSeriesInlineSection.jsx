import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { firestore } from "../../../firebase";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import "./bmessenceSeriesInline.css";

const BMESSENCE_MODULE = "bmessence_module";

// The home section shows exactly these modules (matched by video/module title),
// in this order. Titles not found in the collection are simply skipped.
const FEATURED_TITLES = [
  "Device Intelligence Series G.24",
  "Cognitive Intelligence G.13",
  "Career Architecture G.1",
  "Business Mastery G.1",
];

const FEATURED_TITLE_ALIASES = {
  "Device Intelligence Series G.24": [
    "Device Intelligence Series Guide 24",
    "Device Intelligence Series, Guide 24",
    "Medical Device Series Guide 24",
  ],
  "Cognitive Intelligence G.13": [
    "Cognitive Intelligence Series G.13",
    "Cognitive Intelligence Series Guide 13",
    "BMEssentials Series Guide 13",
  ],
  "Career Architecture G.1": [
    "Career Architecture Series G.1",
    "Career Architecture Series Guide 1",
    "Career Architecture Series, Guide 1",
  ],
  "Business Mastery G.1": [
    "Business Mastery Series G.1",
    "Business Mastery Series Guide 1",
    "Business Mastery Series, Guide 1",
  ],
};

const normalizeTitle = (t) =>
  (t == null ? "" : String(t)).trim().replace(/\s+/g, " ").toLowerCase();

/** Parse "Series G.13", "Series Guide 13", "Series, Guide 13", etc. */
function parseSeriesGuide(title) {
  const t = normalizeTitle(title);
  if (!t) return null;

  const patterns = [
    /^(.+?)\s+g\.?\s*(\d+)\s*$/,
    /^(.+?)\s+series\s*,?\s*guide\s+(\d+)\s*$/,
    /^(.+?)\s+guide\s+(\d+)\s*$/,
  ];

  for (const pattern of patterns) {
    const match = t.match(pattern);
    if (!match) continue;
    const series = match[1].replace(/\s+series\s*$/i, "").trim();
    const guide = parseInt(match[2], 10);
    if (series && !Number.isNaN(guide)) {
      return { series, guide };
    }
  }

  return null;
}

function seriesGuideKey({ series, guide }) {
  return `${normalizeTitle(series)}|${guide}`;
}

const FEATURED_GUIDE_KEYS = FEATURED_TITLES.map((title) => {
  const parsed = parseSeriesGuide(title);
  return parsed ? seriesGuideKey(parsed) : normalizeTitle(title);
});

function moduleMatchesFeaturedTitle(moduleTitle, featuredTitle) {
  const modNorm = normalizeTitle(moduleTitle);
  const featNorm = normalizeTitle(featuredTitle);
  if (modNorm && modNorm === featNorm) return true;

  const modParsed = parseSeriesGuide(moduleTitle);
  const featParsed = parseSeriesGuide(featuredTitle);
  if (modParsed && featParsed) {
    return seriesGuideKey(modParsed) === seriesGuideKey(featParsed);
  }

  return false;
}

function findFeaturedModule(modules, featuredTitle) {
  const candidates = [
    featuredTitle,
    ...(FEATURED_TITLE_ALIASES[featuredTitle] || []),
  ];

  for (const candidate of candidates) {
    const match = modules.find((mod) =>
      moduleMatchesFeaturedTitle(mod?.title, candidate),
    );
    if (match) return match;
  }

  return null;
}

const BMESSENCE_STATIC_CARD_COPY = [
  {
    prefix: "",
    accent: "69 devices.",
    suffix: " Every system. Every failure point. Every parameter.",
    sub: "Not summaries. Full engineering breakdowns of how each device actually works, why it breaks, and what every variable controls. The depth your degree promised and never delivered.",
  },
  {
    prefix: "You don't have a knowledge problem. You have a ",
    accent: "learning system problem.",
    suffix: "",
    sub: "31+ protocols that rebuild how you study, retain, and apply complex biomedical systems. Faster integration. Permanent retention. Zero wasted hours.",
  },
  {
    prefix: "Most BMEs ",
    accent: "plateau at $85K",
    suffix: " and call it a career.",
    sub: "31+ guides with the exact skill stacks, salary frameworks, and positioning moves that compound from first role to $200K. Every step mapped. No guesswork.",
  },
  {
    prefix: "Your technical knowledge is worth ",
    accent: "ten times your salary.",
    suffix: " You just don't know how to monetize it yet.",
    sub: "31+ guides on device sales, market entry, distribution deals, consulting contracts, and financial strategy. The commercial layer that turns engineers into operators.",
  },
];

const stripHtml = (html) => {
  if (!html || typeof html !== "string") return "";
  if (typeof document === "undefined")
    return html
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  return (tmp.textContent || tmp.innerText || "").trim();
};

const BmessenceSeriesInlineSection = () => {
  const HOME_VISIBLE_COUNT = 4;
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savedBmessenceIds, setSavedBmessenceIds] = useState([]);
  const navigate = useNavigate();

  const userId =
    typeof window !== "undefined" ? localStorage.getItem("uid") : null;

  const handleBmessenceAccess = () => {
    navigate(userId ? "/bmessence-series" : getTasteEntryPath() || "/taste");
  };

  useEffect(() => {
    if (!userId) {
      setSavedBmessenceIds([]);
      return;
    }
    const userDocRef = doc(firestore, "users", userId);
    const unsub = onSnapshot(
      userDocRef,
      (snap) => {
        if (!snap.exists()) {
          setSavedBmessenceIds([]);
          return;
        }
        const raw = snap.data().saved_bmessence || [];
        setSavedBmessenceIds(
          Array.isArray(raw)
            ? raw.map((id) => (id != null ? String(id) : "")).filter(Boolean)
            : [],
        );
      },
      () => setSavedBmessenceIds([]),
    );
    return () => unsub();
  }, [userId]);

  useEffect(() => {
    const unsubModules = onSnapshot(
      collection(firestore, BMESSENCE_MODULE),
      (snap) => {
        const raw = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const normalized = raw.map((m) => {
          if (m.type === "slot") {
            const video = m.video || {};
            return {
              id: m.id,
              type: "slot",
              title: video.title,
              thumbnailUrl: video.thumbnailUrl,
              description: video.description,
              skillsHtml: video.skillsHtml,
              moduleOverviewHtml: video.moduleOverviewHtml ?? "",
              summary: video.summary ?? video.description ?? "",
              tagIds: video.tagIds,
              pdf: m.pdf || null,
            };
          }
          if (m.type === "pdf") {
            return {
              ...m,
              pdf: m.pdf || {
                pdfUrl: m.pdfUrl,
                pageCount: m.pageCount,
                fileName: m.fileName,
              },
            };
          }
          return m;
        });
        setModules(
          normalized.filter(
            (m) =>
              m &&
              m.id &&
              (m.title || m.thumbnailUrl || m.type === "pdf" || m.pdf),
          ),
        );
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );

    return () => unsubModules();
  }, []);

  const displayModules = useMemo(
    () => modules.filter((mod) => mod && mod.id && (mod.title || mod.thumbnailUrl)),
    [modules],
  );

  const visibleModules = useMemo(() => {
    const picked = FEATURED_TITLES.map((title) =>
      findFeaturedModule(displayModules, title),
    ).filter(Boolean);

    if (picked.length) return picked;

    // Fallback: match by parsed series + guide number if title strings differ slightly
    const moduleByGuideKey = new Map();
    displayModules.forEach((mod) => {
      const parsed = parseSeriesGuide(mod?.title);
      if (parsed) moduleByGuideKey.set(seriesGuideKey(parsed), mod);
    });

    return FEATURED_GUIDE_KEYS.map((key) => moduleByGuideKey.get(key)).filter(
      Boolean,
    );
  }, [displayModules]);

  const clientIntro =
    "Somewhere Right Now a Biomedical Engineer With Your Same Degree Is Earning Three Times Your Salary, Closing Device Deals You Don't Know Exist, Turning Device Specifications Into Market Entry Strategies, Distribution Agreements, and Consulting Contracts while Compounding a Career You Were Never Shown Was Possible.";

  return (
    <section className="home-bmessence-inline">
      <div className="home-bmessence-inline__intro the_bm_essentials_text_trianed">
        <div className="bmessential_para bmessense_para_bmessence">{clientIntro}</div>
        <div className="bmessense_para_zodic">
          <div className="home-bmessence-inline__vault-title">
            The BM
            <span className="assecnt_bmessentia_color">Essence</span>
            {" "}Vault
            <span className="assecnt_bmessentia_color">.</span>
          </div>
        </div>
      </div>

      <div className="home-bmessence-inline__body bmessential_buttons_text_mainedd">
        <div className="bmessential_colus_set_mainned bmessence-series-cards-grid">
          {loading ? (
            [...Array(HOME_VISIBLE_COUNT)].map((_, i) => (
              <div
                key={i}
                className={`bmessential_colus_set bmessence-series-card ${i % 2 === 0 ? "bmessence-series-card--stripe-blue" : "bmessence-series-card--stripe-purple"}`}
              >
                <div className="bmessence-series-card-title bmessential_shimmer" />
                <div className="bmessential_Why_does_box bmessence-series-card-media bmessential_shimmer" />
                <div className="bmessence-series-card-desc bmessential_shimmer" />
                <div className="bmessence-series-card-subdesc bmessential_shimmer" />
              </div>
            ))
          ) : visibleModules.length === 0 ? (
            <p className="bmessential_no_data_message">
              No guides to show.
            </p>
          ) : (
            visibleModules.map((mod, index) => {
              const isUserSaved = savedBmessenceIds.includes(String(mod?.id));
              const staticCopy =
                BMESSENCE_STATIC_CARD_COPY[
                  index % BMESSENCE_STATIC_CARD_COPY.length
                ];
              const overviewHtml = mod?.moduleOverviewHtml || mod?.skillsHtml || "";
              const hasCustomOverview = stripHtml(overviewHtml).length > 0;
              const summaryText = (mod?.summary || "").trim();
              const hasCustomSummary = summaryText.length > 0;
              return (
                <div
                  key={mod.id}
                  className={`bmessential_colus_set bmessence-series-card ${index % 2 === 0 ? "bmessence-series-card--stripe-blue" : "bmessence-series-card--stripe-purple"} ${isUserSaved ? "bmessential-saved-from-dashboard" : ""}`}
                  onClick={handleBmessenceAccess}
                >
                  <div
                    className="bmessence-series-card-title bmessence-series-card-line-clamp-title"
                    title={mod.title || ""}
                  >
                    {mod.title || ""}
                  </div>
                  <div className="bmessential_Why_does_box bmessence-series-card-media">
                    <div
                      className="bmessential_thumb_placeholder"
                      aria-hidden="true"
                    />
                    {mod.thumbnailUrl ? (
                      <img
                        src={mod.thumbnailUrl}
                        alt=""
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                    ) : null}
                  </div>
                  {hasCustomOverview ? (
                    <div
                      className="bmessence-series-card-desc bmessence-series-card-desc-rich bmessence-series-card-line-clamp-desc"
                      dangerouslySetInnerHTML={{ __html: overviewHtml }}
                    />
                  ) : (
                    <div className="bmessence-series-card-desc bmessence-series-card-line-clamp-desc">
                      {staticCopy?.prefix || ""}
                      {staticCopy?.accent ? (
                        <span className="bmessence-series-card-desc-accent">
                          {staticCopy.accent}
                        </span>
                      ) : null}
                      {staticCopy?.suffix || ""}
                    </div>
                  )}
                  {hasCustomSummary ? (
                    <div className="bmessence-series-card-subdesc bmessence-series-card-line-clamp-subdesc">
                      {summaryText}
                    </div>
                  ) : (
                    <div className="bmessence-series-card-subdesc bmessence-series-card-line-clamp-subdesc">
                      {staticCopy?.sub || ""}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="home-bmessence-inline__cta-row">
        <div className="bmessense_para_zodic">
          <div className="bmessential_para bmessense_para_bmessence_og">
            The Gap Between You and That Engineer Is Not Your Degree. It Is Not
            Your Intelligence.
          </div>
          <div className="the_bm_essentials_text biomedical_text_train">
            It Is these{" "}
            <span className="assecnt_bmessentia_color">162+ Guides.</span> And
            It Closes Today.
          </div>
        </div>
        <div className="bmessence-series-unlock-wrap">
          <button
            type="button"
            className="bmessence-series-unlock-btn"
            onClick={handleBmessenceAccess}
          >
            Unlock All 162+ Guides
          </button>
        </div>
      </div>
    </section>
  );
};

export default BmessenceSeriesInlineSection;
