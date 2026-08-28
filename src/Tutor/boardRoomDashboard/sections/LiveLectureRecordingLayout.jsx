import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Room, RoomEvent, Track } from "livekit-client";
import "./liveLectureRecording.css";
import {
    getLiveKitRecordingParams,
    signalRecordingStart,
    signalRecordingEnd,
} from "./liveLectureRecordingHelper";

// Paint the recording background before React mounts so the egress capture
// never flashes white while connecting.
if (
    typeof document !== "undefined" &&
    window.location.pathname === "/live-lecture-recording"
) {
    document.body.classList.add("liveLectureRecordingActive");
}

const PREVIEW_STUDENTS = [
    { id: "s1", name: "Alex" },
    { id: "s2", name: "Jordan" },
    { id: "s3", name: "Sam" },
    { id: "s4", name: "Riley" },
    { id: "s5", name: "Casey" },
];

const MAX_VISIBLE_STUDENTS = 6;

function displayName(participant) {
    return participant?.name || participant?.identity || "Guest";
}

function initialsFor(nameOrId) {
    const s = (nameOrId || "").trim();
    return s ? s.charAt(0).toUpperCase() : "?";
}

/* ----------------------------- host detection ----------------------------- */

// Read a role hint from participant metadata (JSON or plain string). The tutor
// is the host of the room; we never trust the URL for this.
function participantRole(participant) {
    const meta = participant?.metadata;
    if (!meta) return "";
    try {
        const parsed = JSON.parse(meta);
        const raw =
            parsed.role ||
            parsed.type ||
            (parsed.isHost ? "host" : "") ||
            (parsed.isTutor ? "tutor" : "") ||
            "";
        return String(raw).toLowerCase();
    } catch {
        return String(meta).toLowerCase();
    }
}

function isHostParticipant(participant) {
    const role = participantRole(participant);
    return (
        role.includes("tutor") ||
        role.includes("host") ||
        role.includes("teacher") ||
        role.includes("instructor") ||
        role.includes("specialist")
    );
}

function isScreenSharing(participant) {
    return Array.from(participant.trackPublications.values()).some(
        (pub) => pub.source === Track.Source.ScreenShare
    );
}

/**
 * Finds the tutor (host) among the participants in the room — independent of the
 * URL. Priority:
 *   1. Explicit host/tutor role in participant metadata.
 *   2. Whoever is sharing their screen (only the tutor shares in a lecture).
 *   3. The earliest participant to join (the host opens the room first).
 */
function findTutor(participants) {
    if (!participants.length) return null;
    return (
        participants.find(isHostParticipant) ||
        participants.find(isScreenSharing) ||
        [...participants].sort(
            (a, b) =>
                (a.joinedAt?.getTime?.() ?? 0) - (b.joinedAt?.getTime?.() ?? 0)
        )[0] ||
        null
    );
}

function publicationForSource(participant, source) {
    if (!participant) return null;
    for (const pub of participant.trackPublications.values()) {
        if (pub.source === source) return pub;
    }
    return null;
}

// Returns a subscribed, unmuted video track for the requested source.
function liveVideoTrack(participant, source) {
    const pub = publicationForSource(participant, source);
    if (!pub || !pub.isSubscribed || pub.isMuted) return null;
    return pub.videoTrack || null;
}

/* ------------------------------ media sinks ------------------------------- */

function VideoSink({ track, className }) {
    const ref = useRef(null);

    useEffect(() => {
        const el = ref.current;
        if (!el || !track) return undefined;
        track.attach(el);
        return () => {
            try {
                track.detach(el);
            } catch {
                /* ignore detach races */
            }
        };
    }, [track]);

    // Video is muted here on purpose — audio is rendered separately through the
    // hidden <audio> sinks so the recorder captures a single clean audio mix.
    return (
        <video ref={ref} className={className} autoPlay playsInline muted />
    );
}

function AudioSink({ track }) {
    const ref = useRef(null);

    useEffect(() => {
        const el = ref.current;
        if (!el || !track) return undefined;
        track.attach(el);
        return () => {
            try {
                track.detach(el);
            } catch {
                /* ignore detach races */
            }
        };
    }, [track]);

    return <audio ref={ref} autoPlay />;
}

