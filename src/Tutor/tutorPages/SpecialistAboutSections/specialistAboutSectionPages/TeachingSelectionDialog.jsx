import { useEffect, useMemo, useRef, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { gsap } from "gsap";
import toast from "react-hot-toast";
import { firestore } from "../../../../firebase";
import TeachingTimeClock from "./TeachingTimeClock";
import "./teachingSelectionDialog.css";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const MAX_DAYS_PER_WEEK = 2;
const MIN_GAP_MINUTES = 30;

export const DIALOG_CONFIG = {
    courses: {
        title: "Select Master BME Courses to Teach.",
        chosenLabel: "Chosen Courses:",
        searchPlaceholder: "Search courses...",
        collectionName: "courses",
        nameFields: ["title", "name"],
        imageFields: ["icon", "image", "thumbnail", "thumbnailUrl"],
    },
    devices: {
        title: "Select Medical Devices to Teach.",
        chosenLabel: "Chosen Devices:",
        searchPlaceholder: "Search devices...",
        collectionName: "products",
        nameFields: ["productName", "name", "title"],
        imageFields: ["thumbnail", "image", "icon"],
    },
    guides: {
        title: "Select BMEssence Guides to Teach.",
        chosenLabel: "Chosen Guides:",
        searchPlaceholder: "Search guides...",
        collectionName: "bmessence_module",
        nameFields: ["title", "name"],
        imageFields: ["thumbnailUrl", "thumbnail", "image", "icon"],
    },
};

function pickField(data, candidates) {
    for (const key of candidates) {
        const v = data?.[key];
        if (typeof v === "string" && v.trim()) return v;
    }
    const video = data?.video;
    if (video && typeof video === "object") {
        for (const key of candidates) {
            const v = video?.[key];
            if (typeof v === "string" && v.trim()) return v;
        }
    }
    return "";
}

async function fetchCatalogItems(type) {
    const cfg = DIALOG_CONFIG[type];
    if (!cfg) return [];
    const snap = await getDocs(collection(firestore, cfg.collectionName));
    const items = [];
    snap.forEach((d) => {
        const data = d.data() ?? {};
        if (data.isDeleted) return;
        const name = pickField(data, cfg.nameFields);
        if (!name) return;
        const image = pickField(data, cfg.imageFields);
        items.push({ id: d.id, name, image });
    });
    items.sort((a, b) => a.name.localeCompare(b.name));
    return items;
}

function emptySchedule() {
    return { days: {} };
}

function formatTimePill(time24) {
    if (!time24) return "--:--";
    return time24;
}

function timeToMinutes(t) {
    if (!t || typeof t !== "string") return null;
    const parts = t.split(":");
    if (parts.length < 2) return null;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
}

function slotsConflict(a, b) {
    const aStart = timeToMinutes(a.start);
    const aEnd = timeToMinutes(a.end);
    const bStart = timeToMinutes(b.start);
    const bEnd = timeToMinutes(b.end);
    if (aStart == null || aEnd == null || bStart == null || bEnd == null) {
        return false;
    }
    return !(aEnd + MIN_GAP_MINUTES < bStart || bEnd + MIN_GAP_MINUTES < aStart);
}

function DayTimes({ day, slot, onOpenClock }) {
    const timesRef = useRef(null);

    useEffect(() => {
        const el = timesRef.current;
        if (!el) return;
        gsap.fromTo(
            el,
            { opacity: 0, y: -8, scale: 0.92 },
            { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.4)" },
        );
    }, [day]);

    return (
        <div className="teachingPickDialogDayTimes" ref={timesRef}>
            <TimePill value={slot?.start} onClick={() => onOpenClock(day, "start")} />
            <span className="teachingPickDialogTimeTo">to</span>
            <TimePill value={slot?.end} onClick={() => onOpenClock(day, "end")} />
            <span className="teachingPickDialogTimeUtc">UTC</span>
        </div>
    );
}

function TimePill({ value, onClick }) {
    const pillRef = useRef(null);

    const handleClick = () => {
        if (pillRef.current) {
            gsap.fromTo(
                pillRef.current,
                { scale: 0.92 },
                { scale: 1, duration: 0.35, ease: "elastic.out(1, 0.5)" },
            );
        }
        onClick();
    };

    return (
        <button
            ref={pillRef}
            type="button"
            className="teachingPickDialogTimePill"
            onClick={handleClick}
        >
            {formatTimePill(value)}
        </button>
    );
}

export default function TeachingSelectionDialog({
    type,
    isOpen,
    onClose,
    onConfirm,
    initialData,
    otherCategorySlots = [],
}) {
    const config = type ? DIALOG_CONFIG[type] : null;

    const [search, setSearch] = useState("");
    const [selectedItems, setSelectedItems] = useState([]);
    const [activeItem, setActiveItem] = useState(null);
    const [schedules, setSchedules] = useState({});
    const [clockPicker, setClockPicker] = useState(null);
    const [isConfirming, setIsConfirming] = useState(false);
    const [catalogItems, setCatalogItems] = useState([]);
    const [isCatalogLoading, setIsCatalogLoading] = useState(false);
    const [catalogError, setCatalogError] = useState(null);

    useEffect(() => {
        if (!isOpen || !type) return;
        let cancelled = false;
        setIsCatalogLoading(true);
        setCatalogError(null);
        (async () => {
            try {
                const items = await fetchCatalogItems(type);
                if (!cancelled) setCatalogItems(items);
            } catch (err) {
                console.error("Failed to load catalog items:", err);
                if (!cancelled) {
                    setCatalogItems([]);
                    setCatalogError(err?.message || "Failed to load items.");
                }
            } finally {
                if (!cancelled) setIsCatalogLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [isOpen, type]);

    const catalogByName = useMemo(() => {
        const map = {};
        for (const it of catalogItems) {
            map[it.name] = { id: it.id, image: it.image };
        }
        return map;
    }, [catalogItems]);

    useEffect(() => {
        if (!isOpen) {
            setSearch("");
            setSelectedItems([]);
            setActiveItem(null);
            setSchedules({});
            setClockPicker(null);
            setIsConfirming(false);
            return;
        }
        if (initialData?.selectedItems?.length) {
            setSelectedItems(initialData.selectedItems);
            setSchedules(initialData.schedules ?? {});
            setActiveItem(
                initialData.selectedItems[initialData.selectedItems.length - 1],
            );
            return;
        }
        setSearch("");
        setSelectedItems([]);
        setActiveItem(null);
        setSchedules({});
    }, [isOpen, type, initialData]);

    const filteredItems = useMemo(() => {
        if (!config) return [];
        const q = search.trim().toLowerCase();
        if (!q) return catalogItems;
        return catalogItems.filter((item) => item.name.toLowerCase().includes(q));
    }, [config, search, catalogItems]);

    const activeSchedule = activeItem ? schedules[activeItem] ?? emptySchedule() : emptySchedule();

    const collectInternalSlotsForDay = (day, excludeItem) => {
        const slots = [];
        for (const [itemName, sched] of Object.entries(schedules)) {
            if (itemName === excludeItem) continue;
            const slot = sched?.days?.[day];
            if (slot?.start && slot?.end) {
                slots.push({ itemName, day, start: slot.start, end: slot.end });
            }
        }
        return slots;
    };

    const externalSlotsForDay = (day) =>
        (otherCategorySlots || []).filter((s) => s.day === day);

    const findConflictForSlot = (newSlot, day, excludeItem) => {
        const internal = collectInternalSlotsForDay(day, excludeItem);
        for (const s of internal) {
            if (slotsConflict(newSlot, s)) return s;
        }
        const external = externalSlotsForDay(day);
        for (const s of external) {
            if (slotsConflict(newSlot, s)) return s;
        }
        return null;
    };

    const handleItemClick = (item) => {
        if (selectedItems.includes(item) && activeItem !== item) {
            setActiveItem(item);
            return;
        }

        setSelectedItems((prev) => {
            const isSelected = prev.includes(item);
            if (isSelected) {
                const next = prev.filter((i) => i !== item);
                setSchedules((s) => {
                    const copy = { ...s };
                    delete copy[item];
                    return copy;
                });
                setActiveItem((current) => {
                    if (current === item) {
                        return next.length ? next[next.length - 1] : null;
                    }
                    return current;
                });
                return next;
            }
            const next = [...prev, item];
            setSchedules((s) => (s[item] ? s : { ...s, [item]: emptySchedule() }));
            setActiveItem(item);
            return next;
        });
    };

    const toggleDay = (day) => {
        if (!activeItem) return;
        setSchedules((prev) => {
            const current = { ...(prev[activeItem]?.days ?? {}) };
            if (current[day]) {
                const { [day]: _, ...rest } = current;
                return { ...prev, [activeItem]: { days: rest } };
            }
            if (Object.keys(current).length >= MAX_DAYS_PER_WEEK) {
                toast.error("You can only select 2 days per item.");
                return prev;
            }
            return {
                ...prev,
                [activeItem]: {
                    days: { ...current, [day]: { start: "", end: "" } },
                },
            };
        });
    };

    const updateDayTime = (day, field, value) => {
        if (!activeItem) return;
        setSchedules((prev) => {
            const days = { ...(prev[activeItem]?.days ?? {}) };
            const slot = days[day] ?? { start: "", end: "" };
            return {
                ...prev,
                [activeItem]: {
                    days: {
                        ...days,
                        [day]: { ...slot, [field]: value },
                    },
                },
            };
        });
    };

    const openClock = (day, field) => {
        setClockPicker({ day, field });
    };

    const clockValue =
        clockPicker && activeItem
            ? activeSchedule.days[clockPicker.day]?.[clockPicker.field]
            : "";

    const handleClockConfirm = (value) => {
        if (!clockPicker || !activeItem) {
            setClockPicker(null);
            return;
        }
        const { day, field } = clockPicker;
        const currentSlot = activeSchedule.days[day] ?? { start: "", end: "" };
        const candidate = { ...currentSlot, [field]: value };

        if (candidate.start && candidate.end) {
            const startMin = timeToMinutes(candidate.start);
            const endMin = timeToMinutes(candidate.end);
            if (startMin == null || endMin == null) {
                toast.error("Invalid time.");
                setClockPicker(null);
                return;
            }
            if (endMin <= startMin) {
                toast.error("End time must be after start time.");
                setClockPicker(null);
                return;
            }
            const conflict = findConflictForSlot(candidate, day, activeItem);
            if (conflict) {
                toast.error(
                    `Conflicts with "${conflict.itemName}" on ${day} (${conflict.start}–${conflict.end}). At least 30 min gap required.`
                );
                setClockPicker(null);
                return;
            }
        }

        updateDayTime(day, field, value);
        setClockPicker(null);
    };

    const handleDone = () => {
        if (selectedItems.length && !activeItem) {
            setActiveItem(selectedItems[selectedItems.length - 1]);
        }
    };

    const validateAll = () => {
        for (const item of selectedItems) {
            const days = schedules[item]?.days ?? {};
            const dayCount = Object.keys(days).length;
            if (dayCount !== MAX_DAYS_PER_WEEK) {
                toast.error(`Please select exactly 2 days for "${item}".`);
                return false;
            }
            for (const [day, slot] of Object.entries(days)) {
                if (!slot?.start || !slot?.end) {
                    toast.error(`Please set start and end time for "${item}" on ${day}.`);
                    return false;
                }
                const startMin = timeToMinutes(slot.start);
                const endMin = timeToMinutes(slot.end);
                if (startMin == null || endMin == null || endMin <= startMin) {
                    toast.error(`Invalid time range for "${item}" on ${day}.`);
                    return false;
                }
            }
        }

        const allInternal = [];
        for (const item of selectedItems) {
            const days = schedules[item]?.days ?? {};
            for (const [day, slot] of Object.entries(days)) {
                allInternal.push({ itemName: item, day, ...slot });
            }
        }
        for (let i = 0; i < allInternal.length; i++) {
            for (let j = i + 1; j < allInternal.length; j++) {
                const a = allInternal[i];
                const b = allInternal[j];
                if (a.day === b.day && slotsConflict(a, b)) {
                    toast.error(
                        `"${a.itemName}" (${a.start}–${a.end}) conflicts with "${b.itemName}" (${b.start}–${b.end}) on ${a.day}. At least 30 min gap required.`
                    );
                    return false;
                }
            }
        }
        for (const s of allInternal) {
            for (const ext of otherCategorySlots || []) {
                if (s.day === ext.day && slotsConflict(s, ext)) {
                    toast.error(
                        `"${s.itemName}" on ${s.day} (${s.start}–${s.end}) conflicts with "${ext.itemName}" (${ext.start}–${ext.end}). At least 30 min gap required.`
                    );
                    return false;
                }
            }
        }
        return true;
    };

    const handleConfirm = async () => {
        if (!selectedItems.length) {
            toast.error("Please select at least one item.");
            return;
        }
        if (!validateAll()) return;

        setIsConfirming(true);
        try {
            const result = await onConfirm?.({
                type,
                selectedItems,
                schedules,
                catalogByName,
            });
            if (result?.success) {
                onClose();
            }
        } finally {
            setIsConfirming(false);
        }
    };

    if (!isOpen || !config) return null;

    const clockTitle =
        clockPicker &&
        `${clockPicker.field === "start" ? "Start" : "End"} time · ${clockPicker.day}`;

    return (
        <>
            <div className="teachingPickDialogOverlay" onClick={onClose} role="presentation">
                <div
                    className="teachingPickDialog"
                    onClick={(e) => e.stopPropagation()}
                    role="dialog"
                    aria-modal="true"
                >
                    <div className="teachingPickDialogLeft">
                        <div className="teachingPickDialogLeftHeader">
                            <h2>{config.title}</h2>
                            <button
                                type="button"
                                className="teachingPickDialogClose"
                                onClick={onClose}
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>

                        <div className="teachingPickDialogLeftBody">
                            <input
                                type="text"
                                className="teachingPickDialogSearch"
                                placeholder={config.searchPlaceholder}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            <div className="teachingPickDialogList">
                                {isCatalogLoading ? (
                                    <p className="teachingPickDialogListMessage">
                                        Loading items...
                                    </p>
                                ) : catalogError ? (
                                    <p className="teachingPickDialogListMessage">
                                        {catalogError}
                                    </p>
                                ) : filteredItems.length === 0 ? (
                                    <p className="teachingPickDialogListMessage">
                                        No items found.
                                    </p>
                                ) : (
                                    filteredItems.map((item) => {
                                        const isSelected = selectedItems.includes(item.name);
                                        const isActive = activeItem === item.name;
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                className={`teachingPickDialogListItem ${isSelected ? "selected" : ""} ${isActive ? "active" : ""}`}
                                                onClick={() => handleItemClick(item.name)}
                                            >
                                                <span>{item.name}</span>
                                                {isSelected && (
                                                    <span className="teachingPickDialogCheck" aria-hidden>
                                                        ✓
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                            <button type="button" className="teachingPickDialogDone" onClick={handleDone}>
                                Done
                            </button>
                        </div>
                    </div>

                    <div className="teachingPickDialogRight">
                        <h3 className="teachingPickDialogChosenTitle">{config.chosenLabel}</h3>

                        {activeItem ? (
                            <div className="teachingPickDialogSchedulePanel">
                                <h4 className="teachingPickDialogItemTitle">{activeItem}.</h4>
                                <p className="teachingPickDialogScheduleLead">
                                    Which <span>2 days</span> are you available to teach per week and
                                    what is your preferred fixed teaching <span>time slot</span> for
                                    each day?
                                </p>

                                <div className="teachingPickDialogDayRow">
                                    {WEEKDAYS.map((day) => {
                                        const isDaySelected = Boolean(activeSchedule.days[day]);
                                        const slot = activeSchedule.days[day];
                                        return (
                                            <div
                                                key={day}
                                                className={`teachingPickDialogDayColumn ${isDaySelected ? "hasTimes" : ""}`}
                                            >
                                                <button
                                                    type="button"
                                                    className={`teachingPickDialogDayBtn ${isDaySelected ? "selected" : ""}`}
                                                    onClick={() => toggleDay(day)}
                                                >
                                                    {day}
                                                </button>
                                                {isDaySelected && slot && (
                                                    <DayTimes
                                                        day={day}
                                                        slot={slot}
                                                        onOpenClock={openClock}
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                <p className="teachingPickDialogScheduleNote">
                                    2 days per week. <br /> Same fixed time slots for the entire monthly
                                    tutoring cycle.
                                </p>
                            </div>
                        ) : (
                            <div className="teachingPickDialogScheduleEmpty">
                                <p>Select an item on the left to set your weekly schedule.</p>
                            </div>
                        )}

                        <div className="teachingPickDialogConfirmWrap">
                            <button
                                type="button"
                                className="teachingPickDialogConfirm"
                                onClick={handleConfirm}
                                disabled={!selectedItems.length || isConfirming}
                            >
                                {isConfirming ? "Saving..." : "Confirm & Submit"}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <TeachingTimeClock
                isOpen={Boolean(clockPicker)}
                value={clockValue}
                title={clockTitle || "Set time"}
                onClose={() => setClockPicker(null)}
                onConfirm={handleClockConfirm}
            />
        </>
    );
}
