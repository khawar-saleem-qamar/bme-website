import { useState, useEffect } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { firestore, auth } from "../firebase";
import { buildBoardRoomUrlFromItem } from "../Tutor/utils/tutorSubjectUtils";

/**
 * Loads active tutoring subscription subjects for access control and navbar routing.
 */
export function useTutorEnrolledSubjects() {
    const [tutorSubjectNames, setTutorSubjectNames] = useState([]);
    const [tutorSubjectIds, setTutorSubjectIds] = useState([]);
    const [hasActiveTutoring, setHasActiveTutoring] = useState(false);
    const [boardRoomUrl, setBoardRoomUrl] = useState("/board-room?section=board-room");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        let unsubUser = null;

        const attach = (uid) => {
            if (unsubUser) unsubUser();
            if (!uid) {
                setTutorSubjectNames([]);
                setTutorSubjectIds([]);
                setHasActiveTutoring(false);
                setBoardRoomUrl("/board-room?section=board-room");
                setLoading(false);
                return;
            }

            unsubUser = onSnapshot(
                doc(firestore, "users", uid),
                (snap) => {
                    if (cancelled) return;
                    const sub = snap.exists() ? snap.data()?.tutoringSubscription : null;
                    const items = Array.isArray(sub?.items) ? sub.items : [];
                    const active =
                        sub?.status === "active" && items.length > 0;

                    const names = items
                        .map((it) => (it?.itemName || "").trim())
                        .filter(Boolean);
                    const ids = items
                        .map((it) => it?.subjectId)
                        .filter(Boolean);

                    setTutorSubjectNames(names);
                    setTutorSubjectIds(ids);
                    setHasActiveTutoring(active);
                    if (active && items[0]) {
                        setBoardRoomUrl(buildBoardRoomUrlFromItem(items[0]));
                    } else {
                        setBoardRoomUrl("/board-room?section=board-room");
                    }
                    setLoading(false);
                },
                () => {
                    if (!cancelled) setLoading(false);
                }
            );
        };

        const unsubAuth = onAuthStateChanged(auth, (user) => {
            attach(user?.uid || localStorage.getItem("uid"));
        });

        return () => {
            cancelled = true;
            unsubAuth();
            if (unsubUser) unsubUser();
        };
    }, []);

    const isTutorSubjectByName = (name) => {
        const normalized = (name || "").trim().toLowerCase();
        if (!normalized) return false;
        return tutorSubjectNames.some(
            (n) => (n || "").trim().toLowerCase() === normalized
        );
    };

    const isTutorSubjectById = (id) => {
        if (!id) return false;
        return tutorSubjectIds.includes(id);
    };

    return {
        tutorSubjectNames,
        tutorSubjectIds,
        hasActiveTutoring,
        boardRoomUrl,
        loading,
        isTutorSubjectByName,
        isTutorSubjectById,
    };
}
