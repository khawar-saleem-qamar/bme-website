import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./TutorGallery.css";

const flowGroups = [
  {
    id: "onboarding",
    emoji: "01",
    title: "Onboarding & Auth",
    subtitle: "Where every BMEssentia tutor begins their journey.",
    accent: "#016efd",
    items: [
      {
        id: 1,
        title: "Tutor Auth",
        description:
          "Entry gate for tutors — sign up or log in to begin your specialist journey on BMEssentia.",
        route: "/tutorAuth",
        component: "TutorAuth",
      },
      {
        id: 2,
        title: "Specialist Info",
        description:
          "Pick the type of specialist you are: Academic, Industry or Independent — this shapes your entire flow.",
        route: "/specialist-info",
        component: "SpecialistInfo",
      },
      {
        id: 3,
        title: "Specialist Form",
        description:
          "Initial intake form for the chosen specialist track. Collects core identity & contact details.",
        route: "/specialist-form",
        component: "SpecialistForm",
      },
      {
        id: 4,
        title: "Application Received",
        description:
          "Confirmation screen shown after the tutor submits their application — sets expectations for review.",
        route: "/tutor-application-received",
        component: "TutorApplicationReceived",
      },
    ],
  },
  {
    id: "specialist-about",
    emoji: "02",
    title: "Specialist About — Multi-Step",
    subtitle: "The 4-section profile that becomes the tutor's public identity.",
    accent: "var(--secondColor)",
    items: [
      {
        id: 5,
        title: "Specialist About",
        description:
          "The full multi-step Specialist About flow — Personal, Professional, Teaching & Verification.",
        route: "/specialist-about",
        component: "SpecialistAbout",
        variations: [
          {
            label: "1 · Personal",
            route: "/specialist-about?section=personal",
          },
          {
            label: "2 · Professional",
            route: "/specialist-about?section=professional",
          },
          {
            label: "3 · Teaching",
            route: "/specialist-about?section=teaching",
          },
          {
            label: "4 · Verification · Step 1",
            route: "/specialist-about?section=verification&sub=1",
          },
          {
            label: "4 · Verification · Step 2",
            route: "/specialist-about?section=verification&sub=2",
          },
          {
            label: "4 · Verification · Confirm",
            route: "/specialist-about?section=verification&sub=3",
          },
        ],
      },
      {
        id: 6,
        title: "Outside Subjects",
        description:
          "Specialist section for adding subjects outside BMEssentia's core library — upload your own materials.",
        route: "/specialist-outside-subjects",
        component: "SpecialistAboutSection3Outside",
      },
      {
        id: 7,
        title: "Subject Form",
        description:
          "Detailed form for a single outside subject — title, description, syllabus, and resources.",
        route: "/specialist-subject-form",
        component: "SpecialistSubjectForm",
      },
      {
        id: 8,
        title: "Tutoring Choices",
        description:
          "Tutor selects how they want to tutor — group cohorts, one-to-one, or both.",
        route: "/tutor-tutoring-choices",
        component: "TutorTutoringChoices",
      },
    ],
  },
  {
    id: "student-discovery",
    emoji: "03",
    title: "Student Discovery & Enrollment",
    subtitle: "How students find specialists and book live cohort sessions.",
    accent: "#8a098a",
    items: [
      {
        id: 9,
        title: "BME Specialists",
        description:
          "Public gallery of all BMEssentia specialists — students browse, filter and pick their tutor.",
        route: "/specialists",
        component: "BMESpecialist",
      },
      {
        id: 10,
        title: "Build My Session",
        description:
          "Student builds their custom session with a chosen specialist — schedule, length and topics.",
        route: "/build-my-session",
        component: "BuildMySession",
      },
      {
        id: 11,
        title: "Enrollment Summary",
        description:
          "Review screen before confirming — shows the chosen tutor, cohort schedule, and pricing.",
        route: "/enrollmentSummary",
        component: "EnrollmentSummary",
      },
      {
        id: 12,
        title: "You're In",
        description:
          "Post-enrollment success screen — welcomes the student into their new cohort.",
        route: "/youIn",
        component: "YouIn",
      },
      {
        id: 13,
        title: "Tutor Hub",
        description:
          "The student's home for tutoring — upcoming live lectures, active cohorts, and quick actions.",
        route: "/tutorHub",
        component: "TutorHub",
      },
    ],
  },
  {
    id: "tutor-dashboard",
    emoji: "04",
    title: "Tutor Dashboard",
    subtitle:
      "The specialist's command center — every dashboard tab in one place.",
    accent: "#00c389",
    items: [
      {
        id: 14,
        title: "Tutor Dashboard",
        description:
          "Full specialist dashboard with sidebar navigation — cohorts, schedule, students, earnings and profile.",
        route: "/tutor-dashboard",
        component: "TutorDashboard",
        variations: [
          {
            label: "My Cohorts",
            route: "/tutor-dashboard?section=my-cohorts",
          },
          {
            label: "My Schedule",
            route: "/tutor-dashboard?section=my-schedule",
          },
          {
            label: "My Students",
            route: "/tutor-dashboard?section=my-students",
          },
          {
            label: "My Earnings",
            route: "/tutor-dashboard?section=my-earnings",
          },
          {
            label: "My Profile",
            route: "/tutor-dashboard?section=my-profile",
          },
        ],
      },
    ],
  },
  {
    id: "board-room-tutor",
    emoji: "05",
    title: "Board Room — Tutor Mode",
    subtitle:
      "The live teaching surface — every tab of the tutor's Board Room.",
    accent: "#db5c00",
    items: [
      {
        id: 15,
        title: "Tutor Board Room",
        description:
          "Tutor-side Board Room: live lecture controls, library, notes and assignments for the cohort.",
        route: "/board-room/tutor",
        component: "BoardRoom · tutor",
        variations: [
          {
            label: "Board Room",
            route: "/board-room/tutor?section=board-room",
          },
          {
            label: "Live Lecture Room",
            route: "/board-room/tutor?section=live-lecture-room",
          },
          {
            label: "Lecture Library",
            route: "/board-room/tutor?section=lecture-library",
          },
          {
            label: "Lecture Notes",
            route: "/board-room/tutor?section=lecture-notes",
          },
          {
            label: "Assignments",
            route: "/board-room/tutor?section=assignments",
          },
        ],
      },
    ],
  },
  {
    id: "board-room-student",
    emoji: "06",
    title: "Board Room — Student Mode",
    subtitle: "The student's view into the same cohort Board Room space.",
    accent: "#016efd",
    items: [
      {
        id: 16,
        title: "Student Board Room",
        description:
          "Student-side Board Room — join lectures, browse library, take notes and submit assignments.",
        route: "/board-room",
        component: "BoardRoom · student",
        variations: [
          {
            label: "Board Room",
            route: "/board-room?section=board-room",
          },
          {
            label: "Live Lecture Room",
            route: "/board-room?section=live-lecture-room",
          },
          {
            label: "Lecture Library",
            route: "/board-room?section=lecture-library",
          },
          {
            label: "Lecture Notes",
            route: "/board-room?section=lecture-notes",
          },
          {
            label: "Assignments",
            route: "/board-room?section=assignments",
          },
        ],
      },
    ],
  },
];

