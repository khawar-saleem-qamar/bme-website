/** LiveKit Room Composite egress helpers (see LiveKit custom template docs). */

import { Track } from "livekit-client";

const FRAME_DECODE_TIMEOUT_MS = 5000;

export function getLiveKitRecordingParams() {
    const query = new URLSearchParams(window.location.search);
    return {
        url: query.get("url") || "",
        token: query.get("token") || "",
        layout: query.get("layout") || "live-lecture",
        tutorIdentity:
            query.get("tutorIdentity") ||
            query.get("tutorId") ||
            query.get("tutor") ||
            "",
    };
}

export function signalRecordingStart() {
    console.log("START_RECORDING");
}

export function signalRecordingEnd() {
    console.log("END_RECORDING");
}

/**
 * Waits until video frames are decoding (or timeout) before signaling egress.
 * Mirrors the default LiveKit egress template start algorithm.
 */
export function watchForRecordingStart(room) {
    if (!room) return () => {};

    const startTime = Date.now();
    let started = false;

    const interval = setInterval(async () => {
        if (started) return;

        let shouldStart = false;
        let hasVideoTracks = false;
        let hasSubscribedTracks = false;
        let hasDecodedFrames = false;

        for (const participant of room.remoteParticipants.values()) {
            for (const pub of participant.trackPublications.values()) {
                if (pub.isSubscribed) hasSubscribedTracks = true;
                if (pub.kind !== Track.Kind.Video) continue;

                hasVideoTracks = true;
                if (!pub.videoTrack) continue;

                try {
                    const stats = await pub.videoTrack.getRTCStatsReport();
                    if (stats) {
                        hasDecodedFrames = Array.from(stats).some(
                            ([, report]) =>
                                report.type === "inbound-rtp" &&
                                report.framesDecoded > 0
                        );
                    }
                } catch {
                    /* ignore stats errors */
                }
            }
        }

        const elapsed = Date.now() - startTime;
        if (hasDecodedFrames) {
            shouldStart = true;
        } else if (!hasVideoTracks && hasSubscribedTracks && elapsed > 500) {
            shouldStart = true;
        } else if (elapsed > FRAME_DECODE_TIMEOUT_MS && hasSubscribedTracks) {
            shouldStart = true;
        }

        if (shouldStart) {
            started = true;
            signalRecordingStart();
            clearInterval(interval);
        }
    }, 100);

    const onDisconnected = () => {
        clearInterval(interval);
        signalRecordingEnd();
    };

    room.on("disconnected", onDisconnected);

    return () => {
        clearInterval(interval);
        room.off("disconnected", onDisconnected);
    };
}
