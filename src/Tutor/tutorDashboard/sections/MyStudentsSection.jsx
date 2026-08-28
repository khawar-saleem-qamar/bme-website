import { useEffect, useMemo, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { auth, firestore } from "../../../firebase";
import "./tutorDashboardSections.css";
import "./myStudentsSection.css";

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
];

const MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

const STATUS_LABELS = {
    active: "Active",
    pending: "Assignment Pending",
    inactive: "Inactive",
    expired: "Expired",
};

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

function formatOrdinal(n) {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function toJsDate(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") return value.toDate();
    if (value instanceof Date) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatLastActive(value) {
    const date = toJsDate(value);
    if (!date) return "—";
    return `${MONTH_NAMES[date.getMonth()]} ${formatOrdinal(date.getDate())}`;
}

function normalizeStatus(status) {
    if (!status) return "active";
    return String(status).toLowerCase();
}

function statusLabel(status) {
    const key = normalizeStatus(status);
    if (STATUS_LABELS[key]) return STATUS_LABELS[key];
    return key.charAt(0).toUpperCase() + key.slice(1);
}

function normalizeSubjectType(subjectType, subcollection) {
    if (subjectType) return String(subjectType).toLowerCase();
    if (subcollection === "selectedCourses") return "course";
    if (subcollection === "selectedDevices") return "device";
    if (subcollection === "selectedGuides") return "guide";
    return "course";
}

export default function MyStudentsSection() {
    const [students, setStudents] = useState([]);
    const [subjects, setSubjects] = useState([]);
    const [activeFilter, setActiveFilter] = useState("all");
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const uid = getUid();
        if (!uid) {
            setIsLoading(false);
            return undefined;
        }

        let cancelled = false;

        (async () => {
            try {
                const collectedSubjects = [];
                const collectedStudents = [];

                for (const sub of SUBJECT_SUBCOLLECTIONS) {
                    const subjectSnap = await getDocs(
                        collection(firestore, "tutorAccounts", uid, sub)
                    );

                    const studentFetches = [];
                    subjectSnap.forEach((subjectDoc) => {
                        const subjectData = subjectDoc.data();
                        if (!subjectData?.itemName) return;

                        const subjectInfo = {
                            id: subjectDoc.id,
                            itemName: subjectData.itemName,
                            type: normalizeSubjectType(
                                subjectData.type,
                                sub
                            ),
                            subcollection: sub,
                        };
                        collectedSubjects.push(subjectInfo);

                        studentFetches.push(
                            getDocs(
                                query(
                                    collection(
                                        firestore,
                                        "tutorAccounts",
                                        uid,
                                        sub,
                                        subjectDoc.id,
                                        "activeCohort"
                                    ),
                                    where("cohortActivated", "==", true)
                                )
                            )
                                .then(async (cohortSnap) => {
                                    const cohortStudentFetches = [];

                                    cohortSnap.forEach((cohortDoc) => {
                                        cohortStudentFetches.push(
                                            getDocs(
                                                collection(
                                                    firestore,
                                                    "tutorAccounts",
                                                    uid,
                                                    sub,
                                                    subjectDoc.id,
                                                    "activeCohort",
                                                    cohortDoc.id,
                                                    "students"
                                                )
                                            )
                                                .then((studentSnap) => {
                                                    studentSnap.forEach(
                                                        (studentDoc) => {
                                                            const data =
                                                                studentDoc.data();
                                                            if (!data) return;
                                                            collectedStudents.push(
                                                                {
                                                                    id: studentDoc.id,
                                                                    subjectDocId:
                                                                        subjectDoc.id,
                                                                    cohortId:
                                                                        cohortDoc.id,
                                                                    subcollection:
                                                                        sub,
                                                                    name:
                                                                        data.name ||
                                                                        data.email ||
                                                                        "Unnamed student",
                                                                    email:
                                                                        data.email ||
                                                                        "",
                                                                    cohortLabel:
                                                                        data.itemName ||
                                                                        subjectInfo.itemName,
                                                                    subjectId:
                                                                        data.subjectId ||
                                                                        subjectDoc.id,
                                                                    subjectType:
                                                                        normalizeSubjectType(
                                                                            data.subjectType,
                                                                            sub
                                                                        ),
                                                                    status: normalizeStatus(
                                                                        data.status
                                                                    ),
                                                                    enrolledAt:
                                                                        data.enrolledAt ||
                                                                        null,
                                                                }
                                                            );
                                                        }
                                                    );
                                                })
                                                .catch((err) => {
                                                    console.error(
                                                        `Failed to load students for ${sub}/${subjectDoc.id}/activeCohort/${cohortDoc.id}:`,
                                                        err
                                                    );
                                                })
                                        );
                                    });

                                    await Promise.all(cohortStudentFetches);
                                })
                                .catch((err) => {
                                    console.error(
                                        `Failed to load active cohort for ${sub}/${subjectDoc.id}:`,
                                        err
                                    );
                                })
                        );
                    });

                    await Promise.all(studentFetches);
                }

                if (!cancelled) {
                    setSubjects(collectedSubjects);
                    setStudents(collectedStudents);
                    setIsLoading(false);
                }
            } catch (err) {
                console.error("Failed to load tutor students:", err);
                if (!cancelled) setIsLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const cohortFilters = useMemo(() => {
        const filters = [{ id: "all", label: "All Cohorts" }];
        const seen = new Set();
        subjects.forEach((s) => {
            if (!s?.id || seen.has(s.id)) return;
            seen.add(s.id);
            filters.push({ id: s.id, label: s.itemName });
        });
        return filters;
    }, [subjects]);

    const filteredStudents = useMemo(() => {
        if (activeFilter === "all") return students;
        return students.filter((s) => s.subjectId === activeFilter);
    }, [students, activeFilter]);

    const renderStudentsBody = () => {
        if (isLoading) {
            return Array.from({ length: 3 }).map((_, idx) => (
                <SkeletonStudentRow key={idx} />
            ));
        }
        if (!filteredStudents.length) {
            return (
                <p className="myStudentsEmpty">
                    No students enrolled yet.
                </p>
            );
        }
        return filteredStudents.map((student, idx) => (
            <div
                key={`${student.subcollection}-${student.subjectDocId}-${student.cohortId}-${student.id}`}
                className="myStudentsTableRow"
                role="row"
            >
                <span
                    className="myStudentsCol myStudentsCol--index"
                    role="cell"
                >
                    {idx + 1}
                </span>
                <span
                    className="myStudentsCol myStudentsCol--name"
                    role="cell"
                >
                    {student.name}
                </span>
                <span
                    className={`myStudentsCol myStudentsCol--cohort myStudentsCol--cohort-${student.subjectType}`}
                    role="cell"
                >
                    {student.cohortLabel}
                </span>
                <span
                    className="myStudentsCol myStudentsCol--lectures myStudentsCol--accent"
                    role="cell"
                >
                    <span> 0</span> of 2
                </span>
                <span
                    className="myStudentsCol myStudentsCol--assignments myStudentsCol--accent"
                    role="cell"
                >
                    <span> 0</span> of 2
                </span>
                <span
                    className="myStudentsCol myStudentsCol--active"
                    role="cell"
                >
                    {formatLastActive(student.enrolledAt)}
                </span>
                <span
                    className={`myStudentsCol myStudentsCol--status myStudentsCol--status-${student.status}`}
                    role="cell"
                >
                    {statusLabel(student.status)}
                </span>
            </div>
        ));
    };

    return (
        <div className="tutorDashboardSection myStudentsSection">
            {isLoading ? (
                <div className="myStudentsShimmer myStudentsShimmer--title" />
            ) : (
                <h2>
                    My Students<span>.</span>
                </h2>
            )}
            {isLoading ? (
                <div className="myStudentsShimmer myStudentsShimmer--lead" />
            ) : (
                <p className="tutorDashboardSectionLead">
                    Every student across all your cohorts. Track attendance, submissions, and progress.
                </p>
            )}

            <div className="myStudentsFilters">
                {isLoading
                    ? Array.from({ length: 3 }).map((_, idx) => (
                          <div
                              key={idx}
                              className="myStudentsShimmer myStudentsShimmer--filter"
                          />
                      ))
                    : cohortFilters.map((filter) => (
                          <button
                              key={filter.id}
                              type="button"
                              className={
                                  activeFilter === filter.id
                                      ? "myStudentsFilterBtn myStudentsFilterBtn--active"
                                      : "myStudentsFilterBtn"
                              }
                              onClick={() => setActiveFilter(filter.id)}
                          >
                              {filter.label}
                          </button>
                      ))}
            </div>

            <div className="myStudentsTableWrap">
                <div className="myStudentsTable" role="table">
                    <div className="myStudentsTableHead" role="row">
                        <span className="myStudentsCol myStudentsCol--index" role="columnheader" />
                        <span className="myStudentsCol myStudentsCol--name" role="columnheader">
                            Student Name
                        </span>
                        <span className="myStudentsCol myStudentsCol--cohort" role="columnheader">
                            Cohort
                        </span>
                        <span className="myStudentsCol myStudentsCol--lectures" role="columnheader">
                            Lectures Attended
                        </span>
                        <span className="myStudentsCol myStudentsCol--assignments" role="columnheader">
                            Assignments Submitted
                        </span>
                        <span className="myStudentsCol myStudentsCol--active" role="columnheader">
                            Last Active
                        </span>
                        <span className="myStudentsCol myStudentsCol--status" role="columnheader">
                            Status
                        </span>
                    </div>

                   <div className="myStudentsRowMain">
                     {renderStudentsBody()}
                   </div>
                </div>
            </div>
        </div>
    );
}

function SkeletonStudentRow() {
    return (
        <div className="myStudentsTableRow" role="row">
            <span className="myStudentsCol myStudentsCol--index" role="cell">
                <span className="myStudentsShimmer myStudentsShimmer--cellIndex" />
            </span>
            <span className="myStudentsCol myStudentsCol--name" role="cell">
                <span className="myStudentsShimmer myStudentsShimmer--cellName" />
            </span>
            <span className="myStudentsCol myStudentsCol--cohort" role="cell">
                <span className="myStudentsShimmer myStudentsShimmer--cellCohort" />
            </span>
            <span className="myStudentsCol myStudentsCol--lectures" role="cell">
                <span className="myStudentsShimmer myStudentsShimmer--cell" />
            </span>
            <span className="myStudentsCol myStudentsCol--assignments" role="cell">
                <span className="myStudentsShimmer myStudentsShimmer--cell" />
            </span>
            <span className="myStudentsCol myStudentsCol--active" role="cell">
                <span className="myStudentsShimmer myStudentsShimmer--cell" />
            </span>
            <span className="myStudentsCol myStudentsCol--status" role="cell">
                <span className="myStudentsShimmer myStudentsShimmer--cellStatus" />
            </span>
        </div>
    );
}