export default function TutorGallery() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const currentYear = new Date().getFullYear();

  const totalPages = useMemo(
    () =>
      flowGroups.reduce((acc, g) => {
        const cardCount = g.items.length;
        const variationCount = g.items.reduce(
          (s, i) => s + (i.variations ? i.variations.length : 0),
          0,
        );
        return acc + cardCount + variationCount;
      }, 0),
    [],
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return flowGroups;
    return flowGroups
      .map((g) => {
        const items = g.items.filter((it) => {
          const haystack = [
            it.title,
            it.description,
            it.route,
            it.component,
            ...(it.variations || []).map((v) => `${v.label} ${v.route}`),
          ]
            .join(" ")
            .toLowerCase();
          return haystack.includes(q);
        });
        return { ...g, items };
      })
      .filter((g) => g.items.length > 0);
  }, [query]);

  const handleNavigate = (route) => {
    navigate(route);
  };

  return (
    <div className="tutorGalleryMain">
      <div className="tutorGalleryBgGlow tutorGalleryBgGlow--one" />
      <div className="tutorGalleryBgGlow tutorGalleryBgGlow--two" />
      <div className="tutorGalleryBgGlow tutorGalleryBgGlow--three" />

      <div className="tutorGallery">
        <header className="tutorGalleryHero">
          <div className="tutorGalleryEyebrow">
            BMEssentia · Internal Page Index
          </div>
          <h1 className="tutorGalleryTitle">
            Tutor <span>Gallery</span>
            <span className="tutorGalleryDot">.</span>
          </h1>
          <p className="tutorGallerySubtitle">
            Every page, every flow, every section of the BMEssentia tutor
            experience — opened in one click.
          </p>

          <div className="tutorGalleryHeroStats">
            <div className="tutorGalleryStat">
              <span className="tutorGalleryStatNum">{totalPages}</span>
              <span className="tutorGalleryStatLabel">Pages & Sections</span>
            </div>
            <div className="tutorGalleryStatDivider" />
            <div className="tutorGalleryStat">
              <span className="tutorGalleryStatNum">{flowGroups.length}</span>
              <span className="tutorGalleryStatLabel">Flow Stages</span>
            </div>
            <div className="tutorGalleryStatDivider" />
            <div className="tutorGalleryStat">
              <span className="tutorGalleryStatNum">2</span>
              <span className="tutorGalleryStatLabel">
                Modes · Tutor / Student
              </span>
            </div>
          </div>

          <div className="tutorGallerySearch">
            <input
              type="text"
              placeholder="Search pages, routes, sections… (e.g. 'verification', 'board room', 'cohorts')"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="tutorGallerySearchClear"
                onClick={() => setQuery("")}
                aria-label="Clear search"
              >
                Clear
              </button>
            )}
          </div>

          <nav className="tutorGalleryQuickNav" aria-label="Flow navigation">
            {flowGroups.map((g) => (
              <a
                key={g.id}
                href={`#${g.id}`}
                className="tutorGalleryQuickChip"
                style={{ "--chip-accent": g.accent }}
              >
                <span className="tutorGalleryQuickChipNum">{g.emoji}</span>
                {g.title}
              </a>
            ))}
          </nav>
        </header>

        {filteredGroups.length === 0 && (
          <div className="tutorGalleryEmpty">
            <p>No pages match "{query}".</p>
          </div>
        )}

        {filteredGroups.map((group) => (
          <section
            key={group.id}
            id={group.id}
            className="tutorGallerySection"
            style={{ "--group-accent": group.accent }}
          >
            <div className="tutorGallerySectionHeader">
              <div className="tutorGallerySectionMeta">
                <span className="tutorGallerySectionStep">{group.emoji}</span>
                <div>
                  <h2 className="tutorGallerySectionTitle">
                    {group.title}
                    <span>.</span>
                  </h2>
                  <p className="tutorGallerySectionSubtitle">
                    {group.subtitle}
                  </p>
                </div>
              </div>
              <div className="tutorGallerySectionCount">
                {group.items.length}{" "}
                {group.items.length === 1 ? "page" : "pages"}
              </div>
            </div>

            <div className="tutorGalleryGrid">
              {group.items.map((item) => (
                <article
                  key={item.id}
                  className={`tutorGalleryCard ${item.variations ? "tutorGalleryCard--withVariations" : ""}`}
                  onClick={() => !item.variations && handleNavigate(item.route)}
                >
                  <div className="tutorGalleryCardTop">
                    <div className="tutorGalleryCardNum">
                      {String(item.id).padStart(2, "0")}
                    </div>
                    <div className="tutorGalleryCardTitleWrap">
                      <h3 className="tutorGalleryCardTitle">{item.title}</h3>
                      <code className="tutorGalleryCardRoute">
                        {item.route}
                      </code>
                    </div>
                  </div>

                  <p className="tutorGalleryCardDesc">{item.description}</p>

                  {item.variations && (
                    <div className="tutorGalleryVariations">
                      <div className="tutorGalleryVariationsLabel">
                        Sections · {item.variations.length}
                      </div>
                      <div className="tutorGalleryVariationsList">
                        {item.variations.map((v, i) => (
                          <button
                            type="button"
                            key={i}
                            className="tutorGalleryVariationBtn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNavigate(v.route);
                            }}
                          >
                            {v.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="tutorGalleryCardFooter">
                    <span className="tutorGalleryCardComponent">
                      &lt;{item.component} /&gt;
                    </span>
                    <button
                      type="button"
                      className="tutorGalleryCardCta"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNavigate(item.route);
                      }}
                    >
                      Open Page
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}

        <footer className="tutorGalleryFooter">
          <div className="tutorGalleryFooterRow">
            <div>
              <h4>BMEssentia Tutor Gallery</h4>
              <p>
                Built for the team — preview every tutor surface before
                shipping.
              </p>
            </div>
            <div className="tutorGalleryFooterMeta">
              © {currentYear} BMEssentia L.L.C · All Rights Reserved.
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
