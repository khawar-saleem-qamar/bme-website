import { useLocation, useSearchParams } from "react-router-dom";

export const BOARD_ROOM_TUTOR_SEGMENT = "tutor";

export const isTutorBoardRoom = (pathname) =>
    pathname.startsWith(`/board-room/${BOARD_ROOM_TUTOR_SEGMENT}`);

export const boardRoomPath = (sectionId, { tutor = false } = {}) => {
    const base = tutor ? `/board-room/${BOARD_ROOM_TUTOR_SEGMENT}` : "/board-room";
    return `${base}?section=${sectionId}`;
};

/** Use in board-room sections to branch tutor vs student UI. */
export function useBoardRoomContext() {
    const { pathname } = useLocation();
    const [searchParams] = useSearchParams();

    return {
        isTutorMode: isTutorBoardRoom(pathname),
        section: searchParams.get("section"),
    };
}
