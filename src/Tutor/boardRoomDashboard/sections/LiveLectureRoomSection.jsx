import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
    doc,
    onSnapshot,
    updateDoc,
    arrayUnion,
    serverTimestamp,
} from "firebase/firestore";
import gsap from "gsap";
import ChatIcon from "@mui/icons-material/Chat";
import CloseIcon from "@mui/icons-material/Close";
import "./boardRoomSections.css";
import FullscreenIcon from "../../tutorAssets/fullscreen.svg";
import { auth, firestore } from "../../../firebase";
import { useBoardRoomContext } from "../boardRoomPaths";
import {
    LiveKitMeetingRoom,
    LiveParticipantsStrip,
    LiveMainStage,
    MicToggleButton,
    CameraToggleButton,
    ScreenShareToggleButton,
} from "./LiveKitMeetingEmbed";
import MeetingChat from "./MeetingChat";

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
];

const SUBJECT_TYPE_TO_SUBCOLLECTION = {
    course: "selectedCourses",
    device: "selectedDevices",
    guide: "selectedGuides",
};

const DAY_ORDER = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

const DAY_ABBREV = {
    Monday: "Mon",
    Tuesday: "Tue",
    Wednesday: "Wed",
    Thursday: "Thu",
    Friday: "Fri",
    Saturday: "Sat",
    Sunday: "Sun",
};

const DAY_NAME_TO_INDEX = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6,
};

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

const TEN_MINUTES_SEC = 600;

function ordinalSuffix(n) {
    const v = n % 100;
    if (v >= 11 && v <= 13) return "th";
    switch (n % 10) {
        case 1: return "st";
        case 2: return "nd";
        case 3: return "rd";
        default: return "th";
    }
}

