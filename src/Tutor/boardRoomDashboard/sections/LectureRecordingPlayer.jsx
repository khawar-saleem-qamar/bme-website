import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaPlay } from "react-icons/fa";
import FullscreenIcon from "../../tutorAssets/fullscreen.svg";
import "./boardRoomSections.css";
import { CiPlay1 } from "react-icons/ci";

const SPEEDS = [0.75, 1, 1.5, 2];

export default function LectureRecordingPlayer({ lecture }) {
    const [, setSearchParams] = useSearchParams();
    const videoRef = useRef(null);
    const videoFrameRef = useRef(null);
    const progressRef = useRef(null);

    const [playing, setPlaying] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [progress, setProgress] = useState(0);
    const [rate, setRate] = useState(1);
    const [duration, setDuration] = useState(0);

    useEffect(() => {
        setPlaying(false);
        setProgress(0);
        setDuration(0);
    }, [lecture.id, lecture.videoSrc]);

    const closePlayer = useCallback(() => {
        setSearchParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                next.delete("lecture");
                next.set("section", "lecture-library");
                return next;
            },
            { replace: false }
        );
    }, [setSearchParams]);

    useEffect(() => {
        const v = videoRef.current;
        if (!v) return;

        const onTime = () => {
            if (!v.duration || Number.isNaN(v.duration)) return;
            setProgress((v.currentTime / v.duration) * 100);
        };
        const onLoaded = () => {
            setDuration(v.duration || 0);
        };
        const onPlay = () => setPlaying(true);
        const onPause = () => setPlaying(false);

        v.addEventListener("timeupdate", onTime);
        v.addEventListener("loadedmetadata", onLoaded);
        v.addEventListener("play", onPlay);
        v.addEventListener("pause", onPause);
        return () => {
            v.removeEventListener("timeupdate", onTime);
            v.removeEventListener("loadedmetadata", onLoaded);
            v.removeEventListener("play", onPlay);
            v.removeEventListener("pause", onPause);
        };
    }, [lecture.id, lecture.videoSrc]);

    useEffect(() => {
        const v = videoRef.current;
        if (v) v.playbackRate = rate;
    }, [rate]);

    useEffect(() => {
        const syncFullscreen = () => {
            const el = videoFrameRef.current;
            const active =
                document.fullscreenElement === el ||
                document.webkitFullscreenElement === el;
            setIsFullscreen(!!active);
        };

        document.addEventListener("fullscreenchange", syncFullscreen);
        document.addEventListener("webkitfullscreenchange", syncFullscreen);
        return () => {
            document.removeEventListener("fullscreenchange", syncFullscreen);
            document.removeEventListener("webkitfullscreenchange", syncFullscreen);
        };
    }, []);

    const togglePlay = () => {
        const v = videoRef.current;
        if (!v || !lecture.videoSrc) return;
        if (v.paused) {
            void v.play().catch((err) => {
                console.error("Recording playback failed:", err);
                setPlaying(false);
            });
        } else {
            v.pause();
        }
    };

    const seekFromClientX = (clientX) => {
        const v = videoRef.current;
        const bar = progressRef.current;
        if (!v || !bar || !v.duration) return;
        const rect = bar.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        v.currentTime = ratio * v.duration;
    };

    const onProgressPointerDown = (e) => {
        seekFromClientX(e.clientX);
        const move = (ev) => seekFromClientX(ev.clientX);
        const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
    };

    const enterFs = () => {
        const el = videoFrameRef.current;
        if (!el) return;
        if (el.requestFullscreen) void el.requestFullscreen();
        else if (el.webkitRequestFullscreen) void el.webkitRequestFullscreen();
    };

    const pct = duration ? Math.round(progress) : 0;

    return (
        <div className="boardRoomSectionContent lectureRecordingPlayer">
            <button type="button" className="lectureRecordingBack" onClick={closePlayer}>
                ← Lecture Library
            </button>
            <h2 className="lectureRecordingTitle">
                Lecture <span>{lecture.lectureNum}</span> - {lecture.title}
                <span className="lectureRecordingTitleDot">.</span>
            </h2>

            <div className="lectureRecordingShell">
                <div
                    className={`lectureRecordingVideoFrame ${isFullscreen ? "isFullscreen" : ""}`}
                    ref={videoFrameRef}
                >
                    <video
                        key={lecture.id}
                        ref={videoRef}
                        className="lectureRecordingVideo"
                        src={lecture.videoSrc || undefined}
                        playsInline
                        preload="auto"
                        onClick={togglePlay}
                        onError={(e) => {
                            console.error("Recording source is not playable:", e.currentTarget.currentSrc);
                            setPlaying(false);
                        }}
                        onEnded={() => setPlaying(false)}
                    />
                    {!playing && (
                        <button
                            type="button"
                            className="lectureRecordingCenterPlay"
                            onClick={togglePlay}
                            aria-label="Play"
                        >
                            <span className="lectureRecordingCenterPlayFrame" aria-hidden>
                                <CiPlay1 className="lectureLibraryPlayGlyph2" />
                            </span>
                        </button>
                    )}
                    <div className="lectureRecordingOverlayBottom">
                        <div className="lectureRecordingSpeeds" role="group" aria-label="Playback speed">
                            {SPEEDS.map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    className={`lectureRecordingSpeedBtn ${rate === s ? "isActive" : ""}`}
                                    onClick={() => setRate(s)}
                                >
                                    {s === 1 ? "1x" : `${s}x`}
                                </button>
                            ))}
                        </div>
                        <div className="lectureRecordingOverlayActions">
                            {lecture.downloadUrl ? (
                                <a
                                    className="lectureRecordingDownloadBtn"
                                    href={lecture.downloadUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    download={lecture.fileName || undefined}
                                >
                                    Download
                                </a>
                            ) : null}
                            <button
                                type="button"
                                className="lectureRecordingFsBtn"
                                onClick={enterFs}
                                aria-label="Fullscreen"
                            >
                                <img src={FullscreenIcon} alt="" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div
                className="lectureRecordingProgress"
                ref={progressRef}
                role="slider"
                tabIndex={0}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-label="Playback progress"
                onPointerDown={onProgressPointerDown}
                onKeyDown={(e) => {
                    const v = videoRef.current;
                    if (!v || !v.duration) return;
                    if (e.key === "ArrowRight") v.currentTime = Math.min(v.duration, v.currentTime + 5);
                    if (e.key === "ArrowLeft") v.currentTime = Math.max(0, v.currentTime - 5);
                }}
            >
                <div className="lectureRecordingProgressTrack">
                    <div
                        className="lectureRecordingProgressFill"
                        style={{ width: `${progress}%` }}
                    />
                </div>
                <p className="lectureRecordingProgressPct">
                    <p className="lectureRecordingProgressPctNum">{pct}</p>
                    <span
                        className={
                            progress >= 50
                                ? "lectureRecordingPctSym lectureRecordingPctSymOnFill"
                                : "lectureRecordingPctSym"
                        }
                    >
                        %
                    </span>
                </p>
                <p className="lectureRecordingProgressDur">{lecture.playerDurationLabel}</p>
            </div>
        </div>
    );
}
