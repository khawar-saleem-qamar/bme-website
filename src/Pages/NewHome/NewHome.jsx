import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import NewFirstSection from "../../Components/NewHome/NewFirstSection/NewFirstSection";
import "../Home/home.css";
import "./new.css";
import NewSecondSection from "../../Components/NewHome/NewSecondSection/NewSecondSection";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import Problem from "../../Components/NewHome/ProblemFace/problem";
import NewThirdSection from "../../Components/NewHome/NewThirdSection/NewThirdSection";
import NewFifthSection from "../../Components/NewHome/NewFifthSection/NewFifthSection";
import NewSixSection from "../../Components/NewHome/NewSixSection/NewSixSection";
import MedicalDeviceSix from "../../Components/NewHome/MedicalDeviceSix/MedicalDeviceSix";
import FullyIntegratedA from "../../Components/NewHome/FullyIntegratedA/FullyIntegratedA";
import FullyIntegratedB from "../../Components/NewHome/FullyIntegratedB/FullyIntegratedB";
import CognitiveOperating from "../../Components/NewHome/CognitiveOperating/CognitiveOperating";
import LearningIllustrate from "../../Components/NewHome/LearningIllustrate/LearningIllustrate";
import BmeExperience from "../../Components/NewHome/bmeexperience/bmeexperience";
import LearnStackSystem from "../../B2B/LearnStackSystem/LearnStackSystem";
import BusinessMasterySeries from "../../Components/NewHome/BusinessMasterySeries/BusinessMasterySeries";
import InstitutionalWhy from "../../Components/NewHome/InstitutionalWhy/InstitutionalWhy";
import ControlLearningSection from "../../Components/NewHome/ControlLearningSection/ControlLearningSection";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import DontCareSection from "../../Components/NewHome/DontCareSection/DontCareSection";
import BmessenceSeriesInlineSection from "../../Components/NewHome/DontCareSection/BmessenceSeriesInlineSection";
import ConnectCollaborate from "../../Components/NewHome/ConnectCollaborate/ConnectCollaborate";
import WhatGain from "../../Components/NewHome/WhatGain/WhatGain";
import EducationInfra from "../../Components/NewHome/EducationInfra/EducationInfra";
import NewFourthSection from "../../Components/NewHome/NewFourthSection/NewFourthSection";
import NewFaqs from "../../Components/NewHome/NewFaqs/NewFaqs";
import FieldComplete from "../../Components/NewHome/FieldComplete/FieldComplete";
import PaymentSlider from "../../Components/NewHome/PayemetSlider/PaymentSlider";
import ChooseWhichOption from "../../Components/NewHome/ChooseWhichOption/ChooseWhichOption";
import LicenseTwotypes from "../../Components/NewHome/LicenseTwoTypes/LicenseTwotypes";
import NewAISection from "../../Components/NewHome/newAISection/newAISection";
import { useLocation } from "react-router-dom";
import { useVisitorTracking } from "../../hooks/useVisitorTracking";
import { gsap } from "gsap";
import TasteReturnFab from "../../Components/TasteReturnFab/TasteReturnFab";

gsap.registerPlugin(ScrollTrigger);

// Avoid resize-driven ScrollTrigger thrash on mobile URL bars / soft keyboards.
ScrollTrigger.config({ ignoreMobileResize: true });

// Offset so a scrolled-to section is not hidden behind the fixed navbar.
const NAVBAR_SCROLL_OFFSET = 110;

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    if (hash) {
      const id = hash.replace("#", "");
      // Sections render heavy content and animate in, so retry until found.
      let attempts = 0;
      const scrollToSection = () => {
        const el = document.getElementById(id);
        if (el) {
          const top =
            el.getBoundingClientRect().top +
            window.scrollY -
            NAVBAR_SCROLL_OFFSET;
          window.scrollTo({ top, left: 0, behavior: "auto" });
          return;
        }
        if (attempts < 25) {
          attempts += 1;
          setTimeout(scrollToSection, 120);
        }
      };
      scrollToSection();
      return undefined;
    }

    // Instant jump — smooth scroll from a previous page offset freezes hero GSAP.
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    return undefined;
  }, [pathname, hash]);

  return null;
}

const NewHome = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const pageRef = useRef(null);

  useVisitorTracking({ trackLandingClicks: true });

  useEffect(() => {
    const handleScroll = () =>
      setIsScrolled(
        (window.scrollY ||
          window.pageYOffset ||
          document.documentElement.scrollTop ||
          0) > 8,
      );
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Keep document as the only vertical scroller; avoid nested scroll fighting.
  useEffect(() => {
    const prevRestoration = window.history.scrollRestoration;
    try {
      window.history.scrollRestoration = "manual";
    } catch {
      /* ignore */
    }
    document.documentElement.classList.add("new-home-active");
    document.body.classList.add("new-home-active");
    window.scrollTo(0, 0);
    return () => {
      document.documentElement.classList.remove("new-home-active");
      document.body.classList.remove("new-home-active");
      try {
        if (prevRestoration) window.history.scrollRestoration = prevRestoration;
      } catch {
        /* ignore */
      }
    };
  }, []);

  useLayoutEffect(() => {
    const pageEl = pageRef.current;
    if (!pageEl) return undefined;

    // Do NOT animate whole sections (y/transform) here — that fights native scroll
    // and feels like the page is sticking. Section-level GSAP handles reveals.
    // Also do not refresh ScrollTrigger after the visitor has started scrolling —
    // image-load refreshes were snapping the page back to the top for ~3s.

    let refreshRaf = 0;
    const refreshTriggers = () => {
      const y =
        window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        0;
      if (y > 8) return;
      cancelAnimationFrame(refreshRaf);
      refreshRaf = requestAnimationFrame(() => ScrollTrigger.refresh());
    };

    const handleLoad = () => refreshTriggers();
    window.addEventListener("load", handleLoad);

    const images = pageEl.querySelectorAll("img");
    images.forEach((img) => {
      if (!img.complete) img.addEventListener("load", refreshTriggers, { once: true });
    });

    refreshTriggers();

    return () => {
      window.removeEventListener("load", handleLoad);
      cancelAnimationFrame(refreshRaf);
      images.forEach((img) => img.removeEventListener("load", refreshTriggers));
    };
  }, []);

  return (
    <>
    <ScrollToTop />
      <div className="navbarMain new_home_navbar_spacer">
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
      <div className="new_home_page_main ">
        <div className=" new_home_page " ref={pageRef} data-landing-track-root>
          <NewFirstSection />
          <NewSecondSection />
          <Problem />
          <NewThirdSection />
          <NewFourthSection />
          <NewFifthSection />
          <NewSixSection />
          <MedicalDeviceSix />
          <FullyIntegratedA />
          <FullyIntegratedB />
          <CognitiveOperating />
          <BmessenceSeriesInlineSection />
          <LearningIllustrate />
          <NewAISection />
          <BmeExperience />
          <LearnStackSystem disableScale />
          <ChooseWhichOption />
          <BusinessMasterySeries />
          <DontCareSection />
          <ConnectCollaborate />
          <WhatGain />
          <EducationInfra />
          <LicenseTwotypes />
          <InstitutionalWhy />
          <PaymentSlider />
          <FieldComplete />
          <ControlLearningSection />
          {/* <NewFaqs /> */}
        </div>
      </div>
      <NewHomeFooter />
      <TasteReturnFab />
    </>
  );
};

export default NewHome;
