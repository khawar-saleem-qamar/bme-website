import { useState } from "react";
import "@livekit/components-styles";
import {
    LiveKitRoom,
    RoomAudioRenderer,
    VideoTrack,
    useTracks,
    useTrackToggle,
    useChat,
    useLocalParticipant,
    isTrackReference,
} from "@livekit/components-react";
import { Track } from "livekit-client";

function displayName(participant) {
    return participant?.name || participant?.identity || "Guest";
}

function initialsFor(nameOrId) {
    const s = (nameOrId || "").trim();
    return s ? s.charAt(0).toUpperCase() : "?";
}

/**
 * Connects to the LiveKit room and renders the custom UI passed as children.
 * Replaces the prebuilt <VideoConference /> so the lecture room follows the
 * project's own layout instead of LiveKit's default chrome.
 */
export function LiveKitMeetingRoom({ serverUrl, token, children }) {
    if (!serverUrl || !token) {
        return (
            <div className="liveKitMeetingPlaceholder">
                <p>Connecting to your live lecture room...</p>
            </div>
        );
    }

    return (
        <LiveKitRoom
            serverUrl={serverUrl}
            token={token}
            connect
            video
            audio
            data-lk-theme="default"
            className="liveKitCustomRoom"
        >
            {children}
            <RoomAudioRenderer />
        </LiveKitRoom>
    );
}

function ParticipantTileInner({ trackRef, variant }) {
    const tutor = variant === "tutor";
    const participant = trackRef.participant;
    const name = displayName(participant);
    const hasVideo = isTrackReference(trackRef) && !trackRef.publication?.isMuted;

    const media = (
        <div className={`liveTileMedia ${tutor ? "liveTileMediaTutor" : ""}`}>
            {hasVideo ? (
                <VideoTrack trackRef={trackRef} className="liveTileVideo" />
            ) : (
                <div
                    className={`liveVideoCallAvatar ${tutor ? "liveVideoCallAvatarTutor" : ""}`}
                >
                    {initialsFor(name)}
                </div>
            )}
        </div>
    );

    const label = (
        <span className="liveVideoCallName">
            {name}
            {tutor ? " · Tutor" : ""}
        </span>
    );

    if (tutor) {
        return (
            <div className="liveVideoCallTutorInner">
                {media}
                {label}
            </div>
        );
    }

    return (
        <>
            {media}
            {label}
        </>
    );
}

/** Horizontal strip of participants: tutor PIP first, then student tiles. */
export function LiveParticipantsStrip({ tutorIdentity, maxVisible = 6 }) {
    const trackRefs = useTracks(
        [{ source: Track.Source.Camera, withPlaceholder: true }],
        { onlySubscribed: false }
    );

    // One entry per participant (camera placeholders already give one each, but
    // de-dupe defensively in case a participant publishes more than one camera).
    const byIdentity = new Map();
    trackRefs.forEach((ref) => {
        const id = ref.participant?.identity;
        if (id && !byIdentity.has(id)) byIdentity.set(id, ref);
    });
    const all = Array.from(byIdentity.values());

    const tutorRef =
        all.find((r) => r.participant?.identity === tutorIdentity) || null;
    const studentRefs = all.filter((r) => r !== tutorRef);
    const visible = studentRefs.slice(0, maxVisible);
    const moreCount = studentRefs.length - visible.length;

    return (
        <>
            <div className="liveVideoCallStudentsStrip" aria-label="Participant videos">
                <div className="liveVideoCallTutorPip" aria-label="Tutor video">
                    {tutorRef ? (
                        <ParticipantTileInner trackRef={tutorRef} variant="tutor" />
                    ) : (
                        <div className="liveVideoCallTutorInner" />
                    )}
                </div>
                {visible.map((ref) => (
                    <div
                        key={ref.participant.identity}
                        className="liveVideoCallStudentTile"
                    >
                        <ParticipantTileInner trackRef={ref} variant="student" />
                    </div>
                ))}
            </div>
            {moreCount > 0 && (
                <div className="lectureMoreStudents">
                    <p>
                        <span>+{moreCount} more</span>
                    </p>
                </div>
            )}
        </>
    );
}

/** Main stage: prefers an active screen share, else the active speaker/tutor camera. */
export function LiveMainStage({ tutorIdentity }) {
    const screenShares = useTracks([Track.Source.ScreenShare], {
        onlySubscribed: true,
    });
    const cameras = useTracks([Track.Source.Camera], { onlySubscribed: true });

    let main = screenShares[0];
    if (!main) {
        main =
            cameras.find((c) => c.participant?.isSpeaking) ||
            cameras.find((c) => c.participant?.identity === tutorIdentity) ||
            cameras[0];
    }

    if (!main || !isTrackReference(main)) {
        return (
            <></>
        );
    }

    return (
        <div className="liveMainStageVideoWrap">
            <VideoTrack trackRef={main} className="liveMainStageVideo" />
        </div>
    );
}

