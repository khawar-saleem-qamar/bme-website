import {
    forwardRef,
    useEffect,
    useImperativeHandle,
    useMemo,
    useState,
} from "react";
import {
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    serverTimestamp,
    setDoc,
    writeBatch,
} from "firebase/firestore";
import toast from "react-hot-toast";
import { auth, firestore } from "../../../../firebase";
import "./specialistAboutSection3.css";
import TeachingSelectionDialog from "./TeachingSelectionDialog";

const TEACHING_RULES = [
    "You can select as many as you like. No conflicts of 30 minutes or less between subjects will be permitted.",
    "2 lectures per week for a 4 week period is the set standard across what you pick.",
    "Lecture minimum timeframe is 2hrs.",
];

const TEACHING_ACTIONS = [
    { id: "courses", label: "Select Courses You Want to Teach" },
    { id: "devices", label: "Select Devices You Want to Teach" },
    { id: "guides", label: "Select BMEssence Guides You Want to Teach" },
];

const CATEGORY_CONFIG = {
    courses: { subcollection: "selectedCourses", typeKey: "course" },
    devices: { subcollection: "selectedDevices", typeKey: "device" },
    guides: { subcollection: "selectedGuides", typeKey: "guide" },
};

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

const SpecialistAboutSection3 = forwardRef(function SpecialistAboutSection3(_, ref) {
    const [activeDialog, setActiveDialog] = useState(null);
    const [savedSelections, setSavedSelections] = useState({
        courses: null,
        devices: null,
        guides: null,
    });
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const uid = getUid();
        if (!uid) {
            setIsLoading(false);
            return;
        }

        let cancelled = false;
        (async () => {
            try {
                const next = { courses: null, devices: null, guides: null };
                for (const [key, cfg] of Object.entries(CATEGORY_CONFIG)) {
                    const snap = await getDocs(
                        collection(firestore, "tutorAccounts", uid, cfg.subcollection)
                    );
                    if (snap.empty) continue;
                    const selectedItems = [];
                    const schedules = {};
                    const idByName = {};
                    const imageByName = {};
                    snap.forEach((d) => {
                        const data = d.data();
                        const name = data.itemName;
                        if (!name) return;
                        selectedItems.push(name);
                        schedules[name] = {
                            days: data.schedules?.days ?? {},
                        };
                        idByName[name] = data.selectedItemId || d.id;
                        imageByName[name] = data.imageUrl || "";
                    });
                    if (selectedItems.length) {
                        next[key] = { selectedItems, schedules, idByName, imageByName };
                    }
                }
                if (!cancelled) setSavedSelections(next);
            } catch (err) {
                console.error("Failed to load teaching selections:", err);
                if (!cancelled) {
                    toast.error("Failed to load your saved selections.");
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const otherCategorySlots = useMemo(() => {
        if (!activeDialog) return [];
        const slots = [];
        for (const [key, sel] of Object.entries(savedSelections)) {
            if (key === activeDialog) continue;
            if (!sel?.selectedItems?.length) continue;
            for (const itemName of sel.selectedItems) {
                const days = sel.schedules?.[itemName]?.days ?? {};
                for (const [day, slot] of Object.entries(days)) {
                    if (slot?.start && slot?.end) {
                        slots.push({
                            category: key,
                            itemName,
                            day,
                            start: slot.start,
                            end: slot.end,
                        });
                    }
                }
            }
        }
        return slots;
    }, [activeDialog, savedSelections]);

  const handleConfirm = async (payload) => {
    const { type, selectedItems, schedules, catalogByName } = payload;
    const cfg = CATEGORY_CONFIG[type];
    if (!cfg) return { success: false };

    const uid = getUid();
    if (!uid) {
        toast.error("You're not signed in. Please create your tutor account first.");
        return { success: false };
    }

    const catalog = catalogByName ?? {};
    const prevState = savedSelections[type] || {};
    const prevItems = prevState.selectedItems ?? [];
    const prevIdByName = prevState.idByName ?? {};
    const prevImageByName = prevState.imageByName ?? {};

    const resolveForName = (name) => {
        const cat = catalog[name];
        const id = cat?.id || prevIdByName[name];
        const image = cat?.image ?? prevImageByName[name] ?? "";
        return { id, image };
    };

    // Validation
    for (const name of selectedItems) {
        if (!resolveForName(name).id) {
            toast.error(`Could not resolve ID for "${name}". Please try again.`);
            return { success: false };
        }
    }

    try {
        const batch = writeBatch(firestore);

        // Determine documents to delete
        const docIdsToDelete = new Set();
        for (const name of prevItems) {
            if (!selectedItems.includes(name)) {
                const prevId = prevIdByName[name];
                if (prevId) docIdsToDelete.add(prevId);
                continue;
            }

            const { id: currentId } = resolveForName(name);
            const prevId = prevIdByName[name];
            if (currentId && currentId !== prevId) {
                docIdsToDelete.add(prevId);
            }
        }

        // Delete old documents
        for (const docId of docIdsToDelete) {
            const docRef = doc(firestore, "tutorAccounts", uid, cfg.subcollection, docId);
            batch.delete(docRef);
        }

        // Prepare new/updated documents
        const nextIdByName = {};
        const nextImageByName = {};

        for (const name of selectedItems) {
            const { id: itemId, image: imageUrl } = resolveForName(name);
            nextIdByName[name] = itemId;
            nextImageByName[name] = imageUrl;

            const docRef = doc(firestore, "tutorAccounts", uid, cfg.subcollection, itemId);

            const data = {
                type: cfg.typeKey,
                selectedItemId: itemId,
                itemName: name,
                imageUrl,
                schedules: { days: schedules[name]?.days ?? {} },
                updatedAt: serverTimestamp(),
            };

            // Only add createdAt if document doesn't exist yet
            const docSnap = await getDoc(docRef);
            if (!docSnap.exists()) {
                data.createdAt = serverTimestamp();
            }

            batch.set(docRef, data, { merge: true });
        }

        // Update main tutor account document
        const teachingSelections = [];
        const updatedSelections = { ...savedSelections };

        if (selectedItems.length > 0) {
            updatedSelections[type] = {
                selectedItems,
                schedules,
                idByName: nextIdByName,
                imageByName: nextImageByName,
            };

            const c = CATEGORY_CONFIG[type];
            for (const name of selectedItems) {
                teachingSelections.push({
                    type: c.typeKey,
                    selectedItemId: nextIdByName[name],
                    itemName: name,
                    imageUrl: nextImageByName[name],
                });
            }
        } else {
            delete updatedSelections[type];
        }

        const mainDocRef = doc(firestore, "tutorAccounts", uid);
        batch.set(mainDocRef, { teachingSelections }, { merge: true });

        // Commit all changes in one batch
        await batch.commit();

        // Update local state
        setSavedSelections(updatedSelections);

        toast.success(
            `${cfg.typeKey.charAt(0).toUpperCase()}${cfg.typeKey.slice(1)}s saved successfully.`
        );

        return { success: true };
    } catch (err) {
        console.error("Failed to save teaching selections:", err);
        toast.error(err?.message || "Failed to save your selections. Please try again.");
        return { success: false };
    }
};

    useImperativeHandle(ref, () => ({
        save: async () => {
            const hasAny = Object.values(savedSelections).some(
                (sel) => sel?.selectedItems?.length > 0
            );
            if (!hasAny) {
                toast.error("Please select at least one course, device, or guide to teach.");
                return { success: false };
            }

            const uid = getUid();
            if (uid) {
                try {
                    await setDoc(
                        doc(firestore, "tutorAccounts", uid),
                        { teaching_completed_at: serverTimestamp() },
                        { merge: true }
                    );
                } catch (err) {
                    console.error("Failed to mark teaching as completed:", err);
                }
            }

            return { success: true };
        },
    }));

    const isCategorySaved = (key) =>
        Boolean(savedSelections[key]?.selectedItems?.length);

    return (
        <div className="specialistAboutSection3">
            <p className="specialistAboutTeachingSectionTag">
                Section <span>1</span>/2
            </p>

            <h2 className="specialistAboutTeachingHeading">
                Subjects From BMEssentia&apos;s Library<span>:</span>
            </h2>

            <ul className="specialistAboutTeachingRules">
                {TEACHING_RULES.map((text, index) => (
                    <li key={index}>
                        <span className="specialistAboutTeachingRuleNum">{index + 1}</span>
                        <span className="specialistAboutTeachingRuleText">{text}</span>
                    </li>
                ))}
            </ul>

            <p className="specialistAboutTeachingQuestion">
                What do you want to teach<span>?</span>
            </p>

            <div className="specialistAboutTeachingButtons">
                <div className="specialistAboutTeachingButtonsRow">
                    {TEACHING_ACTIONS.slice(0, 2).map((action) => (
                        <button
                            key={action.id}
                            type="button"
                            className={`specialistAboutTeachingBtn ${isCategorySaved(action.id) ? "specialistAboutTeachingBtn--saved" : ""}`}
                            onClick={() => setActiveDialog(action.id)}
                            disabled={isLoading}
                        >
                            {action.label}
                            {isCategorySaved(action.id) && (
                                <span className="specialistAboutTeachingBtnCount">
                                    {" "}
                                    ({savedSelections[action.id].selectedItems.length})
                                </span>
                            )}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    className={`specialistAboutTeachingBtn ${isCategorySaved("guides") ? "specialistAboutTeachingBtn--saved" : ""}`}
                    onClick={() => setActiveDialog("guides")}
                    disabled={isLoading}
                >
                    {TEACHING_ACTIONS[2].label}
                    {isCategorySaved("guides") && (
                        <span className="specialistAboutTeachingBtnCount">
                            {" "}
                            ({savedSelections.guides.selectedItems.length})
                        </span>
                    )}
                </button>
            </div>

            <TeachingSelectionDialog
                type={activeDialog}
                isOpen={Boolean(activeDialog)}
                initialData={activeDialog ? savedSelections[activeDialog] : null}
                otherCategorySlots={otherCategorySlots}
                onClose={() => setActiveDialog(null)}
                onConfirm={handleConfirm}
            />
        </div>
    );
});

export default SpecialistAboutSection3;
