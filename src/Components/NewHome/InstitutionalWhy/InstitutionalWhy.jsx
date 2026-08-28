import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { httpsCallable } from "firebase/functions";
import { functions } from "../../../firebase";
import "./InstitutionalWhy.css";
import { homeScrollTrigger } from "../utils/scrollTriggerMobile";

gsap.registerPlugin(ScrollTrigger);

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOUR_OPTIONS = Array.from({ length: 12 }, (_, idx) =>
  String(idx + 1).padStart(2, "0")
);
const MINUTE_OPTIONS = ["00", "15", "30", "45"];
const PERIOD_OPTIONS = ["AM", "PM"];

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildCalendarMatrix(cursorDate) {
  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const leading = first.getDay();
  const days = [];
  for (let i = 0; i < leading; i += 1) {
    days.push(null);
  }
  for (let day = 1; day <= last.getDate(); day += 1) {
    days.push(new Date(year, month, day));
  }
  while (days.length % 7 !== 0) {
    days.push(null);
  }
  return days;
}

function isBeforeCurrentMonth(date) {
  const now = new Date();
  return (
    date.getFullYear() < now.getFullYear() ||
    (date.getFullYear() === now.getFullYear() && date.getMonth() < now.getMonth())
  );
}

function isValidDemoEmail(email) {
  const value = String(email || "").trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(value)) return false;

  const parts = value.split("@");
  if (parts.length !== 2) return false;
  const domain = parts[1];
  const blockedTypos = new Set([
    "gmal.com",
    "gmial.com",
    "gmail.co",
    "gmail.con",
    "gnail.com",
    "gmai.com",
  ]);
  return !blockedTypos.has(domain);
}

