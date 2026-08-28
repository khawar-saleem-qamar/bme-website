import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { doc, updateDoc } from "firebase/firestore";
import "./license.css";
import "../../Pages/Home/home.css";
import "../../Pages/NewHome/new.css";
import paginate from "../assets/inspect.svg";
import forward from "../assets/forward.svg";
import down from "../assets/down.svg";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import { firestore } from "../../firebase";

const DESIGN_WIDTH = 1900;

const BMEInstituteLicense = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentSection = parseInt(searchParams.get("section")) || 1;
  const navigate = useNavigate();
  const totalSections = 7;

  // Selection state for section 2
  const [selectedType, setSelectedType] = useState(null);     // current visual/highlight
  const [confirmedType, setConfirmedType] = useState(null);   // controls auto-advance + final choice
  const [saving, setSaving] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const institutionalUserId = localStorage.getItem("institutionalUserId");

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }, [currentSection]);

  useEffect(() => {
    const updateScale = () => {
      if (window.innerWidth <= 800) {
        document.documentElement.style.removeProperty("--scale");
        return;
      }

      const scaleFactor = window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty("--scale", String(scaleFactor));
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  const handleNavigation = (direction) => {
  

    const newSection =
      direction === "prev" ? currentSection - 1 : currentSection + 1;

    if (newSection >= 1 && newSection <= totalSections) {
      setSearchParams({ section: newSection });
    }
  };

  const handleNextPage = () => {
    navigate("/institute/1");
  };

  // ── Section 1 data ──
  const section1Points = [
    "For institutions, biomedical engineering education cannot rely on fragmented courses, instructor variability, or untrackable learning outcomes. These models create inconsistency, skill gaps, and loss of academic control at scale. What is required is a defined institutional structure, one that governs how knowledge is delivered, how skills are built, and how competency is verified across cohorts.",
    "BMEssentia provides institutions with structured workspaces that unify courses, device training, assessments, and progression into a single controlled environment. Learning is no longer scattered across platforms or dependent on individual teaching styles. Every student, cohort, and department operates within the same standardized system.",
    "Through enforced pathways, institutions define exactly what must be learned, in what sequence, and to what depth. Progression is no longer optional or interpretive. Advancement is tied to demonstrated understanding, completion of defined modules, and verified device-level comprehension.",
    "With institutional command and oversight, administrators gain full visibility into learning activity, progress distribution, skill gaps, and completion integrity. Oversight is continuous, auditable, and scalable, enabling departments, faculties, and leadership to maintain academic consistency, compliance alignment, and long-term skill standards.",
  ];

  // ── Section 2 Data ──
  const section2Cards = [
    {
      count: 1,
      heading: "Academic Institutions",
      text: "Universities and academic programs using BMEssentia to support biomedical engineering education, coursework, and real-world medical device understanding for students and faculty.",
    },
    {
      count: 2,
      heading: "Healthcare Institutions",
      text: "Hospitals and clinical organizations using BMEssentia to onboard, train, and standardize biomedical and technical staff knowledge across medical devices and systems.",
    },
    {
      count: 3,
      heading: "Industry Organizations",
      text: "Medical device companies, distributors, service firms, and healthcare technology organizations using BMEssentia to train sales, service, and engineering teams.",
    },
  ];

  // ── Section 3 Data ──
  const section3Data = {
    accessPoints: [
      "Biomedical engineering courses",
      "Medical device library",
      "Learning tools, dashboards, and certifications",
    ],
    licensingPoints: [
      "Monthly",
      "Quarterly",
      "Annual",
      "Seat-based",
      "Organization-managed",
    ],
  };

  // ── Section 4 Data ──
  const section4Data = {
    tiers: [
      {
        title: "Advanced License",
        desc: "The BMEssentia platform with essential <br /> organizational oversight.",
      },
      {
        title: "Enterprise License",
        desc: "Advanced licensing with deeper visibility and <br /> organizational control.",
      },
    ],
    advancedIncludes: [
      "Chosen platform access Path for all licensed users",
      "Organization dashboard",
      "User management and seat control",
      "Progress tracking and completion visibility",
      "Standard BMEssentia certificates",
    ],
    enterpriseIncludes: [
      "Deeper usage analytics and engagement trends",
      "Exportable reports (CSV / PDF)",
      "Branded certificates with organization identity",
      "Priority support",
      "Advanced contract configuration support",
    ],
    bottomTexts: [
      "Advanced is a fully functional, professional institutional solution,<br />suitable for organizations seeking a complete learning backbone with<br />clear visibility.",
      "Enterprise enhances insight and reporting without changing the learning <br /> experience and is suited for institutions requiring formal reporting, branding,<br /> and executive-level visibility.",
    ],
  };

  const placeholderTitles = {
    5: "Section 5",
    6: "Section 6",
    7: "Section 7",
  };

  const DotPoint = ({ text, className = "" }) => (
    <div className="bme_third_col_main">
      <div className="bme_third_dot"></div>
      <div className={`bme_third_dot_piints ${className}`}>{text}</div>
    </div>
  );

  // ── Section Components ──

  const Section1 = () => (
    <div className="bme_institute_title_mained_flex">
      <div className="bme_institute_title_mained">
        <div className="bme_institute_title">
          BMEssentia Institutional <span>Licensing</span>
        </div>
        <div className="bme_insitution_subtitle">
          Set the structure behind biomedical engineering education.
        </div>
      </div>
      <div className="bme_institution_Center_mained">
        {section1Points.map((text, index) => (
          <div key={index} className="bme_institution_Center">
            <div className="bme_insititution_dot"></div>
            <div className="bme_insitution_text">{text}</div>
          </div>
        ))}
      </div>
      <div className="bme_institution_mained_flexx">
        This is how biomedical engineering education is governed at scale.
      </div>
    </div>
  );

  const Section2 = () => (
    <div className="bme_second_section_title_approved">
      <div className="bme_second_section_title">
        2- <span>Who Institutional Licensing Is For ?</span>
      </div>

      <div className="bme_second_coupon">
        {section2Cards.map((item) => {
          

          return (
            <div
              key={item.count}
              className="bme_second_Section_container"
              // onClick={() => canClick && handleSelectInstitutionType(item.heading)}
              style={{
              
              }}
            >
              <div className="bme_section_count">{item.count}</div>
              <div className="bme_Section_heading_two">{item.heading}</div>
              <div className="bme_Section_text_titl">{item.text}</div>
            </div>
          );
        })}
      </div>

      <div className="bme_Designed_text">
        Designed for institutions responsible for standardizing biomedical engineering outcomes.
      </div>

    </div>
  );

  const Section3 = () => (
    <div className="bme_second_section_title_approved">
      <div className="bme_second_section_title thank_third_Section">
        3- <span>How Licensing Works</span>
      </div>
      <div className="bme_third_title">
        Institutional licensing provides <span>organization-level access</span>{" "}
        to the full BMEssentia platform.
      </div>
      <div className="bme_third_title_tools">
        <div className="bme_third_col_main_flex_red">
          <div className="bme_third_title_green">
            <div className="bme_third_title">
              All licensed users access the same BMEssentia <br /> platform,
              including:
            </div>
            <div className="bme_third_col_main_flex">
              {section3Data.accessPoints.map((point, i) => (
                <DotPoint key={i} text={point} />
              ))}
            </div>
          </div>
          <div className="bme_third_line_main">
            <div className="bme_third_Secrion_line"></div>
            <div className="bme_third_title_skip">
              <div className="bme_third_title">
                <span>-</span>Licensing is:
              </div>
              <div className="bme_third_col_main_flex">
                {section3Data.licensingPoints.map((point, i) => (
                  <DotPoint key={i} text={point} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="bme_third_title bme_third_governs">
        Access pathways are governed by institutional contract terms.
      </div>
      <div className="bme_third_dot_piints_col">
        <div className="bme_third_dot_piints">
          This model is designed to support institutions ranging from small
          programs to large, multi-department organizations.
        </div>
        <div className="bme_third_title">
          <span>
            The platform does not change.
            <br /> The contract defines how learning pathways are used.
          </span>
        </div>
        <div className="bme_third_dot_piints">
          Organizations receive a dedicated dashboard to manage users, monitor
          engagement, and track learning outcomes <br />
          across their institution.
        </div>
      </div>
    </div>
  );

  const Section4 = () => (
    <div className="bme_second_section_title_approved">
      <div className="bme_second_section_title thank_third_Section">
        4- <span>License Tiers</span>
      </div>
      <div className="bme_third_title">
        ADVANCED <span>VS</span> ENTERPRISE
      </div>
      <div className="bme_third_dot_piints licensed_tier_hight">
        License tiers affect organizational governance, not learning depth or
        content.
      </div>
      <div className="bme_third_title_fourth_collide">
        {section4Data.tiers.map((tier, i) => (
          <div key={i} className="bme_third_title_fourth">
            <div className="bme_third_title">
              <span>{tier.title}</span>
            </div>
            <div
              className="bme_third_dot_piints bme_section_forth"
              dangerouslySetInnerHTML={{ __html: tier.desc }}
            />
          </div>
        ))}
      </div>
      <div className="bme_third_title_fourth_conatined_gone">
        <div className="bme_third_title_fourth_conatined">
          <div className="bme_third_title">
            <span>Advanced includes:</span>
          </div>
          <div className="bme_third_col_main_flex fouther_container">
            {section4Data.advancedIncludes.map((point, i) => (
              <DotPoint key={i} text={point} />
            ))}
          </div>
        </div>
        <div className="bme_fourther_tab">
          <div className="bme_fouth_enterprises_mained"></div>
          <div className="bme_third_title_fourth_conatined">
            <div className="bme_third_title">
              <span>Enterprise includes:</span>
            </div>
            <div className="bme_third_col_main_flex fouther_container">
              <div className="bme_third_dot_piints">
                Enterprise includes everything in Advanced, plus:
              </div>
              {section4Data.enterpriseIncludes.map((point, i) => (
                <DotPoint key={i} text={point} />
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="bme_container_both_mainedd">
        {section4Data.bottomTexts.map((text, i) => (
          <div
            key={i}
            className="bme_container_both"
            dangerouslySetInnerHTML={{ __html: text }}
          />
        ))}
      </div>
    </div>
  );

  const Section5 = () => (
    <div className="bme_second_section_title_approved">
      <div className="bme_second_section_title thank_third_Section">
        5- <span>Important Clarification</span>
      </div>
      <div className="bme_third_title">
        All licensed users, regardless of institution type or license tier,
        <span>
          access the same BMEssentia <br /> platform.
        </span>
      </div>
      <div className="bme_third_col_fifth_mained">
        <div className="bme_third_col_main_flex fouther_container">
          <div className="bme_fifth_arrow_forward_mained">
            <div className="bme_fifth_arrow_forward">
              <img src={forward} alt="" />{" "}
            </div>
          </div>
          <div className="bme_third_dot_piints">There are:</div>
          <>
            <div className="bme_third_col_main">
              <div className="bme_third_dot"></div>
              <div className="bme_third_dot_piints">No restricted features</div>
            </div>
            <div className="bme_third_col_main">
              <div className="bme_third_dot"></div>
              <div className="bme_third_dot_piints">No reduced content</div>
            </div>{" "}
            <div className="bme_third_col_main">
              <div className="bme_third_dot"></div>
              <div className="bme_third_dot_piints">
                No institution-specific versions
              </div>
            </div>{" "}
            <div className="bme_third_col_main">
              <div className="bme_third_dot"></div>
              <div className="bme_third_dot_piints">
                No altered learning engine or content quality{" "}
              </div>
            </div>
          </>
        </div>
        <div className="bme_second_section_title bme_fifth_text">
          <span>
            {" "}
            The BMEssentia ecosystem <br /> remains whole and unchanged <br />{" "}
            for every user.
          </span>
        </div>
      </div>
      <div className="bme_third_title_fifth">
        <div className="bme_third_title">
          <span>There are only two differences:</span>
        </div>
        <div className="bme_fifth_royal">
          <div className="bme_fifth_royal">
            <span>1-</span> The difference between license tiers exists only at
            the organizational dashboard level, not in the learning experience.
          </div>{" "}
          <div className="bme_fifth_royal">
            <span>2-</span>Access duration and learning pathway rules are
            defined by the institutional contract.
          </div>
        </div>
      </div>
      <div className="bme_third_title_tilt_mained">
        <div className="bme_third_title_tilt">
          <div className="bme_down_mained">
            <div className="bme_down_image_mained">
              <img src={down} alt="" />
            </div>
          </div>
          <div className="bme_third_title bme_fifth_gone">
            <span>Depending on the contract,</span> learners may be guided into:
          </div>
          <div className="bme_fifth_give_col">
            <div className="bme_third_col_main">
              <div className="bme_third_dot"></div>
              <div className="bme_third_dot_piints">
                {" "}
                Pre-built learning stacks
              </div>
            </div>
            <div className="bme_third_col_main">
              <div className="bme_third_dot"></div>
              <div className="bme_third_dot_piints">
                {" "}
                Building learning stacks from scratch
              </div>
            </div>{" "}
            <div className="bme_third_col_main">
              <div className="bme_third_dot"></div>
              <div className="bme_third_dot_piints">
                Full platform access without pathway restrictions
              </div>
            </div>{" "}
            <div className="bme_third_col_main">
              <div className="bme_third_dot"></div>
              <div className="bme_third_dot_piints">
                Course focused Learning
              </div>
            </div>
            <div className="bme_third_col_main">
              <div className="bme_third_dot"></div>
              <div className="bme_third_dot_piints">
                Device Library Focused Learning
              </div>
            </div>
          </div>
        </div>
        <div className="bme_these_govern">
          These are governance policies, not feature limitations.
        </div>
      </div>
    </div>
  );

  const Section6 = () => (
    <div className="bme_second_section_title_approved">
      <div className="bme_second_section_title thank_third_Section">
        6- <span>How It All Comes Together</span>
      </div>
      <div className="bme_six_title">
        One platform. One standard. One institutional framework.
      </div>
      <div className="bme_siz_title_provide">
        BMEssentia provides institutions with access to a single, unified
        biomedical engineering learning <br /> system, governed by
        organizational oversight and contract-defined rules.
      </div>
      <div className="bme_third_title_six_collide">
        <div className="bme_third_title_six">
          <div className="bme_six_image_forwaord">
            <img src={forward} alt="" />
          </div>
          <div className="bme_third_title">
            Here is how institutional licensing works in practice:
          </div>
        </div>
        <div className="bme_fifth_give_col bme_six_left_settt">
          <div className="bme_third_col_main">
            <div className="bme_third_dot"></div>
            <div className="bme_third_dot_piints">
              {" "}
              License Tier defines organizational governance, reporting depth,
              branding, and <br /> support level
            </div>
          </div>
          <div className="bme_third_col_main">
            <div className="bme_third_dot"></div>
            <div className="bme_third_dot_piints">
              {" "}
              Contract Terms define access duration and learning pathway rules
            </div>
          </div>{" "}
          <div className="bme_third_col_main">
            <div className="bme_third_dot"></div>
            <div className="bme_third_dot_piints">
              Learners always study inside the same high-fidelity BMEssentia
              environment
            </div>
          </div>{" "}
        </div>
      </div>
      <div className="bme_third_title">
        <span>
          There are no alternate systems, no reduced content, and no modified
          learning <br /> engines.
        </span>
      </div>
      <div className="bme_six_title">
        <span>
          Only time-bound, policy-governed access, configured at the
          organization level.
        </span>
      </div>
    </div>
  );

  const Section7 = () => (
    <div className="bme_second_section_title_approved">
      <div className="bme_second_section_title thank_third_Section">
        7- <span>Next Steps</span>
      </div>
      <div className="bme_six_title">
        <span>
          Once you submit your full institutional request, the process continues
          as follows:
        </span>
      </div>
      <div className="bme_last_Section_columnw">
        <div className="bme_six_review_mained_colliede">
          <div className="bme_six_review_mained">
            <div className="bme_six_final_img">
              <div className="bme_six_final_image">
                <img src={forward} alt="" />
              </div>
            </div>
            <div className="bme_six_review">
              <span>1.</span>Review & Validation
            </div>
            <div className="bme_siz_review_cronw">
              {" "}
              Your submission is securely received and reviewed by the
              BMEssentia <br /> team to understand your institution type,
              intended use, and initial
              <br />
              requirements.
            </div>
          </div>{" "}
          <div className="bme_six_review_mained">
            <div className="bme_six_final_img six_final_down">
              <div className="bme_six_final_image">
                <img src={down} alt="" />
              </div>
            </div>
            <div className="bme_six_review">
              <span>2.</span>Pending Dashboard Access
            </div>
            <div className="bme_siz_review_cronw">
              You are logged into your institutional dashboard with a Pending{" "}
              <br /> status, confirming your request and displaying your
              submitted details.
            </div>
          </div>
        </div>{" "}
        <div className="bme_row_section_point">
          <div className="bme_six_review_mained_colliede bme_last_tribe">
            <div className="bme_six_review_mained">
              <div className="bme_six_review">
                <span>3.</span>Alignment & Commercial Terms
              </div>
              <div className="bme_third_dot_piints bme_last_title">
                A short alignment call is scheduled to finalize:
              </div>
              <div className="bme_fifth_give_col bme_last_Section_margin">
                <div className="bme_third_col_main">
                  <div className="bme_third_dot"></div>
                  <div className="bme_third_dot_piints">License tier</div>
                </div>
                <div className="bme_third_col_main">
                  <div className="bme_third_dot"></div>
                  <div className="bme_third_dot_piints">Contract duration</div>
                </div>{" "}
                <div className="bme_third_col_main">
                  <div className="bme_third_dot"></div>
                  <div className="bme_third_dot_piints">Seat count</div>
                </div>{" "}
                <div className="bme_third_col_main">
                  <div className="bme_third_dot"></div>
                  <div className="bme_third_dot_piints">Learning pathways</div>
                </div>
                <div className="bme_third_col_main">
                  <div className="bme_third_dot"></div>
                  <div className="bme_third_dot_piints">
                    Payment structure and commercial terms
                  </div>
                </div>{" "}
                <div className="bme_third_col_main">
                  <div className="bme_third_dot"></div>
                  <div className="bme_third_dot_piints">
                    Any institutional requirements
                  </div>
                </div>
              </div>
            </div>
            <div className="bme_six_review_mained">
              <div className="bme_six_final_img bme_last_ben_image">
                <div className="bme_six_final_image">
                  <img src={forward} alt="" />
                </div>
              </div>
              <div className="bme_six_review">
                <span>4.</span>License Configuration
              </div>
              <div className="bme_siz_review_cronw">
                {" "}
                Your institutional environment is configured to reflect the
                agreed <br /> contract structure, access rules, and governance
                settings.
              </div>
            </div>{" "}
          </div>
          <div className="bme_six_review_mained_colliede bme_stage_trim_colony">
            <div className="bme_six_review_mained">
              <div className="bme_six_final_img bme_last_ben_image_sat">
                <div className="bme_six_final_image">
                  <img src={down} alt="" />
                </div>
              </div>
              <div className="bme_six_review">
                <span>5.</span>Activation & Onboarding
              </div>
              <div className="bme_siz_review_cronw">
                {" "}
                Once approved, your license is activated and your institution is{" "}
                <br /> onboarded according to the defined rules.
              </div>
            </div>{" "}
          </div>
        </div>
      </div>
      <div className="bme_last_Section_button_max">
        <div className="forward_bmesstia_image_clipped">
          <div className="forward_bmesstia_image">
            <img src={forward} alt="" />
          </div>
          <div className="bme_last_Section_button">
            <button onClick={handleNextPage}>
              Begin Institutional Licensing
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const PlaceholderSection = ({ title }) => (
    <div className="bme_placeholder_section">
      <div className="bme_placeholder_title">{title}</div>
    </div>
  );

  const sections = {
    1: Section1,
    2: Section2,
    3: Section3,
    4: Section4,
    5: Section5,
    6: Section6,
    7: Section7,
  };

  const renderSection = () => {
    const SectionComponent = sections[currentSection];
    return SectionComponent ? (
      <SectionComponent />
    ) : (
      <PlaceholderSection title={placeholderTitles[currentSection] || ""} />
    );
  };

  // Type selection UI is currently display-only; do not block paging on section 2.
  const isSection2Locked = false;

  return (
    <div className="bme_institute_license_page_root">
      <div className="navbarMain new_home_navbar_spacer bme_institute_license_navbar">
        <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
          <div className="nabarHomeMain">
            <div className="navbarHome">
              <NavBarImg />
              <div className="navbarHead">
                <NavBar />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bme_institute_compant_Steps">
        {renderSection()}

        <div className="bme_pagiantion_arrows_contained">
          {currentSection > 1 && (
            <div
              className={`bme_pagiantion_arrows left_arrow ${
                isSection2Locked ? "disabled-arrow" : ""
              }`}
              onClick={() => handleNavigation("prev")}
            >
              <img src={paginate} alt="Previous" />
            </div>
          )}

          <div className="bme_insitution_pagiantion">
            <span>{currentSection}</span>/{totalSections}
          </div>

          {currentSection < totalSections && (
            <div
              className={`bme_pagiantion_arrows ${
                isSection2Locked ? "disabled-arrow" : ""
              }`}
              onClick={() => handleNavigation("next")}
            >
              <img src={paginate} alt="Next" />
            </div>
          )}
        </div>
      </div>
      <DynamicFooter />
    </div>
  );
};

export default BMEInstituteLicense;