function formatDateLabel(date) {
    if (!date) return "";
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}${ordinalSuffix(
        date.getDate()
    )}`;
}

function format24To12(timeStr) {
    if (!timeStr || typeof timeStr !== "string") return "";
    const trimmed = timeStr.trim();
    const m12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
    if (m12) {
        const h = parseInt(m12[1], 10);
        const minutes = m12[2];
        const ampm = m12[3].toUpperCase();
        const h12 = h % 12 || 12;
        return `${h12}:${minutes}${ampm}`;
    }
    const m24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (!m24) return trimmed;
    const h = parseInt(m24[1], 10);
    const minutes = m24[2];
    const ampm = h >= 12 ? "pm" : "am";
    const h12 = h % 12 || 12;
    return `${h12}:${minutes}${ampm}`;
}

function parseScheduleTime(timeStr) {
    if (!timeStr || typeof timeStr !== "string") return null;
    const trimmed = timeStr.trim();
    const m12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
    if (m12) {
        let hours = parseInt(m12[1], 10);
        const minutes = parseInt(m12[2], 10);
        const ampm = m12[3].toLowerCase();
        if (ampm === "pm" && hours !== 12) hours += 12;
        if (ampm === "am" && hours === 12) hours = 0;
        return { hours, minutes };
    }
    const m24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (!m24) return null;
    return { hours: parseInt(m24[1], 10), minutes: parseInt(m24[2], 10) };
}

function getValidDayEntries(days) {
    if (!days || typeof days !== "object") return [];
    return Object.entries(days)
        .filter(([, slot]) => slot?.start || slot?.end)
        .sort(
            ([a], [b]) =>
                (DAY_ORDER.indexOf(a) === -1 ? 99 : DAY_ORDER.indexOf(a)) -
                (DAY_ORDER.indexOf(b) === -1 ? 99 : DAY_ORDER.indexOf(b))
        );
}

/** Next lecture start among all scheduled days (day-order aware, uses `start` time). */
function getNextLectureStartDateTime(days, now = new Date()) {
    const entries = getValidDayEntries(days);
    if (!entries.length) return null;

    let best = null;
    let bestDayName = "";

    for (const [dayName, slot] of entries) {
        const dayIndex = DAY_NAME_TO_INDEX[dayName];
        const startParts = parseScheduleTime(slot?.start);
        if (dayIndex === undefined || !startParts) continue;

        const candidate = new Date(now);
        let daysUntil = (dayIndex - candidate.getDay() + 7) % 7;
        candidate.setDate(candidate.getDate() + daysUntil);
        candidate.setHours(startParts.hours, startParts.minutes, 0, 0);

        if (candidate <= now) {
            candidate.setDate(candidate.getDate() + 7);
        }

        if (!best || candidate < best) {
            best = candidate;
            bestDayName = dayName;
        }
    }

    if (!best) return null;
    return { date: best, dayName: bestDayName };
}

function isWithinLiveLectureWindow(days, now = new Date()) {
    const todayIndex = now.getDay();
    const todayName = Object.keys(DAY_NAME_TO_INDEX).find(
        (name) => DAY_NAME_TO_INDEX[name] === todayIndex
    );
    if (!todayName || !days?.[todayName]) return false;

    const slot = days[todayName];
    const startParts = parseScheduleTime(slot.start);
    const endParts = parseScheduleTime(slot.end);
    if (!startParts || !endParts) return false;

    const startDt = new Date(now);
    startDt.setHours(startParts.hours, startParts.minutes, 0, 0);
    const endDt = new Date(now);
    endDt.setHours(endParts.hours, endParts.minutes, 0, 0);
    const openDt = new Date(startDt.getTime() - TEN_MINUTES_SEC * 1000);

    return now >= openDt && now <= endDt;
}

function buildNextLectureLabel(subjectName, dayName, targetDate, startRaw) {
    const safeSubject = subjectName || "Your cohort";
    const dayAbbrev = DAY_ABBREV[dayName] || dayName || "";
    const datePart = formatDateLabel(targetDate);
    const timePart = format24To12(startRaw);
    if (!dayAbbrev && !datePart) return safeSubject;
    return `${safeSubject} ${dayAbbrev} ${datePart}${timePart ? ` · ${timePart} UTC` : ""}`.trim();
}

function TimerUnit({ value, label }) {
    const containerRef = useRef(null);
    const currentRef = useRef(null);
    const [displayValue, setDisplayValue] = useState(value);
    const prevValueRef = useRef(value);
    const animatingRef = useRef(false);

    useEffect(() => {
        if (prevValueRef.current === value) return;
        prevValueRef.current = value;

        const container = containerRef.current;
        const currentEl = currentRef.current;
        if (!container || !currentEl || animatingRef.current) {
            setDisplayValue(value);
            return;
        }

        animatingRef.current = true;

        const incoming = document.createElement("span");
        incoming.className = "timerRollingGhost";
        incoming.textContent = value;
        container.appendChild(incoming);

        gsap.set(incoming, { y: "100%", opacity: 0 });

        const tl = gsap.timeline({
            onComplete: () => {
                setDisplayValue(value);
                gsap.set(currentEl, { y: "0%", opacity: 1 });
                if (container.contains(incoming)) {
                    container.removeChild(incoming);
                }
                animatingRef.current = false;
            },
        });

        tl.to(currentEl, {
            y: "-100%",
            opacity: 0,
            duration: 0.3,
            ease: "power2.in",
        }).to(
            incoming,
            {
                y: "0%",
                opacity: 1,
                duration: 0.3,
                ease: "power2.out",
            },
            "-=0.1"
        );
    }, [value]);

    return (
        <div className="timerUnitWrapper">
            <div className="timerRollingContainer" ref={containerRef}>
                <span className="timerRollingCurrent" ref={currentRef}>
                    {displayValue}
                </span>
            </div>
            <span className="timerUnitLabel">{label}</span>
        </div>
    );
}

const DEMO_STUDENTS = [
    { id: "s1", name: "Alex" },
    { id: "s2", name: "Jordan" },
    { id: "s3", name: "Sam" },
    { id: "s4", name: "Riley" },
    { id: "s5", name: "Casey" },
    { id: "s6", name: "Morgan" },
];

const DEMO_CHAT = [
    { id: "1", author: "Tutor", text: "Welcome — we will start with MRI signal basics.", self: false },
    { id: "2", author: "Alex", text: "Audio is clear on my side.", self: false },
];

function totalSecondsFromParts(tl) {
    return tl.days * 86400 + tl.hours * 3600 + tl.minutes * 60 + tl.seconds;
}

function LiveVideoToolbarButtons({
    connected,
    muted,
    setMuted,
    cameraOn,
    setCameraOn,
    handRaised,
    setHandRaised,
    chatOpen,
    setChatOpen,
    isTutorMode,
    onLeaveLecture,
    isLeaving,
    onMeetingControl,
    controlBusy,
    meetingId,
    screenShareUserId,
}) {
    const leaveLabel = isTutorMode ? "End Lecture" : "Leave lecture";

    // For tutors, Mute / Camera off lock or unlock these for ALL participants
    // via the meeting control API. For students they stay local-only.
    const handleMicToggle = async () => {
        if (isTutorMode) {
            if (controlBusy) return;
            const action = muted ? "unlockAllMic" : "lockAllMic";
            const ok = await onMeetingControl?.(action);
            if (ok) setMuted((m) => !m);
            return;
        }
        setMuted((m) => !m);
    };

    const handleCameraToggle = async () => {
        if (isTutorMode) {
            if (controlBusy) return;
            const action = cameraOn ? "lockAllCamera" : "unlockAllCamera";
            const ok = await onMeetingControl?.(action);
            if (ok) setCameraOn((c) => !c);
            return;
        }
        setCameraOn((c) => !c);
    };

    return (
        <>
            {connected && !isTutorMode ? (
                <>
                    <MicToggleButton />
                    <CameraToggleButton />
                </>
            ) : (
                <>
                    <button
                        type="button"
                        className={`liveVideoCallToolBtn ${muted ? "isOff" : ""}`}
                        onClick={handleMicToggle}
                        aria-pressed={muted}
                        disabled={isTutorMode && controlBusy}
                    >
                        <span>{muted ? "🎤Unmute" : "🎤Mute"}</span>
                    </button>
                    <button
                        type="button"
                        className={`liveVideoCallToolBtn ${!cameraOn ? "isOff" : ""}`}
                        onClick={handleCameraToggle}
                        aria-pressed={!cameraOn}
                        disabled={isTutorMode && controlBusy}
                    >
                        <span>{cameraOn ? "📹Camera off" : "📹Camera on"}</span>
                    </button>
                </>
            )}
            {connected && isTutorMode && (
                <ScreenShareToggleButton
                    meetingId={meetingId}
                    userId={screenShareUserId}
                />
            )}
            <button
                type="button"
                className={`liveVideoCallToolBtn ${handRaised ? "isActive" : ""}`}
                onClick={() => setHandRaised((h) => !h)}
                aria-pressed={handRaised}
            >
                <span>🖐Raise hand</span>
            </button>
            <button 
                type="button"
                className={`liveVideoCallToolBtn ${chatOpen ? "isActive" : ""}`}
                onClick={() => setChatOpen((c) => !c)}
                aria-pressed={chatOpen}
            >
                <span>{chatOpen ? "💬Hide chat" : "💬Open chat"}</span>
            </button>
            <button
            type="button"
                className="liveVideoCallToolBtn liveVideoCallLeave"
                onClick={() => {
                    if (isLeaving) return;
                    const confirmText = isTutorMode
                        ? "End this lecture for everyone?"
                        : "Leave this lecture?";
                    if (window.confirm(confirmText)) {
                        onLeaveLecture?.();
                    }
                }}
                disabled={isLeaving}
            >
                <span>
                    🔴{isLeaving ? "Please wait..." : leaveLabel}
                </span>
            </button>
        </>
    );
}

function requestElemFullscreen(el) {
    if (!el) return Promise.reject();
    if (el.requestFullscreen) return el.requestFullscreen();
    if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
    return Promise.reject(new Error("Fullscreen not supported"));
}

function exitElemFullscreen() {
    if (document.exitFullscreen) return document.exitFullscreen();
    if (document.webkitExitFullscreen) return document.webkitExitFullscreen();
    return Promise.resolve();
}

function LiveVideoCallScreen({
    rootRef,
    timeLeft,
    muted,
    setMuted,
    cameraOn,
    setCameraOn,
    handRaised,
    setHandRaised,
    chatOpen,
    setChatOpen,
    chatMessages,
    chatInput,
    setChatInput,
    onSendChat,
    liveKitUrl,
    meetingToken,
    tutorIdentity,
    liveStatusTitle,
    participantCount,
    isTutorMode,
    onLeaveLecture,
    isLeaving,
    onMeetingControl,
    controlBusy,
    meetingId,
    screenShareUserId,
    chatUserId,
}) {
    const fullscreenHostRef = useRef(null);
    const [isVideoFullscreen, setIsVideoFullscreen] = useState(false);

    useEffect(() => {
        const sync = () => {
            const el = fullscreenHostRef.current;
            const active =
                document.fullscreenElement === el ||
                document.webkitFullscreenElement === el;
            setIsVideoFullscreen(!!active);
        };
        document.addEventListener("fullscreenchange", sync);
        document.addEventListener("webkitfullscreenchange", sync);
        return () => {
            document.removeEventListener("fullscreenchange", sync);
            document.removeEventListener("webkitfullscreenchange", sync);
        };
    }, []);

    const enterFullscreen = () => {
        requestElemFullscreen(fullscreenHostRef.current).catch(() => {});
    };

    const leaveFullscreen = () => {
        exitElemFullscreen().catch(() => {});
    };

    const connected = Boolean(meetingToken && liveKitUrl);

    const liveStatusLine = (
        <div className="liveVideoStudentsCount liveVideoStudentsCount1">
            🔴 Live Now · {liveStatusTitle || "Your cohort lecture"}
        </div>
    );

    const renderToolbar = (variant) => (
        <div
            className={`liveVideoCallToolbar liveVideoCallToolbar${variant}`}
            role="toolbar"
            aria-label="Call controls"
            aria-hidden={variant === "Inline" ? isVideoFullscreen : !isVideoFullscreen}
        >
            <LiveVideoToolbarButtons
                connected={connected}
                muted={muted}
                setMuted={setMuted}
                cameraOn={cameraOn}
                setCameraOn={setCameraOn}
                handRaised={handRaised}
                setHandRaised={setHandRaised}
                chatOpen={chatOpen}
                setChatOpen={setChatOpen}
                isTutorMode={isTutorMode}
                onLeaveLecture={onLeaveLecture}
                isLeaving={isLeaving}
                onMeetingControl={onMeetingControl}
                controlBusy={controlBusy}
                meetingId={meetingId}
                screenShareUserId={screenShareUserId}
            />
        </div>
    );

    const stageInner = (
        <div className="liveVideoCallRoot2">
            <div className="liveVideoCallWorkspace">
                <div className="liveVideoCallStage">
                    {connected ? (
                        <LiveParticipantsStrip tutorIdentity={tutorIdentity} />
                    ) : (
                        <>
                            <div
                                className="liveVideoCallStudentsStrip"
                                aria-label="Participant videos"
                            >
                                <div
                                    className="liveVideoCallTutorPip"
                                    aria-label="Tutor video"
                                >
                                    <div className="liveVideoCallTutorInner" />
                                </div>
                                {DEMO_STUDENTS.map((s) => (
                                    <div
                                        key={s.id}
                                        className="liveVideoCallStudentTile"
                                    />
                                ))}
                            </div>
                            <div className="lectureMoreStudents">
                                <p>
                                    <span>+6 more</span>
                                </p>
                            </div>
                        </>
                    )}

                    <div className="liveVideoCallMainArea">
                        {!isVideoFullscreen && (
                            <button
                                type="button"
                                className="liveVideoEnterFullscreenBtn"
                                onClick={enterFullscreen}
                                aria-label="Enter fullscreen"
                            >
                                <img src={FullscreenIcon} alt="" />
                            </button>
                        )}
                        <div
                            className="liveVideoCallScreenShare"
                            aria-label="Live lecture video"
                        >
                            {connected ? (
                                <LiveMainStage tutorIdentity={tutorIdentity} />
                            ) : (
                                <>
                                    <p className="liveVideoCallScreenShareLabel">
                                        Preparing live room
                                    </p>
                                    <p className="liveVideoCallScreenShareHint">
                                        Your lecture session is starting. Video will
                                        appear here shortly.
                                    </p>
                                </>
                            )}
                        </div>
                    </div>

                    {renderToolbar("Inline")}
                </div>

                <aside
                    className={`liveVideoCallChatSidebar ${chatOpen ? "isOpen" : "isCollapsed"}`}
                >
                    {!chatOpen && (
                        <button
                            type="button"
                            className="liveVideoCallChatPeek"
                            onClick={() => setChatOpen(true)}
                            aria-label="Open chat"
                        >
                            <ChatIcon />
                        </button>
                    )}
                    <div className="liveVideoCallChatHeader">
                        <h4>
                            Lecture Chat<span>.</span>
                        </h4>
                    </div>
                    {meetingId && chatUserId ? (
                        <MeetingChat
                            meetingId={meetingId}
                            userId={chatUserId}
                            isHost={isTutorMode}
                        />
                    ) : (
                        <>
                            <div className="liveVideoCallChatMessages">
                                {chatMessages.map((msg) => (
                                    <div
                                        key={msg.id}
                                        className={`liveVideoCallChatBubble ${msg.self ? "isSelf" : ""}`}
                                    >
                                        <span className="liveVideoCallChatAuthor">
                                            {msg.author}
                                        </span>
                                        <p>{msg.text}</p>
                                    </div>
                                ))}
                            </div>
                            <form
                                className="liveVideoCallChatComposer"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    onSendChat();
                                }}
                            >
                                <input
                                    type="text"
                                    placeholder="Message…"
                                    value={chatInput}
                                    onChange={(e) => setChatInput(e.target.value)}
                                    aria-label="Chat message"
                                />
                                <button type="submit">Send</button>
                            </form>
                        </>
                    )}
                </aside>
            </div>

            {renderToolbar("Fullscreen")}
        </div>
    );

    return (
        <div className="liveVideoCallRoot" ref={rootRef}>
            {!isVideoFullscreen && (
                <div className="liveVideoCallHeader">
                    <h1>
                        Live Lecture Room<span>.</span>
                    </h1>
                </div>
            )}
            {!isVideoFullscreen && liveStatusLine}
            <div
                className={`liveVideoFullscreenHost ${isVideoFullscreen ? "isVideoFullscreen" : ""}`}
                ref={fullscreenHostRef}
            >
                {isVideoFullscreen && (
                    <div className="liveVideoFullscreenTopBar">
                        <div className="liveVideoFullscreenTopSpacer" aria-hidden />
                        <div className="liveVideoFullscreenTopCenter">{liveStatusLine}</div>
                        <button
                            type="button"
                            className="liveVideoExitFullscreenBtn"
                            onClick={leaveFullscreen}
                            aria-label="Exit fullscreen"
                        >
                            <CloseIcon />
                        </button>
                    </div>
                )}
                {connected ? (
                    <LiveKitMeetingRoom serverUrl={liveKitUrl} token={meetingToken}>
                        {stageInner}
                    </LiveKitMeetingRoom>
                ) : (
                    stageInner
                )}
                {!isVideoFullscreen && (
                    <div className="liveVideoStudentsCount">
                        <span>{participantCount ?? "—"}</span> students in this lecture
                    </div>
                )}
            </div>
        </div>
    );
}

export default function LiveLectureRoomSection() {
    const [searchParams] = useSearchParams();
    const { isTutorMode } = useBoardRoomContext();

    const tutorIdParam = searchParams.get("tutorId");
    const subjectIdParam = searchParams.get("subjectId");
    const cohortIdParam =
        searchParams.get("cohortId") || searchParams.get("activeCohortId");
    const subcollectionParam = searchParams.get("subcollection");
    const subjectTypeParam = searchParams.get("subjectType");
    const studentIdParam = searchParams.get("studentId");

    const resolvedTutorId =
        tutorIdParam || localStorage.getItem("tutorUid") || "";
    const subcollectionFromType =
        SUBJECT_TYPE_TO_SUBCOLLECTION[subjectTypeParam] || "";
    const resolvedSubcollection = SUBJECT_SUBCOLLECTIONS.includes(
        subcollectionParam
    )
        ? subcollectionParam
        : subcollectionFromType;

    const canLoadCohort = Boolean(
        resolvedTutorId && subjectIdParam && resolvedSubcollection && cohortIdParam
    );

    const [cohortActivated, setCohortActivated] = useState(null);
    const [scheduleDays, setScheduleDays] = useState(null);
    const [subjectName, setSubjectName] = useState("");
    const [isCohortLoading, setIsCohortLoading] = useState(true);
    const [targetDate, setTargetDate] = useState(null);
    const [nextLectureLabel, setNextLectureLabel] = useState("");
    const [nextStartRaw, setNextStartRaw] = useState("");
    const [liveMeeting, setLiveMeeting] = useState(null);

    const currentUserId =
        auth.currentUser?.uid ||
        (isTutorMode
            ? localStorage.getItem("tutorUid")
            : studentIdParam || localStorage.getItem("uid") || "") ||
        "";

    const meetingToken = useMemo(() => {
        if (!liveMeeting || liveMeeting.status !== "active") return "";
        if (currentUserId && currentUserId === resolvedTutorId) {
            return liveMeeting.tutorToken || "";
        }
        const studentEntry = liveMeeting.studentTokens?.[currentUserId];
        return studentEntry?.token || "";
    }, [liveMeeting, currentUserId, resolvedTutorId]);

    const meetingLiveKitUrl = liveMeeting?.liveKitUrl || "";

    // True when this user should NOT be in the live room anymore:
    // the tutor ended it, this student left it, or this device left it.
    const isMeetingDismissed = useMemo(() => {
        if (!liveMeeting) return false;
        if (liveMeeting.status === "ended") return true;
        if (
            !isTutorMode &&
            Array.isArray(liveMeeting.leftStudents) &&
            currentUserId &&
            liveMeeting.leftStudents.includes(currentUserId)
        ) {
            return true;
        }
        // Key the local "left" flag by the unique meetingId (not sessionKey).
        // sessionKey is derived from the schedule window and is reused across
        // separate meetings in the same slot, which would otherwise make a
        // freshly started meeting appear dismissed after a previous one ended.
        if (liveMeeting.meetingId && currentUserId) {
            const localKey = `lectureLeft:${liveMeeting.meetingId}:${currentUserId}`;
            if (
                typeof window !== "undefined" &&
                window.localStorage?.getItem(localKey) === "1"
            ) {
                return true;
            }
        }
        return false;
    }, [liveMeeting, isTutorMode, currentUserId]);

    const hasActiveLiveMeeting = useMemo(() => {
        if (!liveMeeting || liveMeeting.status !== "active") return false;
        return Boolean(liveMeeting.tutorToken || meetingToken);
    }, [liveMeeting, meetingToken]);

    const resolveTargetFromSchedule = useCallback((days) => {
        const now = new Date();
        if (isWithinLiveLectureWindow(days, now)) {
            return {
                target: now,
                label: "",
                startRaw: "",
            };
        }
        const next = getNextLectureStartDateTime(days, now);
        if (!next) {
            return { target: null, label: "", startRaw: "" };
        }
        const startRaw = days?.[next.dayName]?.start || "";
        return {
            target: next.date,
            dayName: next.dayName,
            startRaw,
        };
    }, []);

    useEffect(() => {
        if (!canLoadCohort) {
            setIsCohortLoading(false);
            setCohortActivated(false);
            return undefined;
        }

        setIsCohortLoading(true);
        const cohortRef = doc(
            firestore,
            "tutorAccounts",
            resolvedTutorId,
            resolvedSubcollection,
            subjectIdParam,
            "activeCohort",
            cohortIdParam
        );

        const unsubscribe = onSnapshot(
            cohortRef,
            (snap) => {
                if (!snap.exists()) {
                    setCohortActivated(false);
                    setScheduleDays(null);
                    setSubjectName("");
                    setTargetDate(null);
                    setNextLectureLabel("");
                    setLiveMeeting(null);
                    setIsCohortLoading(false);
                    return;
                }

                const data = snap.data() || {};
                const activated = data.cohortActivated === true;
                setCohortActivated(activated);
                setSubjectName(data.subjectName || data.itemName || "");
                setLiveMeeting(data.liveMeeting || null);

                if (!activated) {
                    setScheduleDays(null);
                    setTargetDate(null);
                    setNextLectureLabel("");
                    setIsCohortLoading(false);
                    return;
                }

                const days = data.schedules?.days || null;
                setScheduleDays(days);

                const resolved = resolveTargetFromSchedule(days);
                let nextTarget = resolved.target;
                const activeMeeting = data.liveMeeting || null;
                if (!nextTarget && activeMeeting?.status === "active") {
                    const startIso = activeMeeting.scheduledStartTime;
                    const parsed = startIso ? new Date(startIso) : null;
                    nextTarget =
                        parsed && !Number.isNaN(parsed.getTime())
                            ? parsed
                            : new Date();
                }
                setTargetDate(nextTarget);
                setNextStartRaw(resolved.startRaw || "");
                setNextLectureLabel(
                    nextTarget
                        ? buildNextLectureLabel(
                              data.subjectName || data.itemName || "",
                              resolved.dayName,
                              nextTarget,
                              resolved.startRaw
                          )
                        : activeMeeting?.status === "active"
                          ? `${data.subjectName || data.itemName || "Your cohort"} · Live now`
                          : ""
                );
                setIsCohortLoading(false);
            },
            (err) => {
                console.error("Failed to load active cohort for live lecture:", err);
                setCohortActivated(false);
                setScheduleDays(null);
                setTargetDate(null);
                setLiveMeeting(null);
                setIsCohortLoading(false);
            }
        );

        return () => unsubscribe();
    }, [
        canLoadCohort,
        resolvedTutorId,
        resolvedSubcollection,
        subjectIdParam,
        cohortIdParam,
        resolveTargetFromSchedule,
    ]);

    const [timeLeft, setTimeLeft] = useState(() =>
        calculateTimeLeft(targetDate || new Date())
    );
    const [liveCallActive, setLiveCallActive] = useState(false);

    const [muted, setMuted] = useState(false);
    const [cameraOn, setCameraOn] = useState(true);
    const [handRaised, setHandRaised] = useState(false);
    const [chatOpen, setChatOpen] = useState(true);
    const [chatMessages, setChatMessages] = useState(DEMO_CHAT);
    const [chatInput, setChatInput] = useState("");
    const [leftMeeting, setLeftMeeting] = useState(false);
    const [isLeaving, setIsLeaving] = useState(false);
    const [controlBusy, setControlBusy] = useState(false);
    const liveCallRootRef = useRef(null);

    // Reset the "left" flag whenever a new live meeting starts so the user can
    // rejoin the next lecture. Keyed by meetingId so restarting a lecture in the
    // same schedule slot (same sessionKey, new meetingId) correctly resets.
    useEffect(() => {
        setLeftMeeting(false);
    }, [liveMeeting?.meetingId]);

    const handleMeetingControl = useCallback(
        async (action) => {
            const meetingId = liveMeeting?.meetingId;
            if (!meetingId || controlBusy) return false;

            const baseUrl = (
                import.meta.env.VITE_REACT_APP_BASE_URL || ""
            ).replace(/\/$/, "");
            const userid = resolvedTutorId || currentUserId;
            const url = `${baseUrl}/meeting/${meetingId}/control`;
            const body = { userid, action };

            setControlBusy(true);
            try {
                console.log("[meeting control] → POST", url, JSON.stringify(body));
                const res = await fetch(url, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                });
                const data = await res.json().catch(() => ({}));
                console.log("[meeting control] ← status", res.status, data);
                if (!res.ok || data?.success === false) {
                    console.error("Meeting control failed:", action, data);
                    return false;
                }
                return true;
            } catch (err) {
                console.error("Meeting control failed:", action, err);
                return false;
            } finally {
                setControlBusy(false);
            }
        },
        [liveMeeting, controlBusy, resolvedTutorId, currentUserId]
    );

    const handleLeaveOrEndLecture = useCallback(async () => {
        const meetingId = liveMeeting?.meetingId;
        if (!meetingId || isLeaving) return;

        const baseUrl = (
            import.meta.env.VITE_REACT_APP_BASE_URL || ""
        ).replace(/\/$/, "");
        const action = isTutorMode ? "end" : "leave";
        const userid = isTutorMode
            ? resolvedTutorId || currentUserId
            : currentUserId;

        setIsLeaving(true);
        try {
            const res = await fetch(
                `${baseUrl}/meeting/${meetingId}/${action}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ userid }),
                }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.success === false) {
                console.error("Failed to end/leave meeting:", data);
            }
        } catch (err) {
            console.error("Failed to end/leave meeting:", err);
        } finally {
            // Mark in Firebase so a page refresh does not rejoin the meeting.
            try {
                const cohortRef = doc(
                    firestore,
                    "tutorAccounts",
                    resolvedTutorId,
                    resolvedSubcollection,
                    subjectIdParam,
                    "activeCohort",
                    cohortIdParam
                );
                if (isTutorMode) {
                    await updateDoc(cohortRef, {
                        "liveMeeting.status": "ended",
                        "liveMeeting.endedAt": serverTimestamp(),
                        "liveMeeting.updatedAt": serverTimestamp(),
                    });
                } else {
                    await updateDoc(cohortRef, {
                        "liveMeeting.leftStudents": arrayUnion(currentUserId),
                        "liveMeeting.updatedAt": serverTimestamp(),
                    });
                }
            } catch (markErr) {
                console.error("Failed to mark meeting exit in Firebase:", markErr);
            }

            // Local backup so the same device respects leaving even if the
            // Firebase write was blocked. Keyed by the unique meetingId so it
            // only suppresses THIS meeting, not the next one started in the same
            // schedule slot.
            if (liveMeeting?.meetingId && currentUserId) {
                try {
                    window.localStorage?.setItem(
                        `lectureLeft:${liveMeeting.meetingId}:${currentUserId}`,
                        "1"
                    );
                } catch (storageErr) {
                    /* ignore storage errors */
                }
            }

            setLeftMeeting(true);
            setLiveCallActive(false);
            setIsLeaving(false);
        }
    }, [
        liveMeeting,
        isLeaving,
        isTutorMode,
        resolvedTutorId,
        resolvedSubcollection,
        subjectIdParam,
        cohortIdParam,
        currentUserId,
    ]);

    useEffect(() => {
        if (!cohortActivated) {
            setLiveCallActive(false);
            return undefined;
        }

        const tick = () => {
            const now = new Date();

            if (leftMeeting || isMeetingDismissed) {
                if (targetDate) {
                    setTimeLeft(calculateTimeLeft(targetDate));
                }
                setLiveCallActive(false);
                return;
            }

            if (hasActiveLiveMeeting) {
                setTimeLeft(calculateTimeLeft(now));
                setLiveCallActive(true);
                return;
            }

            if (!targetDate) {
                setLiveCallActive(false);
                return;
            }

            if (scheduleDays && isWithinLiveLectureWindow(scheduleDays, now)) {
                setTimeLeft(calculateTimeLeft(now));
                setLiveCallActive(true);
                return;
            }

            const resolved = resolveTargetFromSchedule(scheduleDays);
            const activeTarget = resolved.target || targetDate;

            if (
                resolved.target &&
                resolved.target.getTime() !== targetDate.getTime()
            ) {
                setTargetDate(resolved.target);
                setNextStartRaw(resolved.startRaw || "");
                setNextLectureLabel(
                    buildNextLectureLabel(
                        subjectName,
                        resolved.dayName,
                        resolved.target,
                        resolved.startRaw
                    )
                );
            }

            const newTime = calculateTimeLeft(activeTarget);
            setTimeLeft(newTime);

            const totalSecondsLeft = totalSecondsFromParts(newTime);
            if (totalSecondsLeft <= TEN_MINUTES_SEC) {
                setLiveCallActive(true);
            } else {
                setLiveCallActive(false);
            }
        };

        tick();
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, [
        cohortActivated,
        targetDate,
        scheduleDays,
        subjectName,
        resolveTargetFromSchedule,
        hasActiveLiveMeeting,
        leftMeeting,
        isMeetingDismissed,
    ]);

    useEffect(() => {
        if (liveCallActive && liveCallRootRef.current) {
            gsap.fromTo(
                liveCallRootRef.current,
                { opacity: 0, y: 12 },
                { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }
            );
        }
    }, [liveCallActive]);

    const onSendChat = () => {
        const t = chatInput.trim();
        if (!t) return;
        setChatMessages((prev) => [
            ...prev,
            { id: String(Date.now()), author: "You", text: t, self: true },
        ]);
        setChatInput("");
    };

    if (isCohortLoading) {
        return (
            <div className="boardRoomSimpleSection">
                <div className="boardRoomSection">
                    <h3>
                        Live Lecture Room<span>.</span>
                    </h3>
                    <div className="liveLectureRoomSubatitle">
                        <p>Loading your cohort schedule...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!canLoadCohort) {
        return (
            <div className="boardRoomSimpleSection">
                <div className="boardRoomSection">
                    <h3>
                        Live Lecture Room<span>.</span>
                    </h3>
                    <div className="liveLectureRoomSubatitle">
                        <p>
                            Open this room from your cohort so we can load your live
                            lecture schedule.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    if (cohortActivated === false) {
        return (
            <div className="boardRoomSimpleSection">
                <div className="boardRoomSection">
                    <h3>
                        Live Lecture Room<span>.</span>
                    </h3>
                    <div className="liveLectureRoomSubatitle">
                        <p>
                            This cohort is not activated yet. The live lecture timer
                            will appear once your tutor activates the cohort.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    if (cohortActivated && !targetDate && !hasActiveLiveMeeting) {
        return (
            <div className="boardRoomSimpleSection">
                <div className="boardRoomSection">
                    <h3>
                        Live Lecture Room<span>.</span>
                    </h3>
                    <div className="liveLectureRoomSubatitle">
                        <p>
                            No lecture schedule found for this cohort yet.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    if (
        (liveCallActive || hasActiveLiveMeeting) &&
        !leftMeeting &&
        !isMeetingDismissed
    ) {
        return (
           <>
            <div className="boardRoomSimpleSection boardRoomSimpleSectionLiveCall">
                <LiveVideoCallScreen
                    rootRef={liveCallRootRef}
                    timeLeft={timeLeft}
                    muted={muted}
                    setMuted={setMuted}
                    cameraOn={cameraOn}
                    setCameraOn={setCameraOn}
                    handRaised={handRaised}
                    setHandRaised={setHandRaised}
                    chatOpen={chatOpen}
                    setChatOpen={setChatOpen}
                    chatMessages={chatMessages}
                    chatInput={chatInput}
                    setChatInput={setChatInput}
                    onSendChat={onSendChat}
                    liveKitUrl={meetingLiveKitUrl}
                    meetingToken={meetingToken}
                    tutorIdentity={resolvedTutorId}
                    liveStatusTitle={subjectName || liveMeeting?.itemName || ""}
                    participantCount={liveMeeting?.participantCount}
                    isTutorMode={isTutorMode}
                    onLeaveLecture={handleLeaveOrEndLecture}
                    isLeaving={isLeaving}
                    onMeetingControl={handleMeetingControl}
                    controlBusy={controlBusy}
                    meetingId={liveMeeting?.meetingId || ""}
                    screenShareUserId={resolvedTutorId || currentUserId}
                    chatUserId={currentUserId}
                />
            </div>
            
           </>
        );
    }

    return (
        <div className="boardRoomSimpleSection">
            <div className="boardRoomSection">
                <h3>Live Lecture Room<span>.</span></h3>
                <div className="liveLectureRoomSubatitle">
                    <p>This is where your live BME education happens. Every lecture. Every session. Right here.</p>
                </div>
                <div className="liveLectureRoomTimerSection">
                    <div className="liveNextLectureCourse">
                        <h2>
                            your Next Live Lecture<span>:</span>
                        </h2>
                        <p>
                            {nextLectureLabel ||
                                `${subjectName || "Your cohort"}${nextStartRaw ? ` · ${format24To12(nextStartRaw)} UTC` : ""}`}
                        </p>
                    </div>
                    <div className="liveNextLectureCourse liveNextLectureCourse2">
                        <h2 className="liveLectureTimerRow">
                            <TimerUnit value={timeLeft.days} label={timeLeft.days === 1 ? "day" : "days"} />
                            <span className="timerDotSeparator">·</span>
                            <TimerUnit value={timeLeft.hours} label={timeLeft.hours === 1 ? "hour" : "hours"} />
                            <span className="timerDotSeparator">·</span>
                            <TimerUnit value={timeLeft.minutes} label="min" />
                            <span className="timerDotSeparator">·</span>
                            <TimerUnit value={timeLeft.seconds} label="sec" />
                        </h2>
                    </div>
                    <div className="liveLectureRoomOpenMessage">
                        <p>
                            This room opens <span>10 minutes</span> before your lecture begins.
                        </p>
                    </div>
                    <div className="liveLectureRoomOpenMessage">
                        <p>
                            Get ready for Lecture 1, Your tutor recommends reviewing:
                        </p>
                        <p>
                            <span> MRI Overview Module</span> before this session.
                        </p>
                        <button type="button">
                            Open Resource
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function calculateTimeLeft(target) {
    const now = new Date();
    const diff = Math.max(0, target - now);

    return {
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
    };
}
