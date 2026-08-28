/** Shared lecture library metadata (grid + recording player). */
export const LECTURES = [
    {
        id: "1",
        lectureNum: "1",
        title: "MRI Physics and Signal Generation",
        meta: "July 2nd 2026 · 1 hr 24 mins",
        status: "watched",
        playerDurationLabel: "1 hr 20 mins",
        /** Demo clip for custom controls (short). Replace with real recording URLs when available. */
        videoSrc:
            "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    },
    {
        id: "2",
        lectureNum: "2",
        title: "Magnetic Field Gradients and Spatial Encoding",
        meta: "July 5th 2026 · 1 hr 18 mins",
        status: "new",
        playerDurationLabel: "1 hr 18 mins",
        videoSrc:
            "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    },
];

export function getLectureById(id) {
    return LECTURES.find((l) => l.id === String(id)) || null;
}