export default function InstitutionalWhy() {
  const sectionRef = useRef(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [monthCursor, setMonthCursor] = useState(() => new Date());
  const [formData, setFormData] = useState({
    selectedDate: "",
    selectedTime: "09:00 AM",
    description: "",
    email: "",
    phone: "",
  });
  const [customTime, setCustomTime] = useState({
    hour: "09",
    minute: "00",
    period: "AM",
  });
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const todayKey = toDateKey(new Date());

  const monthLabel = useMemo(
    () =>
      monthCursor.toLocaleString("en-US", {
        month: "long",
        year: "numeric",
      }),
    [monthCursor]
  );

  const monthDays = useMemo(() => buildCalendarMatrix(monthCursor), [monthCursor]);
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () => Array.from({ length: 6 }, (_, idx) => currentYear + idx),
    [currentYear]
  );
  const canGoPrevMonth = !isBeforeCurrentMonth(
    new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1)
  );

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const hoverAbort = new AbortController();

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) return;

      const easeOut = "power3.out";
      const easeSnap = "power2.out";

      gsap.from(".institutional-why__title", {
        scrollTrigger: homeScrollTrigger(".institutional-why__title", "top 78%"),
        autoAlpha: 0,
        y: 46,
        duration: 0.95,
        ease: easeOut,
      });

      gsap
        .timeline({
          scrollTrigger: homeScrollTrigger(".institutional-why__panel", "top 74%"),
        })
        .from(".institutional-why__panel", {
          autoAlpha: 0,
          y: 40,
          scale: 0.98,
          duration: 0.75,
          ease: easeOut,
        })
        .from(
          ".institutional-why__item",
          {
            autoAlpha: 0,
            y: 44,
            scale: 0.94,
            duration: 0.68,
            stagger: { each: 0.09, from: "center" },
            ease: easeOut,
          },
          "-=0.42"
        );

      gsap
        .timeline({
          scrollTrigger: homeScrollTrigger(
            ".institutional-why__cta-block",
            "top 82%",
          ),
        })
        .from(".institutional-why__cta-block h3", {
          autoAlpha: 0,
          y: 32,
          duration: 0.8,
          ease: easeOut,
        })
        .from(
          ".institutional-why__cta-block p",
          {
            autoAlpha: 0,
            y: 22,
            duration: 0.7,
            ease: easeSnap,
          },
          "-=0.4"
        )
        .fromTo(
          ".institutional-why__cta",
          { autoAlpha: 0, scale: 0.88 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.56,
            ease: "back.out(1.45)",
          },
          "-=0.32"
        )
        .from(
          ".institutional-why__note",
          {
            autoAlpha: 0,
            y: 14,
            duration: 0.62,
            ease: easeSnap,
          },
          "-=0.28"
        );

      const { signal } = hoverAbort;
      section
        .querySelectorAll(".institutional-why__item")
        .forEach((item) => {
          const enter = () => {
            gsap.to(item, {
              autoAlpha: 1,
              y: 0,
              scale: 1.02,
              duration: 0.4,
              ease: "power2.out",
              overwrite: "auto",
            });
          };
          const leave = () => {
            gsap.to(item, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.48,
              ease: "power3.out",
              overwrite: "auto",
            });
          };
          item.addEventListener("mouseenter", enter, { signal });
          item.addEventListener("mouseleave", leave, { signal });
        });
    }, section);

    return () => {
      hoverAbort.abort();
      ctx.revert();
    };
  }, []);

  const handleOpenModal = () => {
    setSubmitError("");
    setSubmitSuccess("");
    setMonthCursor(new Date());
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSubmitError("");
    setSubmitSuccess("");
  };

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitSuccess("");

    if (
      !formData.selectedDate ||
      !formData.selectedTime ||
      !formData.description.trim() ||
      !formData.email.trim() ||
      !formData.phone.trim()
    ) {
      setSubmitError("Please fill all fields.");
      return;
    }

    if (!isValidDemoEmail(formData.email)) {
      setSubmitError("Please provide an accurate email address.");
      return;
    }

    // Keep date selection accurate: do not allow past-day submission.
    const selectedDateObj = new Date(`${formData.selectedDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (selectedDateObj < today) {
      setSubmitError("Please choose today or a future date.");
      return;
    }

    setIsSubmitting(true);
    try {
      const submitDemoCall = httpsCallable(functions, "submitDemoCall");
      await submitDemoCall({
        selectedDate: formData.selectedDate,
        selectedTime: formData.selectedTime,
        description: formData.description.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        userId: localStorage.getItem("uid") || null,
      });
      setSubmitSuccess("Demo call request sent successfully.");
      setFormData({
        selectedDate: "",
        selectedTime: "09:00 AM",
        description: "",
        email: "",
        phone: "",
      });
      setCustomTime({
        hour: "09",
        minute: "00",
        period: "AM",
      });
      setIsModalOpen(false);
    } catch (error) {
      const errCode = error?.code || "";
      if (errCode.includes("already-exists")) {
        const backendMessage =
          error?.message
            ?.replace(/^already-exists:\s*/i, "")
            .trim() || "You already sent a demo call request.";
        setSubmitError(backendMessage);
      } else {
        setSubmitError(
          error?.message || "Failed to send request. Please try again."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <section ref={sectionRef} className="institutional-why">
        <div className="institutional-why__inner">
          <h2 className="institutional-why__title">
            Why <span>Leading Institutions</span> Choose BMEssentia<span>?</span>
          </h2>

          <div className="institutional-why__panel">
            <div className="institutional-why__grid">
              <div className="institutional-why__item">
                <div className="institutional-why__icon" aria-hidden="true">📊</div>
                <h3>Measurable Outcomes</h3>
                <p>
                  Track completion rates, time-on-platform, quiz performance, and learning
                  progression across all users with exportable analytics.
                </p>
              </div>

              <div className="institutional-why__item">
                <div className="institutional-why__icon" aria-hidden="true">🎯</div>
                <h3>Standardized Training</h3>
                <p>
                  Ensure every engineer learns from the same structured system, eliminate knowledge
                  gaps and inconsistent onboarding.
                </p>
              </div>

              <div className="institutional-why__item">
                <div className="institutional-why__icon" aria-hidden="true">⚡</div>
                <h3>Faster Onboarding</h3>
                <p>
                  Reduce new hire ramp-up time by 40-60% with structured device knowledge and
                  cognitive protocols.
                </p>
              </div>

              <div className="institutional-why__item">
                <div className="institutional-why__icon" aria-hidden="true">🏆</div>
                <h3>Compliance Ready</h3>
                <p>
                  Generate branded certificates and exportable training records for regulatory
                  compliance and accreditation.
                </p>
              </div>

              <div className="institutional-why__item">
                <div className="institutional-why__icon" aria-hidden="true">💰</div>
                <h3>Cost Effective</h3>
                <p>
                  Replace expensive external training programs with comprehensive in-house
                  education infrastructure.
                </p>
              </div>

              <div className="institutional-why__item">
                <div className="institutional-why__icon" aria-hidden="true">🔄</div>
                <h3>Always Current</h3>
                <p>
                  Content updates automatically. No outdated materials. Stay current with latest
                  devices and clinical practices.
                </p>
              </div>
            </div>
          </div>

          <div className="institutional-why__cta-block">
            <h3>
              Ready to Discuss <span>Institutional Licensing</span>?
            </h3>
            <p>
              Contact our institutional team for custom pricing, demo access, and implementation
              planning.
            </p>
            <button
              type="button"
              className="institutional-why__cta"
              onClick={handleOpenModal}
            >
              Book Your 15-Minute Demo Call
            </button>
            <div className="institutional-why__note">
              Live walkthrough of the platform <span>.</span> Discuss your program needs <span>.</span> Get custom pricing,
              All in 15 minutes
            </div>
          </div>
        </div>
      </section>

      {isModalOpen ? (
        <div className="demo-call-modal__overlay" onClick={handleCloseModal}>
          <div
            className="demo-call-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="demo-call-modal__close"
              onClick={handleCloseModal}
              aria-label="Close"
            >
              x
            </button>
            <h3 className="demo-call-modal__title">
              Book Your <span>15-Minute Demo</span> Call
            </h3>
            <p className="demo-call-modal__subtitle">
              Select a date, time, and share your requirements.
            </p>

            <form className="demo-call-modal__form" onSubmit={handleSubmit}>
              <div className="demo-call-modal__calendar">
                <div className="demo-call-modal__calendar-header">
                  <button
                    type="button"
                    disabled={!canGoPrevMonth}
                    onClick={() =>
                      setMonthCursor(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                      )
                    }
                  >
                    {"<"}
                  </button>
                  <span>{monthLabel}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setMonthCursor(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                      )
                    }
                  >
                    {">"}
                  </button>
                </div>
                <div className="demo-call-modal__calendar-pickers">
                  <select
                    value={monthCursor.getMonth()}
                    onChange={(e) => {
                      const month = Number(e.target.value);
                      const next = new Date(monthCursor.getFullYear(), month, 1);
                      if (!isBeforeCurrentMonth(next)) {
                        setMonthCursor(next);
                      }
                    }}
                  >
                    {Array.from({ length: 12 }, (_, idx) => (
                      <option key={idx} value={idx}>
                        {new Date(2000, idx, 1).toLocaleString("en-US", {
                          month: "long",
                        })}
                      </option>
                    ))}
                  </select>
                  <select
                    value={monthCursor.getFullYear()}
                    onChange={(e) => {
                      const year = Number(e.target.value);
                      const next = new Date(year, monthCursor.getMonth(), 1);
                      if (!isBeforeCurrentMonth(next)) {
                        setMonthCursor(next);
                      }
                    }}
                  >
                    {yearOptions.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="demo-call-modal__weekdays">
                  {WEEK_DAYS.map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
                <div className="demo-call-modal__days">
                  {monthDays.map((dateObj, idx) => {
                    if (!dateObj) {
                      return <span key={`blank-${idx}`} className="is-empty" />;
                    }
                    const key = toDateKey(dateObj);
                    const isPast = key < todayKey;
                    const isSelected = key === formData.selectedDate;
                    return (
                      <button
                        type="button"
                        key={key}
                        disabled={isPast}
                        className={isSelected ? "is-selected" : ""}
                        onClick={() => handleFieldChange("selectedDate", key)}
                      >
                        {dateObj.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="demo-call-modal__custom-time">
                <label>Select custom time</label>
                <div className="demo-call-modal__custom-time-fields">
                  <select
                    value={customTime.hour}
                    onChange={(e) => {
                      const next = { ...customTime, hour: e.target.value };
                      setCustomTime(next);
                      handleFieldChange(
                        "selectedTime",
                        `${next.hour}:${next.minute} ${next.period}`
                      );
                    }}
                    required
                  >
                    {HOUR_OPTIONS.map((hour) => (
                      <option key={hour} value={hour}>
                        {hour}
                      </option>
                    ))}
                  </select>
                  <span>:</span>
                  <select
                    value={customTime.minute}
                    onChange={(e) => {
                      const next = { ...customTime, minute: e.target.value };
                      setCustomTime(next);
                      handleFieldChange(
                        "selectedTime",
                        `${next.hour}:${next.minute} ${next.period}`
                      );
                    }}
                    required
                  >
                    {MINUTE_OPTIONS.map((minute) => (
                      <option key={minute} value={minute}>
                        {minute}
                      </option>
                    ))}
                  </select>
                  <select
                    value={customTime.period}
                    onChange={(e) => {
                      const next = { ...customTime, period: e.target.value };
                      setCustomTime(next);
                      handleFieldChange(
                        "selectedTime",
                        `${next.hour}:${next.minute} ${next.period}`
                      );
                    }}
                    required
                  >
                    {PERIOD_OPTIONS.map((period) => (
                      <option key={period} value={period}>
                        {period}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="hidden"
                  value={formData.selectedTime}
                  onChange={(e) =>
                    handleFieldChange("selectedTime", e.target.value)
                  }
                  required
                />
              </div>

              <div className="demo-call-modal__inputs">
                <input
                  type="email"
                  placeholder="Email address"
                  value={formData.email}
                  onChange={(e) => handleFieldChange("email", e.target.value)}
                  required
                />
                <input
                  type="tel"
                  placeholder="Phone number"
                  value={formData.phone}
                  onChange={(e) => handleFieldChange("phone", e.target.value)}
                  required
                />
                <textarea
                  placeholder="Description"
                  value={formData.description}
                  onChange={(e) =>
                    handleFieldChange("description", e.target.value)
                  }
                  rows={4}
                  required
                />
              </div>

              {submitError ? (
                <p className="demo-call-modal__error">{submitError}</p>
              ) : null}
              {submitSuccess ? (
                <p className="demo-call-modal__success">{submitSuccess}</p>
              ) : null}

              <button
                type="submit"
                className="demo-call-modal__submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Sending..." : "Send Request"}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