/* ------------------------------ live stage -------------------------------- */

function RecordingStage({ room }) {
    const participants = room
        ? Array.from(room.remoteParticipants.values())
        : [];

    const tutor = findTutor(participants);
    const screenTrack = liveVideoTrack(tutor, Track.Source.ScreenShare);
    const cameraTrack = liveVideoTrack(tutor, Track.Source.Camera);

    // Screen share owns the main stage; the camera becomes the PiP. When the
    // tutor isn't sharing a screen, their camera takes the main stage instead.
    const mainTrack = screenTrack || cameraTrack;
    const pipTrack = screenTrack ? cameraTrack : null;

    const students = participants
        .filter((p) => p !== tutor)
        .map((p) => ({
            participant: p,
            track: liveVideoTrack(p, Track.Source.Camera),
        }));
    const visibleStudents = students.slice(0, MAX_VISIBLE_STUDENTS);
    const moreCount = students.length - visibleStudents.length;

    // Capture every unmuted, subscribed audio track (tutor + students + any
    // screen-share audio) so the recording has the full lecture audio.
    const audioTracks = [];
    participants.forEach((p) => {
        p.trackPublications.forEach((pub) => {
            if (
                pub.kind === Track.Kind.Audio &&
                pub.isSubscribed &&
                pub.track &&
                !pub.isMuted
            ) {
                audioTracks.push({ sid: pub.trackSid, track: pub.track });
            }
        });
    });

    return (
        <div className="liveLectureRecordingPage">
            <div className="liveLectureRecordingStage" aria-label="Screen share">
                {mainTrack ? (
                    <VideoSink
                        track={mainTrack}
                        className="liveLectureRecordingStageVideo"
                    />
                ) : (
                    <div className="liveLectureRecordingStageEmpty">
                        <p className="liveLectureRecordingStageEmptyLabel">
                            Live lecture
                        </p>
                        <p className="liveLectureRecordingStageEmptyHint">
                            Waiting for screen share or camera…
                        </p>
                    </div>
                )}
            </div>

            <div
                className="liveLectureRecordingOverlay"
                aria-label="Participants"
            >
                <div className="liveLectureRecordingStudentsRow">
                    {visibleStudents.map(({ participant, track }) => (
                        <div
                            key={participant.identity}
                            className="liveLectureRecordingStudentTile"
                        >
                            <div className="liveLectureRecordingTileMedia">
                                {track ? (
                                    <VideoSink
                                        track={track}
                                        className="liveLectureRecordingTileVideo"
                                    />
                                ) : (
                                    <div className="liveLectureRecordingAvatar">
                                        {initialsFor(displayName(participant))}
                                    </div>
                                )}
                            </div>
                            <span className="liveLectureRecordingName">
                                {displayName(participant)}
                            </span>
                        </div>
                    ))}
                    {moreCount > 0 && (
                        <div className="liveLectureRecordingMoreBadge">
                            +{moreCount} more
                        </div>
                    )}
                </div>

                <div
                    className="liveLectureRecordingTutorPip"
                    aria-label="Tutor video"
                >
                    <div className="liveLectureRecordingTutorInner">
                        <div className="liveLectureRecordingTileMedia liveLectureRecordingTileMediaTutor">
                            {pipTrack ? (
                                <VideoSink
                                    track={pipTrack}
                                    className="liveLectureRecordingTileVideo"
                                />
                            ) : (
                                <div className="liveLectureRecordingAvatar liveLectureRecordingAvatarTutor">
                                    {initialsFor(displayName(tutor))}
                                </div>
                            )}
                        </div>
                        <span className="liveLectureRecordingName">
                            {tutor ? `${displayName(tutor)} · Tutor` : "Tutor"}
                        </span>
                    </div>
                </div>
            </div>

            <div
                className="liveLectureRecordingAudioSinks"
                aria-hidden="true"
            >
                {audioTracks.map(({ sid, track }) => (
                    <AudioSink key={sid} track={track} />
                ))}
            </div>
        </div>
    );
}

