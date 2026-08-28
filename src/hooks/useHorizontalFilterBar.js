import { useEffect, useRef } from "react";

const DRAG_THRESHOLD_PX = 6;

/**
 * Horizontal filter pill row: wheel + grab-drag on desktop; native touch scroll on mobile.
 * Touch handlers are intentionally omitted so chip taps stay reliable on iOS/Android.
 */
export function useHorizontalFilterBar(deps = []) {
  const ref = useRef(null);
  const dragState = useRef({
    active: false,
    moved: false,
    startX: 0,
    scrollLeft: 0,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const canScroll = () => el.scrollWidth > el.clientWidth + 1;

    const onWheel = (e) => {
      if (!canScroll()) return;
      const delta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (delta === 0) return;
      el.scrollLeft += delta;
      e.preventDefault();
    };

    const onPointerDown = (e) => {
      if (e.pointerType === "touch") return;
      if (!canScroll()) return;
      dragState.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        scrollLeft: el.scrollLeft,
      };
    };

    const onPointerMove = (e) => {
      const state = dragState.current;
      if (!state.active || e.pointerType === "touch") return;
      const dx = e.clientX - state.startX;
      if (!state.moved && Math.abs(dx) < DRAG_THRESHOLD_PX) return;
      if (!state.moved) {
        state.moved = true;
        el.classList.add("is-dragging");
      }
      el.scrollLeft = state.scrollLeft - dx;
      e.preventDefault();
    };

    const endDrag = () => {
      if (!dragState.current.active) return;
      dragState.current.active = false;
      el.classList.remove("is-dragging");
    };

    const onClickCapture = (e) => {
      if (dragState.current.moved) {
        e.preventDefault();
        e.stopPropagation();
        dragState.current.moved = false;
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    el.addEventListener("click", onClickCapture, true);

    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      el.removeEventListener("click", onClickCapture, true);
      el.classList.remove("is-dragging");
    };
  }, deps);

  return ref;
}
