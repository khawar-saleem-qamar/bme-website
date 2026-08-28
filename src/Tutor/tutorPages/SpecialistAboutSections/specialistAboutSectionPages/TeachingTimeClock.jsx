import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import "./teachingTimeClock.css";

const CLOCK_SIZE = 240;
const CENTER = CLOCK_SIZE / 2;

function parseTime24(value) {
    if (!value || !/^\d{1,2}:\d{2}$/.test(value)) {
        return { hour: 17, minute: 0 };
    }
    const [h, m] = value.split(":").map(Number);
    return {
        hour: Math.min(23, Math.max(0, h)),
        minute: Math.min(59, Math.max(0, m)),
    };
}

function toTime24(hour, minute) {
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatDisplay(hour, minute) {
    const h12 = hour % 12 || 12;
    const suffix = hour >= 12 ? "PM" : "AM";
    return `${h12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function angleFromPointer(clientX, clientY, rect) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    return deg;
}

function snapMinute(deg) {
    return Math.round(deg / 6) % 60;
}

function snapHour12(deg) {
    const raw = Math.round(deg / 30) % 12;
    return raw === 0 ? 12 : raw;
}

function hour12To24(h12, pm) {
    if (pm) return h12 === 12 ? 12 : h12 + 12;
    return h12 === 12 ? 0 : h12;
}

function clampHour24(n) {
    if (Number.isNaN(n)) return null;
    return Math.min(23, Math.max(0, n));
}

function clampMinute(n) {
    if (Number.isNaN(n)) return null;
    return Math.min(59, Math.max(0, n));
}

function digitsOnly(str) {
    return str.replace(/\D/g, "");
}

function ManualTimeInputs({ hour, minute, isPm, onHourChange, onMinuteChange, onTogglePeriod }) {
    const wrapRef = useRef(null);
    const [hourStr, setHourStr] = useState("");
    const [minuteStr, setMinuteStr] = useState("");
    const [time24Str, setTime24Str] = useState("");

    useEffect(() => {
        const h12 = hour % 12 || 12;
        setHourStr(String(h12));
        setMinuteStr(String(minute).padStart(2, "0"));
        setTime24Str(toTime24(hour, minute));
    }, [hour, minute]);

    useEffect(() => {
        const el = wrapRef.current;
        if (!el) return;
        gsap.fromTo(el, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" });
    }, []);

    const commitHour = (raw) => {
        const d = digitsOnly(raw);
        if (!d) {
            setHourStr(String(hour % 12 || 12));
            return;
        }
        let n = parseInt(d, 10);
        if (n > 12) n = 12;
        if (n < 1) n = 1;
        setHourStr(String(n));
        onHourChange(hour12To24(n, isPm));
    };

    const commitMinute = (raw) => {
        const d = digitsOnly(raw);
        if (!d) {
            setMinuteStr(String(minute).padStart(2, "0"));
            return;
        }
        const n = clampMinute(parseInt(d.slice(0, 2), 10));
        if (n === null) return;
        setMinuteStr(String(n).padStart(2, "0"));
        onMinuteChange(n);
    };

    const bump = (field, delta) => {
        if (field === "hour") {
            const h12 = hour % 12 || 12;
            let next = h12 + delta;
            if (next > 12) next = 1;
            if (next < 1) next = 12;
            setHourStr(String(next));
            onHourChange(hour12To24(next, isPm));
            return;
        }
        let next = minute + delta;
        if (next > 59) next = 0;
        if (next < 0) next = 59;
        setMinuteStr(String(next).padStart(2, "0"));
        onMinuteChange(next);
    };

    return (
        <div className="teachingTimeClockManual" ref={wrapRef}>
            <p className="teachingTimeClockManualLead">Type your time below (12-hour)</p>
            <div className="teachingTimeClockManualRow">
                <div className="teachingTimeClockManualField">
                    <label htmlFor="teachingClockHour">Hour</label>
                    <div className="teachingTimeClockManualInputWrap">
                        <button
                            type="button"
                            className="teachingTimeClockManualStep"
                            onClick={() => bump("hour", -1)}
                            aria-label="Decrease hour"
                        >
                            −
                        </button>
                        <input
                            id="teachingClockHour"
                            type="text"
                            inputMode="numeric"
                            className="teachingTimeClockManualInput"
                            value={hourStr}
                            maxLength={2}
                            onChange={(e) => setHourStr(digitsOnly(e.target.value).slice(0, 2))}
                            onBlur={(e) => commitHour(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && commitHour(e.currentTarget.value)}
                            aria-label="Hour 1 to 12"
                        />
                        <button
                            type="button"
                            className="teachingTimeClockManualStep"
                            onClick={() => bump("hour", 1)}
                            aria-label="Increase hour"
                        >
                            +
                        </button>
                    </div>
                </div>

                <span className="teachingTimeClockManualColon">:</span>

                <div className="teachingTimeClockManualField">
                    <label htmlFor="teachingClockMinute">Minute</label>
                    <div className="teachingTimeClockManualInputWrap">
                        <button
                            type="button"
                            className="teachingTimeClockManualStep"
                            onClick={() => bump("minute", -1)}
                            aria-label="Decrease minute"
                        >
                            −
                        </button>
                        <input
                            id="teachingClockMinute"
                            type="text"
                            inputMode="numeric"
                            className="teachingTimeClockManualInput"
                            value={minuteStr}
                            maxLength={2}
                            onChange={(e) => setMinuteStr(digitsOnly(e.target.value).slice(0, 2))}
                            onBlur={(e) => commitMinute(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && commitMinute(e.currentTarget.value)}
                            aria-label="Minute 0 to 59"
                        />
                        <button
                            type="button"
                            className="teachingTimeClockManualStep"
                            onClick={() => bump("minute", 1)}
                            aria-label="Increase minute"
                        >
                            +
                        </button>
                    </div>
                </div>

                <button
                    type="button"
                    className={`teachingTimeClockPeriodBtn teachingTimeClockManualPeriod ${isPm ? "pm" : "am"}`}
                    onClick={onTogglePeriod}
                >
                    {isPm ? "PM" : "AM"}
                </button>
            </div>

            <div className="teachingTimeClockManual24Row">
                <label htmlFor="teachingClock24">Or 24h (UTC)</label>
                <input
                    id="teachingClock24"
                    type="text"
                    inputMode="numeric"
                    className="teachingTimeClockManual24Input"
                    placeholder="17:30"
                    value={time24Str}
                    onChange={(e) => setTime24Str(e.target.value)}
                    onBlur={(e) => {
                        const match = e.target.value.trim().match(/^(\d{1,2}):(\d{2})$/);
                        if (!match) {
                            setTime24Str(toTime24(hour, minute));
                            return;
                        }
                        const h = clampHour24(parseInt(match[1], 10));
                        const m = clampMinute(parseInt(match[2], 10));
                        if (h !== null && m !== null) {
                            onHourChange(h);
                            onMinuteChange(m);
                            setTime24Str(toTime24(h, m));
                        } else {
                            setTime24Str(toTime24(hour, minute));
                        }
                    }}
                    onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        e.currentTarget.blur();
                    }}
                    aria-label="24-hour time HH colon MM"
                />
            </div>
        </div>
    );
}

export default function TeachingTimeClock({
    isOpen,
    value,
    title = "Set time",
    onClose,
    onConfirm,
}) {
    const overlayRef = useRef(null);
    const panelRef = useRef(null);
    const faceRef = useRef(null);
    const hourHandRef = useRef(null);
    const minuteHandRef = useRef(null);
    const glowRef = useRef(null);
    const digitalRef = useRef(null);
    const orbitRef = useRef(null);
    const clockPanelRef = useRef(null);
    const manualPanelRef = useRef(null);
    const dragRef = useRef({ active: false, mode: "minute" });

    const [hour, setHour] = useState(17);
    const [minute, setMinute] = useState(0);
    const [activeMode, setActiveMode] = useState("minute");
    const [entryMethod, setEntryMethod] = useState("clock");

    const isPm = hour >= 12;

    const syncHands = useCallback((h, m, animate = true) => {
        const hourDeg = (h % 12) * 30 + m * 0.5;
        const minuteDeg = m * 6;
        [
            { el: hourHandRef.current, deg: hourDeg },
            { el: minuteHandRef.current, deg: minuteDeg },
        ].forEach(({ el, deg }) => {
            if (!el) return;
            if (animate) {
                gsap.to(el, {
                    rotation: deg,
                    duration: 0.45,
                    ease: "back.out(1.4)",
                    transformOrigin: "50% 100%",
                });
            } else {
                gsap.set(el, {
                    rotation: deg,
                    transformOrigin: "50% 100%",
                });
            }
        });
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        const p = parseTime24(value);
        setHour(p.hour);
        setMinute(p.minute);
        setActiveMode("minute");
        setEntryMethod("clock");
    }, [isOpen, value]);

    useEffect(() => {
        if (!isOpen) return;
        syncHands(hour, minute, false);
    }, [isOpen, syncHands]);

    useEffect(() => {
        if (!isOpen) return;
        syncHands(hour, minute, true);
    }, [hour, minute, isOpen, syncHands]);

    useEffect(() => {
        if (!isOpen) return undefined;

        const overlay = overlayRef.current;
        const panel = panelRef.current;
        const glow = glowRef.current;
        const digital = digitalRef.current;

        const ctx = gsap.context(() => {
            gsap.set(panel, { scale: 0.72, opacity: 0, rotation: -8 });
            gsap.set(glow, { scale: 0.5, opacity: 0 });
            gsap.set(digital, { y: -12, opacity: 0 });

            gsap
                .timeline({ defaults: { ease: "power3.out" } })
                .to(overlay, { opacity: 1, duration: 0.35 }, 0)
                .to(
                    glow,
                    { scale: 1, opacity: 0.55, duration: 0.7, ease: "power2.out" },
                    0.05,
                )
                .to(
                    panel,
                    {
                        scale: 1,
                        opacity: 1,
                        rotation: 0,
                        duration: 0.55,
                        ease: "back.out(1.6)",
                    },
                    0.08,
                )
                .to(digital, { y: 0, opacity: 1, duration: 0.4 }, 0.2);

            gsap.fromTo(
                faceRef.current,
                { scale: 0.85, opacity: 0 },
                {
                    scale: 1,
                    opacity: 1,
                    duration: 0.5,
                    ease: "back.out(1.5)",
                    delay: 0.15,
                },
            );

            if (orbitRef.current) {
                gsap.to(orbitRef.current, {
                    rotation: 360,
                    duration: 24,
                    ease: "none",
                    repeat: -1,
                    transformOrigin: "50% 50%",
                });
            }
        });

        return () => ctx.revert();
    }, [isOpen]);

    useEffect(() => {
        if (!digitalRef.current || !isOpen) return;
        gsap.fromTo(
            digitalRef.current,
            { scale: 0.92 },
            { scale: 1, duration: 0.35, ease: "power2.out" },
        );
    }, [hour, minute, isOpen]);

    const handlePointerDown = (mode) => (e) => {
        e.preventDefault();
        dragRef.current = { active: true, mode };
        setActiveMode(mode);
        faceRef.current?.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = useCallback(
        (e) => {
            if (!dragRef.current.active || !faceRef.current) return;
            const rect = faceRef.current.getBoundingClientRect();
            const deg = angleFromPointer(e.clientX, e.clientY, rect);
            const mode = dragRef.current.mode;
            const pm = hour >= 12;

            if (mode === "minute") {
                setMinute(snapMinute(deg));
            } else {
                setHour(hour12To24(snapHour12(deg), pm));
            }
        },
        [hour],
    );

    const handlePointerUp = useCallback(() => {
        dragRef.current.active = false;
    }, []);

    const togglePeriod = () => {
        setHour((h) => (h >= 12 ? h - 12 : h + 12));
    };

    const switchEntryMethod = (method) => {
        if (method === entryMethod) return;
        setEntryMethod(method);
    };

    useEffect(() => {
        if (!isOpen) return;
        const el = entryMethod === "clock" ? clockPanelRef.current : manualPanelRef.current;
        if (!el) return;
        gsap.fromTo(el, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" });
    }, [entryMethod, isOpen]);

    const handleConfirm = () => {
        const panel = panelRef.current;
        if (panel) {
            gsap.to(panel, {
                scale: 0.95,
                duration: 0.12,
                yoyo: true,
                repeat: 1,
                ease: "power2.inOut",
                onComplete: () => onConfirm?.(toTime24(hour, minute)),
            });
        } else {
            onConfirm?.(toTime24(hour, minute));
        }
    };

    const handleClose = () => {
        const panel = panelRef.current;
        const overlay = overlayRef.current;
        if (!panel || !overlay) {
            onClose?.();
            return;
        }
        gsap
            .timeline({ onComplete: () => onClose?.() })
            .to(panel, {
                scale: 0.8,
                opacity: 0,
                rotation: 6,
                duration: 0.28,
                ease: "power2.in",
            })
            .to(overlay, { opacity: 0, duration: 0.22 }, "-=0.12");
    };

    if (!isOpen) return null;

    const tickMarks = Array.from({ length: 12 }, (_, i) => {
        const deg = i * 30;
        const rad = ((deg - 90) * Math.PI) / 180;
        const outer = CENTER - 14;
        const inner = CENTER - 26;
        const x1 = CENTER + Math.cos(rad) * inner;
        const y1 = CENTER + Math.sin(rad) * inner;
        const x2 = CENTER + Math.cos(rad) * outer;
        const y2 = CENTER + Math.sin(rad) * outer;
        const nx = CENTER + Math.cos(rad) * (CENTER - 38);
        const ny = CENTER + Math.sin(rad) * (CENTER - 38);
        const num = i === 0 ? 12 : i;
        return { x1, y1, x2, y2, nx, ny, num, key: i };
    });

    return createPortal(
        <div
            className="teachingTimeClockOverlay"
            ref={overlayRef}
            onClick={handleClose}
            role="presentation"
        >
            <div
                className="teachingTimeClockPanel"
                ref={panelRef}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label={title}
            >
                <div className="teachingTimeClockGlow" ref={glowRef} aria-hidden />
                <h3 className="teachingTimeClockTitle">{title}</h3>

                <div className="teachingTimeClockDigital" ref={digitalRef}>
                    <span className="teachingTimeClockDigitalMain">{formatDisplay(hour, minute)}</span>
                    <span className="teachingTimeClockDigital24">{toTime24(hour, minute)} UTC</span>
                </div>

                <div className="teachingTimeClockMethodTabs">
                    <button
                        type="button"
                        className={`teachingTimeClockMethodTab ${entryMethod === "clock" ? "active" : ""}`}
                        onClick={() => switchEntryMethod("clock")}
                    >
                        Clock
                    </button>
                    <button
                        type="button"
                        className={`teachingTimeClockMethodTab ${entryMethod === "manual" ? "active" : ""}`}
                        onClick={() => switchEntryMethod("manual")}
                    >
                        Type manually
                    </button>
                </div>

                <div className="teachingTimeClockEntryBody">
                {entryMethod === "clock" ? (
                <div ref={clockPanelRef} className="teachingTimeClockEntryPanel">
                <div className="teachingTimeClockModeRow">
                    <button
                        type="button"
                        className={`teachingTimeClockModeBtn ${activeMode === "hour" ? "active" : ""}`}
                        onClick={() => setActiveMode("hour")}
                    >
                        Hour
                    </button>
                    <button
                        type="button"
                        className={`teachingTimeClockModeBtn ${activeMode === "minute" ? "active" : ""}`}
                        onClick={() => setActiveMode("minute")}
                    >
                        Minute
                    </button>
                    <button
                        type="button"
                        className={`teachingTimeClockPeriodBtn ${isPm ? "pm" : "am"}`}
                        onClick={togglePeriod}
                    >
                        {isPm ? "PM" : "AM"}
                    </button>
                </div>

                <div
                    className="teachingTimeClockFaceWrap"
                    ref={faceRef}
                    onPointerDown={(e) => {
                        if (e.target.closest(".teachingTimeClockHand")) return;
                        handlePointerDown(activeMode)(e);
                    }}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                >
                    <div className="teachingTimeClockOrbit" ref={orbitRef} aria-hidden />
                    <svg
                        className="teachingTimeClockFace"
                        viewBox={`0 0 ${CLOCK_SIZE} ${CLOCK_SIZE}`}
                        width={CLOCK_SIZE}
                        height={CLOCK_SIZE}
                        aria-hidden
                    >
                        <defs>
                            <linearGradient id="teachingClockRing" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#5ce1e6" />
                                <stop offset="55%" stopColor="var(--secondColor)" />
                                <stop offset="100%" stopColor="#8a098a" />
                            </linearGradient>
                            <filter id="teachingClockGlow">
                                <feGaussianBlur stdDeviation="3" result="blur" />
                                <feMerge>
                                    <feMergeNode in="blur" />
                                    <feMergeNode in="SourceGraphic" />
                                </feMerge>
                            </filter>
                        </defs>
                        <circle
                            cx={CENTER}
                            cy={CENTER}
                            r={CENTER - 8}
                            className="teachingTimeClockFaceBg"
                        />
                        <circle
                            cx={CENTER}
                            cy={CENTER}
                            r={CENTER - 8}
                            className="teachingTimeClockFaceRing"
                            fill="none"
                            stroke="url(#teachingClockRing)"
                            strokeWidth="4"
                        />
                        {tickMarks.map(({ x1, y1, x2, y2, nx, ny, num, key }) => (
                            <g key={key}>
                                <line
                                    x1={x1}
                                    y1={y1}
                                    x2={x2}
                                    y2={y2}
                                    className="teachingTimeClockTick"
                                />
                                <text
                                    x={nx}
                                    y={ny}
                                    className="teachingTimeClockNum"
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                >
                                    {num}
                                </text>
                            </g>
                        ))}
                        <circle cx={CENTER} cy={CENTER} r="5" className="teachingTimeClockHub" />
                    </svg>

                    <div className="teachingTimeClockHands" aria-hidden>
                        <div
                            ref={hourHandRef}
                            className={`teachingTimeClockHand hour ${activeMode === "hour" ? "active" : ""}`}
                            onPointerDown={handlePointerDown("hour")}
                        >
                            <span className="teachingTimeClockHandBar" />
                            <span className="teachingTimeClockHandKnob" />
                        </div>
                        <div
                            ref={minuteHandRef}
                            className={`teachingTimeClockHand minute ${activeMode === "minute" ? "active" : ""}`}
                            onPointerDown={handlePointerDown("minute")}
                        >
                            <span className="teachingTimeClockHandBar" />
                            <span className="teachingTimeClockHandKnob" />
                        </div>
                    </div>
                </div>

                <p className="teachingTimeClockHint">
                    Drag the {activeMode === "hour" ? "hour" : "minute"} hand — or tap the face to set{" "}
                    {activeMode}.
                </p>
                </div>
                ) : (
                <div ref={manualPanelRef} className="teachingTimeClockEntryPanel">
                    <ManualTimeInputs
                        hour={hour}
                        minute={minute}
                        isPm={isPm}
                        onHourChange={setHour}
                        onMinuteChange={setMinute}
                        onTogglePeriod={togglePeriod}
                    />
                    <p className="teachingTimeClockHint">
                        Enter hour (1–12), minute (0–59), or type 24h as HH:MM.
                    </p>
                </div>
                )}
                </div>

                <div className="teachingTimeClockActions">
                    <button type="button" className="teachingTimeClockCancel" onClick={handleClose}>
                        Cancel
                    </button>
                    <button type="button" className="teachingTimeClockConfirm" onClick={handleConfirm}>
                        Set time
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
}