/* --------------------------- preview (no params) -------------------------- */

function RecordingPreviewShell() {
    return (
        <div className="liveLectureRecordingPage">
            <div className="liveLectureRecordingStage">
                <div className="liveLectureRecordingStageEmpty" />
            </div>

            <div className="liveLectureRecordingOverlay">
                <div className="liveLectureRecordingStudentsRow">
                    {PREVIEW_STUDENTS.map((student) => (
                        <div
                            key={student.id}
                            className="liveLectureRecordingStudentTile"
                        >
                            <div className="liveLectureRecordingTileMedia">
                                <div className="liveLectureRecordingAvatar">
                                    {student.name.charAt(0)}
                                </div>
                            </div>
                            <span className="liveLectureRecordingName">
                                {student.name}
                            </span>
                        </div>
                    ))}
                    <div className="liveLectureRecordingMoreBadge">+6 more</div>
                </div>

                <div className="liveLectureRecordingTutorPip">
                    <div className="liveLectureRecordingTutorInner">
                        <div className="liveLectureRecordingTileMedia liveLectureRecordingTileMediaTutor">
                            <div className="liveLectureRecordingAvatar liveLectureRecordingAvatarTutor">
                                T
                            </div>
                        </div>
                        <span className="liveLectureRecordingName">
                            Tutor · Tutor
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

/* ------------------------------- page root -------------------------------- */

/**
 * Standalone page used as the LiveKit Room Composite egress custom template.
 * LiveKit loads it as `?url=&token=&layout=` and records whatever it renders.
 */
export default function LiveLectureRecordingPage() {
    const { url, token } = getLiveKitRecordingParams();
    const isLive = Boolean(url && token);

    const [room, setRoom] = useState(null);
    const [, forceRender] = useReducer((n) => n + 1, 0);
    const endedRef = useRef(false);

    useEffect(() => {
        document.body.classList.add("liveLectureRecordingActive");
        return () => {
            document.body.classList.remove("liveLectureRecordingActive");
        };
    }, []);

    const signalEnd = useCallback(() => {
        if (endedRef.current) return;
        endedRef.current = true;
        // console.log("END_RECORDING") — tells the egress recorder to stop.
        signalRecordingEnd();
    }, []);

    useEffect(() => {
        if (!isLive) return undefined;

        endedRef.current = false;
        const lkRoom = new Room({ adaptiveStream: true, dynacast: false });
        setRoom(lkRoom);

        // The room object mutates in place, so force a re-render whenever state
        // relevant to the layout changes.
        const bump = () => forceRender();

        lkRoom
            .on(RoomEvent.TrackSubscribed, bump)
            .on(RoomEvent.TrackUnsubscribed, bump)
            .on(RoomEvent.TrackMuted, bump)
            .on(RoomEvent.TrackUnmuted, bump)
            .on(RoomEvent.TrackPublished, bump)
            .on(RoomEvent.TrackUnpublished, bump)
            .on(RoomEvent.ParticipantConnected, bump)
            .on(RoomEvent.ParticipantDisconnected, bump)
            .on(RoomEvent.ParticipantMetadataChanged, bump)
            .on(RoomEvent.Disconnected, signalEnd);

        let cancelled = false;
        (async () => {
            try {
                await lkRoom.connect(url, token);
                if (cancelled) return;
                // console.log("START_RECORDING") — page is connected and ready.
                signalRecordingStart();
                bump();
            } catch (err) {
                console.error(
                    "Failed to connect to the LiveKit recording room:",
                    err
                );
            }
        })();

        const handlePageClose = () => signalEnd();
        window.addEventListener("beforeunload", handlePageClose);
        window.addEventListener("pagehide", handlePageClose);

        return () => {
            cancelled = true;
            window.removeEventListener("beforeunload", handlePageClose);
            window.removeEventListener("pagehide", handlePageClose);
            signalEnd();
            lkRoom.removeAllListeners();
            lkRoom.disconnect();
        };
    }, [isLive, url, token, signalEnd, forceRender]);

    if (!isLive) {
        return <RecordingPreviewShell />;
    }

    return <RecordingStage room={room} />;
}
