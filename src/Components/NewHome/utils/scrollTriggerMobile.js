const MOBILE_HOME_MQ = "(max-width: 768px)";

export function isMobileHomeViewport() {
  return window.matchMedia(MOBILE_HOME_MQ).matches;
}

/**
 * Desktop keeps percentage-based starts; mobile fires as content enters the viewport
 * so tall stacked sections do not stay hidden until the user scrolls far down.
 */
export function homeScrollTrigger(trigger, desktopStart = "top 78%") {
  return {
    trigger,
    start: isMobileHomeViewport() ? "top bottom-=40" : desktopStart,
    // once-like: never reverse/resume while the user keeps scrolling
    toggleActions: "play none none none",
    once: true,
  };
}

export function homeSectionScrollTrigger(desktopStart = "top 80%") {
  return isMobileHomeViewport() ? "top bottom-=32" : desktopStart;
}
