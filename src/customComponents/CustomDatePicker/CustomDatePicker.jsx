import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaChevronLeft, FaChevronRight, FaCalendarAlt } from "react-icons/fa";
import "./CustomDatePicker.css";

const WEEK_DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function padDay(day) {
  return String(day).padStart(2, "0");
}

function formatDisplayDate(date) {
  if (!date || Number.isNaN(date.getTime())) return "";
  return `${padDay(date.getDate())} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function parseDisplayDate(value) {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/);
  if (match) {
    const day = Number(match[1]);
    const monthIndex = SHORT_MONTHS.findIndex(
      (m) => m.toLowerCase() === match[2].toLowerCase()
    );
    const year = Number(match[3]);
    if (monthIndex >= 0) {
      const date = new Date(year, monthIndex, day);
      if (
        date.getFullYear() === year &&
        date.getMonth() === monthIndex &&
        date.getDate() === day
      ) {
        return date;
      }
    }
  }

  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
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

function sameDay(a, b) {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const CustomDatePicker = ({
  name,
  value = "",
  onChange,
  placeholder = "Select date",
  className = "input-classname",
  disabled = false,
}) => {
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const parsedValue = useMemo(() => parseDisplayDate(value), [value]);
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => parsedValue || new Date());
  const [popoverStyle, setPopoverStyle] = useState({});

  useEffect(() => {
    if (parsedValue) {
      setViewDate(parsedValue);
    }
  }, [parsedValue]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return undefined;

    const updatePosition = () => {
      const rect = triggerRef.current.getBoundingClientRect();
      const popoverWidth = Math.min(320, Math.max(rect.width, 260));
      const estimatedHeight = 360;
      const gap = 8;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;

      let left = rect.left;
      if (left + popoverWidth > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - popoverWidth - 8);
      }

      setPopoverStyle({
        position: "fixed",
        top: openUp
          ? Math.max(8, rect.top - estimatedHeight - gap)
          : rect.bottom + gap,
        left,
        width: popoverWidth,
        zIndex: 3000,
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const handleOutsideClick = (event) => {
      const clickedTrigger =
        wrapperRef.current && wrapperRef.current.contains(event.target);
      const clickedPopover =
        popoverRef.current && popoverRef.current.contains(event.target);
      if (!clickedTrigger && !clickedPopover) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const monthDays = useMemo(() => buildCalendarMatrix(viewDate), [viewDate]);
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () => Array.from({ length: currentYear - 1969 + 11 }, (_, idx) => 1970 + idx),
    [currentYear]
  );

  const emitChange = (nextValue) => {
    if (typeof onChange === "function") {
      onChange({
        target: {
          name,
          value: nextValue,
        },
      });
    }
  };

  const handleSelectDay = (date) => {
    emitChange(formatDisplayDate(date));
    setOpen(false);
  };

  const handleClear = (event) => {
    event.stopPropagation();
    emitChange("");
    setOpen(false);
  };

  const goMonth = (offset) => {
    setViewDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + offset, 1)
    );
  };

  const calendar = open
    ? createPortal(
        <div
          className="custom-date-picker__popover"
          role="dialog"
          ref={popoverRef}
          style={popoverStyle}
        >
          <div className="custom-date-picker__header">
            <button
              type="button"
              className="custom-date-picker__nav"
              onClick={() => goMonth(-1)}
              aria-label="Previous month"
            >
              <FaChevronLeft />
            </button>

            <div className="custom-date-picker__selectors">
              <select
                className="custom-date-picker__select"
                value={viewDate.getMonth()}
                onChange={(e) =>
                  setViewDate(
                    new Date(viewDate.getFullYear(), Number(e.target.value), 1)
                  )
                }
                aria-label="Select month"
              >
                {MONTHS.map((month, index) => (
                  <option key={month} value={index}>
                    {month}
                  </option>
                ))}
              </select>
              <select
                className="custom-date-picker__select"
                value={viewDate.getFullYear()}
                onChange={(e) =>
                  setViewDate(
                    new Date(Number(e.target.value), viewDate.getMonth(), 1)
                  )
                }
                aria-label="Select year"
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="custom-date-picker__nav"
              onClick={() => goMonth(1)}
              aria-label="Next month"
            >
              <FaChevronRight />
            </button>
          </div>

          <div className="custom-date-picker__weekdays">
            {WEEK_DAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="custom-date-picker__grid">
            {monthDays.map((date, index) => {
              if (!date) {
                return (
                  <span
                    key={`empty-${index}`}
                    className="custom-date-picker__day is-empty"
                  />
                );
              }

              const isSelected = sameDay(date, parsedValue);
              const isToday = sameDay(date, new Date());

              return (
                <button
                  key={date.toISOString()}
                  type="button"
                  className={[
                    "custom-date-picker__day",
                    isSelected ? "is-selected" : "",
                    isToday ? "is-today" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => handleSelectDay(date)}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          <div className="custom-date-picker__footer">
            <button
              type="button"
              className="custom-date-picker__footer-btn"
              onClick={() => handleSelectDay(new Date())}
            >
              Today
            </button>
            <button
              type="button"
              className="custom-date-picker__footer-btn is-clear"
              onClick={handleClear}
            >
              Clear
            </button>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <div className="custom-date-picker" ref={wrapperRef}>
      <button
        type="button"
        ref={triggerRef}
        className={`custom-date-picker__trigger ${className}`}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span
          className={
            value
              ? "custom-date-picker__value"
              : "custom-date-picker__placeholder"
          }
        >
          {value || placeholder}
        </span>
        <FaCalendarAlt className="custom-date-picker__icon" aria-hidden="true" />
      </button>
      {calendar}
    </div>
  );
};

export default CustomDatePicker;
