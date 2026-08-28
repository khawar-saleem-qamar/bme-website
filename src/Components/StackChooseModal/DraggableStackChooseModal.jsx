import { useCallback, useEffect, useRef, useState } from "react";

const POS_KEY = "stackChooseModalPos";

function readSavedPos() {
  try {
    const raw = sessionStorage.getItem(POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.x === "number" &&
      typeof parsed.y === "number"
    ) {
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function clampToViewport(x, y, width, height) {
  const margin = 8;
  const maxX = Math.max(margin, window.innerWidth - width - margin);
  const maxY = Math.max(margin, window.innerHeight - height - margin);
  return {
    x: Math.min(Math.max(margin, x), maxX),
    y: Math.min(Math.max(margin, y), maxY),
  };
}

/**
 * Makes the stack-choose counter box draggable so it can be moved
 * off content. Position is remembered for the rest of the wizard session.
 */
export default function DraggableStackChooseModal({ children }) {
  const boxRef = useRef(null);
  const dragRef = useRef(null);
  const [pos, setPos] = useState(() => readSavedPos());

  const persist = useCallback((next) => {
    try {
      sessionStorage.setItem(POS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || !pos) return undefined;
    const clamped = clampToViewport(
      pos.x,
      pos.y,
      el.offsetWidth,
      el.offsetHeight,
    );
    if (clamped.x !== pos.x || clamped.y !== pos.y) {
      setPos(clamped);
      persist(clamped);
    }
    return undefined;
  }, [pos, persist]);

  const onPointerDown = (event) => {
    if (event.button != null && event.button !== 0) return;
    if (event.target.closest("button, a, input, textarea, select")) return;
    const el = boxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };
    el.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const el = boxRef.current;
    if (!el) return;
    const next = clampToViewport(
      event.clientX - drag.offsetX,
      event.clientY - drag.offsetY,
      el.offsetWidth,
      el.offsetHeight,
    );
    setPos(next);
  };

  const onPointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    const el = boxRef.current;
    el?.releasePointerCapture?.(event.pointerId);
    if (pos) persist(pos);
  };

  const style = pos
    ? {
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        transform: "none",
      }
    : undefined;

  return (
    <div
      ref={boxRef}
      className={`stack-choose-modal${pos ? " stack-choose-modal--moved" : ""}`}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      role="dialog"
      aria-label="Stack selection progress. Drag to move."
    >
      {children}
    </div>
  );
}