export function MicToggleButton() {
    const { toggle, enabled, pending } = useTrackToggle({
        source: Track.Source.Microphone,
    });
    return (
        <button
            type="button"
            className={`liveVideoCallToolBtn ${!enabled ? "isOff" : ""}`}
            onClick={() => toggle()}
            disabled={pending}
            aria-pressed={!enabled}
        >
            <span>{enabled ? "🎤Mute" : "🎤Unmute"}</span>
        </button>
    );
}

export function CameraToggleButton() {
    const { toggle, enabled, pending } = useTrackToggle({
        source: Track.Source.Camera,
    });
    return (
        <button
            type="button"
            className={`liveVideoCallToolBtn ${!enabled ? "isOff" : ""}`}
            onClick={() => toggle()}
            disabled={pending}
            aria-pressed={!enabled}
        >
            <span>{enabled ? "📹Camera off" : "📹Camera on"}</span>
        </button>
    );
}

/**
 * Tutor-only screen share control. Notifies the backend first (per API spec),
 * then enables/disables the LiveKit screen share publication so the shared
 * screen is broadcast to every participant in the room.
 */
export function ScreenShareToggleButton({ meetingId, userId }) {
    const { localParticipant, isScreenShareEnabled } = useLocalParticipant();
    const [pending, setPending] = useState(false);

    const postScreenShare = async (action) => {
        if (!meetingId || !userId) {
            console.error("Screen share requires meetingId and userId.");
            return false;
        }
        const baseUrl = (import.meta.env.VITE_REACT_APP_BASE_URL || "").replace(
            /\/$/,
            ""
        );
        try {
            const res = await fetch(
                `${baseUrl}/meeting/${meetingId}/screen-share`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ userid: userId, action }),
                }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.success === false) {
                console.error("Screen share request failed:", data);
                return false;
            }
            return true;
        } catch (err) {
            console.error("Screen share request error:", err);
            return false;
        }
    };

    const handleToggle = async () => {
        if (pending || !localParticipant) return;
        setPending(true);
        try {
            if (!isScreenShareEnabled) {
                const ok = await postScreenShare("start");
                if (!ok) return;
                try {
                    await localParticipant.setScreenShareEnabled(true);
                } catch (err) {
                    // Picker cancelled or capture failed: revert on the server.
                    console.error("Failed to enable screen share:", err);
                    await postScreenShare("stop");
                }
            } else {
                await postScreenShare("stop");
                try {
                    await localParticipant.setScreenShareEnabled(false);
                } catch (err) {
                    console.error("Failed to disable screen share:", err);
                }
            }
        } finally {
            setPending(false);
        }
    };

    return (
        <button
            type="button"
            className={`liveVideoCallToolBtn ${isScreenShareEnabled ? "isActive" : ""}`}
            onClick={handleToggle}
            disabled={pending}
            aria-pressed={isScreenShareEnabled}
        >
            <span>
                {pending
                    ? "🖥…"
                    : isScreenShareEnabled
                      ? "🖥Stop share"
                      : "🖥Share screen"}
            </span>
        </button>
    );
}

export function LiveChatMessages() {
    const { chatMessages } = useChat();
    const { localParticipant } = useLocalParticipant();

    if (!chatMessages.length) {
        return (
            <div className="liveVideoCallChatEmpty">
                <p>No messages yet. Say hello to your cohort.</p>
            </div>
        );
    }

    return (
        <>
            {chatMessages.map((msg) => {
                const self =
                    !!msg.from?.identity &&
                    msg.from.identity === localParticipant?.identity;
                const author = self
                    ? "You"
                    : msg.from?.name || msg.from?.identity || "Guest";
                return (
                    <div
                        key={msg.id || msg.timestamp}
                        className={`liveVideoCallChatBubble ${self ? "isSelf" : ""}`}
                    >
                        <span className="liveVideoCallChatAuthor">{author}</span>
                        <p>{msg.message}</p>
                    </div>
                );
            })}
        </>
    );
}

export function LiveChatComposer() {
    const { send, isSending } = useChat();
    const [value, setValue] = useState("");

    const onSubmit = async (e) => {
        e.preventDefault();
        const text = value.trim();
        if (!text || isSending) return;
        try {
            await send(text);
            setValue("");
        } catch (err) {
            console.error("Failed to send chat message:", err);
        }
    };

    return (
        <form className="liveVideoCallChatComposer" onSubmit={onSubmit}>
            <input
                type="text"
                placeholder="Message…"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                aria-label="Chat message"
            />
            <button type="submit" disabled={isSending}>
                {isSending ? "Sending…" : "Send"}
            </button>
        </form>
    );
}

export default LiveKitMeetingRoom;
