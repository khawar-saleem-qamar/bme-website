import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import MainLogo from "../../assets/MainLogo.png";
import "./SplashScreen.css";

const SPLASH_SHOWN_KEY = "bme_splash_shown_this_tab";

const SplashScreen = () => {
  const [isVisible, setIsVisible] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return sessionStorage.getItem(SPLASH_SHOWN_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const splashRef = useRef(null);
  const logoRef = useRef(null);
  const textRef = useRef(null);
  const bmeRef = useRef(null);
  const ssentiaRef = useRef(null);

  useEffect(() => {
    if (!isVisible) return;

    const markShown = () => {
      try {
        sessionStorage.setItem(SPLASH_SHOWN_KEY, "1");
      } catch {
        /* ignore */
      }
    };

    // Safari/iOS can stall GSAP — never leave the overlay up.
    const failSafe = setTimeout(() => {
      markShown();
      setIsVisible(false);
    }, 3000);

    const tl = gsap.timeline();

    gsap.set(logoRef.current, {
      opacity: 0,
      scale: 0.3,
      rotation: -180,
    });

    gsap.set(bmeRef.current, {
      opacity: 0,
      x: -100,
      scale: 0.5,
    });

    gsap.set(ssentiaRef.current, {
      opacity: 0,
      x: 100,
      scale: 0.5,
    });

    // Logo entrance — scales up toward the viewer with an elastic settle
    tl.to(logoRef.current, {
      opacity: 1,
      scale: 1,
      rotation: 0,
      duration: 0.8,
      ease: "elastic.out(1, 0.5)",
    })
      // Animate BME text - slide from left with fade and scale
      .to(
        bmeRef.current,
        {
          opacity: 1,
          x: 0,
          scale: 1,
          duration: 0.6,
          ease: "back.out(1.7)",
        },
        "-=0.4",
      )
      // Animate ssentia text - slide from right with fade and scale
      .to(
        ssentiaRef.current,
        {
          opacity: 1,
          x: 0,
          scale: 1,
          duration: 0.6,
          ease: "back.out(1.7)",
        },
        "-=0.6",
      )
      // Hold for remaining time to make total display 2 seconds
      // Entrance animations complete at ~1s, so hold for 1s to reach 2s total
      .to({}, { duration: 1 })
      // Exit animation — logo comes closer while fading out
      .to(
        [logoRef.current, textRef.current],
        {
          scale: 1.2,
          opacity: 0,
          duration: 0.6,
          ease: "power2.in",
        },
        "-=0.1",
      )
      // Fade out the entire splash screen background
      .to(
        splashRef.current,
        {
          opacity: 0,
          duration: 0.3,
          ease: "power2.in",
          onComplete: () => {
            markShown();
            setIsVisible(false);
          },
        },
        "-=0.3",
      );

    return () => {
      clearTimeout(failSafe);
      tl.kill();
    };
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <div ref={splashRef} className="splash-screen">
      <div className="splash-content">
        <div ref={logoRef} className="splash-logo-wrap">
          <img
            src={MainLogo}
            alt="BMEssentia Logo"
            className="splash-logo"
            width={1300}
            height={1464}
            decoding="async"
            fetchPriority="high"
          />
        </div>
        <div ref={textRef} className="splash-text">
          <span ref={bmeRef} className="splash-text-bme">
            BME
          </span>
          <span ref={ssentiaRef} className="splash-text-ssentia">
            ssentia
          </span>
        </div>
      </div>
    </div>
  );
};

export default SplashScreen;
