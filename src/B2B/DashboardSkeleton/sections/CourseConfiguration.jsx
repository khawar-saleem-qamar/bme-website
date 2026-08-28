import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  writeBatch,
  onSnapshot,
} from "firebase/firestore";
import { firestore } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import {
  buildSelectedCourseDoc,
  buildStudentAnalyticsDoc,
  buildSeatAssignmentEntry,
  getAssignmentStatus,
  toDate,
  MATERIAL_TYPES,
  MATERIAL_TYPE_LABELS,
  MATERIAL_SEAT_FIELDS,
  getMaterialDocId,
  parseMaterialDocId,
} from "../../../utils/professorCourseUtils";
import { refreshAnalyticsProgressFromTopicReads } from "../../../utils/syncProfessorStudentProgress";
import {
  parseStudentEmailsFromCsv,
  matchCsvEmailsToStudents,
  downloadStudentCsvTemplate,
} from "../../../utils/studentCsvUtils";
import "../../../userDashbord/seatControl/seatControl.css";
import "./CourseConfiguration.css";

/**
 * Material Configuration — required section for sub-admins (professors).
 * Assign courses, devices, and BMEssence modules to institute students with
 * start/end windows and track performance under
 * institutesAnalytics/{instituteId}/professors/{professorId}/selectedCourses/...
 */
export default function CourseConfiguration({
  isEnterprise = true,
}) {
  const uid = localStorage.getItem("uid");
  const instituteId =
    localStorage.getItem("instituteId") || uid;

  const [courses, setCourses] = useState([]);
  const [devices, setDevices] = useState([]);
  const [bmessenceModules, setBmessenceModules] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedMaterials, setSelectedMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [professorEmail, setProfessorEmail] = useState("");
  const [professorName, setProfessorName] = useState("");

  const [view, setView] = useState("catalog"); // catalog | assign | track
  const [catalogTab, setCatalogTab] = useState("all"); // all | course | device | bmessence
  const [activeMaterial, setActiveMaterial] = useState(null);
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [trackCourse, setTrackCourse] = useState(null);
  const [trackStudents, setTrackStudents] = useState([]);
  const [trackLoading, setTrackLoading] = useState(false);
  const [csvImportResult, setCsvImportResult] = useState(null);
  const [csvListExpanded, setCsvListExpanded] = useState(null);
  const [csvUploading, setCsvUploading] = useState(false);
  const csvFileInputRef = useRef(null);

  const toDatetimeLocalValue = (d = new Date()) => {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  useEffect(() => {
    if (!uid || !instituteId) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    const load = async () => {
      try {
        const [coursesSnap, devicesSnap, bmessenceSnap, studentsSnap, userSnap] =
          await Promise.all([
          getDocs(collection(firestore, "courses")),
          getDocs(collection(firestore, "products")),
          getDocs(collection(firestore, "bmessence_module")),
          getDocs(
            collection(firestore, "Institutional", instituteId, "allUsers")
          ),
          getDoc(doc(firestore, "users", uid)),
        ]);
        if (cancelled) return;

        const courseList = coursesSnap.docs
          .filter((d) => d.data()?.isDeleted !== true)
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: data.title || data.courseTitle || "Untitled",
              image: data.icon || data.courseImage || null,
              description: data.description || "",
              year: data.year || "",
            };
          })
          .sort((a, b) => a.title.localeCompare(b.title));

        const deviceList = devicesSnap.docs
          .filter((d) => d.data()?.isDeleted !== true)
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              materialType: MATERIAL_TYPES.DEVICE,
              title: data.productName || "Untitled device",
              image: data.thumbnail || null,
              description: data.description || "",
            };
          })
          .sort((a, b) => a.title.localeCompare(b.title));

        const bmessenceList = bmessenceSnap.docs
          .map((d) => {
            const data = d.data();
            const title =
              data.title ||
              data.video?.title ||
              data.pdf?.fileName ||
              "Untitled module";
            const thumbnailUrl =
              data.thumbnailUrl || data.video?.thumbnailUrl || null;
            return {
              id: d.id,
              materialType: MATERIAL_TYPES.BMESSENCE,
              title,
              image: thumbnailUrl,
              description: data.description || data.video?.description || "",
            };
          })
          .filter((m) => m.title)
          .sort((a, b) => a.title.localeCompare(b.title));

        const studentList = studentsSnap.docs.map((d) => ({
          id: d.id,
          userId: d.id,
          email: d.data()?.email || "",
          name: d.data()?.name || "",
          banned: d.data()?.banned === true,
          ...d.data(),
        }));

        if (userSnap.exists()) {
          const u = userSnap.data();
          setProfessorEmail((u.email || "").toLowerCase());
          setProfessorName(u.name || "");
        }

        setCourses(courseList);
        setDevices(deviceList);
        setBmessenceModules(bmessenceList);
        setStudents(studentList.filter((s) => !s.banned));
      } catch (err) {
        console.error(err);
        toast.error("Failed to load materials or students.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [uid, instituteId]);

  useEffect(() => {
    if (!uid || !instituteId) return;
    const ref = collection(
      firestore,
      "institutesAnalytics",
      instituteId,
      "professors",
      uid,
      "selectedCourses"
    );
    const unsub = onSnapshot(
      ref,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) =>
          String(b.updatedAt || b.createdAt || "").localeCompare(
            String(a.updatedAt || a.createdAt || "")
          )
        );
        setSelectedMaterials(list);
      },
      (err) => {
        console.error(err);
      }
    );
    return () => unsub();
  }, [uid, instituteId]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        (s.email || "").toLowerCase().includes(q) ||
        (s.name || "").toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const findExistingAssignment = (item, materialType) => {
    const type = materialType || item.materialType || MATERIAL_TYPES.COURSE;
    const itemId = item.id;
    return selectedMaterials.find((m) => {
      const parsed = parseMaterialDocId(m.id || m.courseId, m);
      return parsed.materialType === type && parsed.itemId === itemId;
    });
  };

  const openAssign = (item, materialType = MATERIAL_TYPES.COURSE) => {
    const type = materialType || item.materialType || MATERIAL_TYPES.COURSE;
    setActiveMaterial({ ...item, materialType: type });
    const existing = findExistingAssignment(item, type);
    if (existing?.startAt) {
      const s = toDate(existing.startAt);
      setStartAt(s ? toDatetimeLocalValue(s) : toDatetimeLocalValue());
    } else {
      setStartAt(toDatetimeLocalValue());
    }
    if (existing?.endAt) {
      const e = toDate(existing.endAt);
      setEndAt(e ? toDatetimeLocalValue(e) : "");
    } else {
      const end = new Date();
      end.setDate(end.getDate() + 30);
      setEndAt(toDatetimeLocalValue(end));
    }
    setSelectedStudentIds(
      Array.isArray(existing?.studentIds) ? [...existing.studentIds] : []
    );
    setStudentSearch("");
    setCsvImportResult(null);
    setCsvListExpanded(null);
    setView("assign");
  };

  const toggleStudent = (id) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const ids = filteredStudents.map((s) => s.id);
    setSelectedStudentIds((prev) => {
      const set = new Set(prev);
      ids.forEach((id) => set.add(id));
      return [...set];
    });
  };

  const clearStudents = () => {
    setSelectedStudentIds([]);
    setCsvImportResult(null);
    setCsvListExpanded(null);
  };

  const handleCsvUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      toast.error("Please upload a .csv file.");
      return;
    }

    setCsvUploading(true);
    try {
      const text = await file.text();
      const emails = parseStudentEmailsFromCsv(text);
      if (emails.length === 0) {
        toast.error("CSV is empty or has no email rows.");
        return;
      }

      const result = matchCsvEmailsToStudents(emails, students);
      if (result.matched.length === 0 && result.ignored.length === 0) {
        toast.error("No valid emails found in the CSV.");
        return;
      }

      setSelectedStudentIds((prev) => {
        const set = new Set(prev);
        result.matched.forEach((s) => set.add(s.id));
        return [...set];
      });

      setCsvImportResult({
        ...result,
        fileName: file.name,
        importedAt: new Date().toISOString(),
      });
      setCsvListExpanded(null);

      const parts = [];
      if (result.matched.length) {
        parts.push(`${result.matched.length} selected`);
      }
      if (result.ignored.length) {
        parts.push(`${result.ignored.length} not in institute`);
      }
      if (result.duplicates.length) {
        parts.push(`${result.duplicates.length} duplicate row(s) skipped`);
      }
      toast.success(`CSV processed: ${parts.join(" · ")}.`);
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to read CSV file.");
    } finally {
      setCsvUploading(false);
    }
  };

  const toggleCsvList = (key) => {
    setCsvListExpanded((prev) => (prev === key ? null : key));
  };

  const ensureProfessorDoc = async () => {
    const profRef = doc(
      firestore,
      "institutesAnalytics",
      instituteId,
      "professors",
      uid
    );
    await setDoc(
      profRef,
      {
        professorId: uid,
        email: professorEmail || null,
        name: professorName || null,
        instituteId,
        role: "sub",
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
      { merge: true }
    );
  };

  const handleAssign = async () => {
    if (!activeMaterial || !uid || !instituteId) return;
    if (!startAt || !endAt) {
      toast.error("Select start and end date/time.");
      return;
    }
    const start = new Date(startAt);
    const end = new Date(endAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      toast.error("Invalid dates.");
      return;
    }
    if (end.getTime() <= start.getTime()) {
      toast.error("End time must be after start time.");
      return;
    }
    if (selectedStudentIds.length === 0) {
      toast.error("Select at least one student.");
      return;
    }

    const materialType =
      activeMaterial.materialType || MATERIAL_TYPES.COURSE;
    const itemId = activeMaterial.id;
    const docId = getMaterialDocId(materialType, itemId);
    const seatField = MATERIAL_SEAT_FIELDS[materialType];

    setSaving(true);
    try {
      await ensureProfessorDoc();

      await setDoc(
        doc(firestore, "institutesAnalytics", instituteId),
        {
          instituteId,
          updatedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
        { merge: true }
      );

      const materialRef = doc(
        firestore,
        "institutesAnalytics",
        instituteId,
        "professors",
        uid,
        "selectedCourses",
        docId
      );

      const materialDoc = buildSelectedCourseDoc({
        courseId: materialType === MATERIAL_TYPES.COURSE ? itemId : null,
        itemId,
        materialType,
        title: activeMaterial.title,
        image: activeMaterial.image,
        startAt: start,
        endAt: end,
        professorId: uid,
        professorEmail,
        studentIds: selectedStudentIds,
      });

      const existingSnap = await getDoc(materialRef);
      if (existingSnap.exists() && existingSnap.data()?.createdAt) {
        materialDoc.createdAt = existingSnap.data().createdAt;
      }

      await setDoc(materialRef, materialDoc, { merge: true });

      const CHUNK = 40;
      for (let i = 0; i < selectedStudentIds.length; i += CHUNK) {
        const chunk = selectedStudentIds.slice(i, i + CHUNK);

        const existingStudentSnaps = await Promise.all(
          chunk.map((studentId) =>
            getDoc(
              doc(
                firestore,
                "institutesAnalytics",
                instituteId,
                "professors",
                uid,
                "selectedCourses",
                docId,
                "students",
                studentId
              )
            )
          )
        );
        const seatSnaps = await Promise.all(
          chunk.map((studentId) =>
            getDoc(
              doc(
                firestore,
                "Institutional",
                instituteId,
                "allUsers",
                studentId
              )
            )
          )
        );

        const batch = writeBatch(firestore);

        chunk.forEach((studentId, idx) => {
          const student = students.find((s) => s.id === studentId) || {};
          const studentRef = doc(
            firestore,
            "institutesAnalytics",
            instituteId,
            "professors",
            uid,
            "selectedCourses",
            docId,
            "students",
            studentId
          );
          const existingStudent = existingStudentSnaps[idx];
          const analytics = buildStudentAnalyticsDoc({
            studentId,
            email: student.email,
            name: student.name,
            courseId: materialType === MATERIAL_TYPES.COURSE ? itemId : null,
            itemId,
            materialType,
            title: activeMaterial.title,
            startAt: start,
            endAt: end,
            professorId: uid,
            instituteId,
          });

          if (existingStudent.exists()) {
            const prev = existingStudent.data();
            const snapshots = Array.isArray(prev.previousProgressSnapshots)
              ? [...prev.previousProgressSnapshots]
              : [];
            snapshots.push({
              at: new Date().toISOString(),
              progressPercent: prev.progressPercent || 0,
              completed: prev.completed === true,
              timeSpentSeconds: prev.timeSpentSeconds || 0,
              timeSpentByDay: prev.timeSpentByDay || {},
              progressHistory: prev.progressHistory || [],
              startAt: prev.startAt,
              endAt: prev.endAt,
            });
            analytics.previousProgressSnapshots = snapshots;
            analytics.progressPercent = 0;
            analytics.completed = false;
            analytics.completedAt = null;
            analytics.timeSpentSeconds = 0;
            analytics.timeSpentByDay = {};
            analytics.progressHistory = [
              {
                at: new Date().toISOString(),
                progressPercent: 0,
                note: "Re-assigned / new window",
              },
            ];
          }

          batch.set(studentRef, analytics, { merge: true });

          const seatRef = doc(
            firestore,
            "Institutional",
            instituteId,
            "allUsers",
            studentId
          );
          const seatSnap = seatSnaps[idx];
          const seatData = seatSnap.exists() ? seatSnap.data() : {};
          const baselineRole =
            seatData.professorCourseLock === true &&
            seatData.assignedRole === "course_focused" &&
            !seatData.roleAssignedAt
              ? "no_access"
              : seatData.assignedRole || "no_access";
          const prevAssignments = seatData?.[seatField]
            ? { ...seatData[seatField] }
            : {};
          prevAssignments[itemId] = buildSeatAssignmentEntry({
            courseId: materialType === MATERIAL_TYPES.COURSE ? itemId : null,
            itemId,
            materialType,
            title: activeMaterial.title,
            image: activeMaterial.image,
            startAt: start,
            endAt: end,
            professorId: uid,
            professorEmail,
            instituteId,
          });

          const seatUpdate = {
            [seatField]: prevAssignments,
            professorCourseLock: true,
            assignedRole: baselineRole,
          };
          batch.set(seatRef, seatUpdate, { merge: true });

          const userMirrorRef = doc(firestore, "users", studentId);
          batch.set(
            userMirrorRef,
            {
              ...seatUpdate,
              isStudent: true,
              instituteId,
              institutionalOrgId: instituteId,
              institutionalSeatUser: true,
            },
            { merge: true }
          );
        });

        await batch.commit();
      }

      const typeLabel =
        MATERIAL_TYPE_LABELS[materialType] || "Material";
      toast.success(
        `Assigned “${activeMaterial.title}” (${typeLabel}) to ${selectedStudentIds.length} student${selectedStudentIds.length === 1 ? "" : "s"}. You can select another item next.`
      );
      setView("catalog");
      setActiveMaterial(null);
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to assign material.");
    } finally {
      setSaving(false);
    }
  };

  const openTrack = async (material) => {
    setTrackCourse(material);
    setView("track");
    setTrackLoading(true);
    const parsed = parseMaterialDocId(material.id || material.courseId, material);
    const docId = getMaterialDocId(parsed.materialType, parsed.itemId);
    const courseId = parsed.itemId;
    try {
      const snap = await getDocs(
        collection(
          firestore,
          "institutesAnalytics",
          instituteId,
          "professors",
          uid,
          "selectedCourses",
          docId,
          "students"
        )
      );
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      // Refresh each student from the same topicRead formula as /course-introduction
      const refreshed = await Promise.all(
        list.map(async (s) => {
          const studentId = s.studentId || s.id;
          try {
            const live = await refreshAnalyticsProgressFromTopicReads({
              instituteId,
              professorId: uid,
              courseId,
              studentId,
              isBasicCourse: false,
              title: material.title || "",
            });
            if (!live) return s;
            return {
              ...s,
              progressPercent: live.percentage,
              completed: live.percentage >= 100 || s.completed === true,
              completedTopics: live.completedTopics,
              totalTopics: live.totalTopics,
              progressSource: "topicRead",
              courseAnalytics: {
                ...(s.courseAnalytics || {}),
                courseId,
                progressPercent: live.percentage,
                completed: live.percentage >= 100 || s.completed === true,
                completedTopics: live.completedTopics,
                totalTopics: live.totalTopics,
                progressSource: "topicRead",
              },
            };
          } catch (err) {
            console.error("Progress refresh failed for", studentId, err);
            return s;
          }
        })
      );

      refreshed.sort(
        (a, b) => (b.progressPercent || 0) - (a.progressPercent || 0)
      );
      setTrackStudents(refreshed);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load student performance.");
      setTrackStudents([]);
    } finally {
      setTrackLoading(false);
    }
  };

  const markExpiredIfNeeded = useCallback(async (material) => {
    const status = getAssignmentStatus(material);
    if (status !== "expired" || material.status === "expired") return;
    const parsed = parseMaterialDocId(material.id || material.courseId, material);
    const docId = getMaterialDocId(parsed.materialType, parsed.itemId);
    try {
      await updateDoc(
        doc(
          firestore,
          "institutesAnalytics",
          instituteId,
          "professors",
          uid,
          "selectedCourses",
          docId
        ),
        { status: "expired", updatedAt: new Date().toISOString() }
      );
    } catch {
      // ignore
    }
  }, [instituteId, uid]);

  useEffect(() => {
    selectedMaterials.forEach((c) => {
      if (getAssignmentStatus(c) === "expired" && c.status !== "expired") {
        markExpiredIfNeeded(c);
      }
    });
  }, [selectedMaterials, markExpiredIfNeeded]);

  const renderMaterialCard = (item, { configured = false, assignment = null } = {}) => {
    const materialType = item.materialType || assignment?.materialType || MATERIAL_TYPES.COURSE;
    const status = assignment ? getAssignmentStatus(assignment) : null;
    const payload = {
      id: item.id,
      title: item.title,
      image: item.image,
      materialType,
    };

    return (
      <div
        key={`${materialType}-${item.id}`}
        role="button"
        tabIndex={0}
        className={`courseConfig__card courseConfig__card--clickable${configured ? ` courseConfig__card--configured courseConfig__card--${status}` : ""}`}
        onClick={() => openAssign(payload, materialType)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openAssign(payload, materialType);
          }
        }}
      >
        <div className="courseConfig__cardMedia">
          {item.image ? (
            <img src={item.image} alt={item.title} />
          ) : (
            <div className="courseConfig__cardPlaceholder">
              {(item.title || "?").slice(0, 1)}
            </div>
          )}
          <span className={`courseConfig__typeBadge courseConfig__typeBadge--${materialType}`}>
            {MATERIAL_TYPE_LABELS[materialType]}
          </span>
          {configured && status && (
            <span
              className={`courseConfig__statusBadge courseConfig__statusBadge--${status}`}
            >
              {status}
            </span>
          )}
        </div>
        <div className="courseConfig__cardBody">
          <h3 className="courseConfig__cardTitle">{item.title || "Untitled"}</h3>
          {configured ? (
            <>
              <p className="courseConfig__cardMeta">
                {assignment?.studentCount || (assignment?.studentIds || []).length || 0}{" "}
                students
              </p>
              <p className="courseConfig__cardMeta">
                {toDate(assignment?.startAt)
                  ? toDate(assignment.startAt).toLocaleString()
                  : "—"}{" "}
                →{" "}
                {toDate(assignment?.endAt)
                  ? toDate(assignment.endAt).toLocaleString()
                  : "—"}
              </p>
            </>
          ) : item.year ? (
            <p className="courseConfig__cardMeta">{item.year}</p>
          ) : null}
          <div className="courseConfig__cardActions">
            <button
              type="button"
              className="allUsers__saveButton"
              onClick={(e) => {
                e.stopPropagation();
                openAssign(payload, materialType);
              }}
            >
              {configured
                ? status === "expired"
                  ? "Re-assign"
                  : "Edit assign"
                : "Configure & assign"}
            </button>
            {configured && materialType === MATERIAL_TYPES.COURSE && (
              <button
                type="button"
                className="seatControl__copyBtn"
                onClick={(e) => {
                  e.stopPropagation();
                  openTrack(assignment);
                }}
              >
                Track performance
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const catalogSections = useMemo(() => {
    const courseItems = courses.map((c) => ({ ...c, materialType: MATERIAL_TYPES.COURSE }));
    const deviceItems = devices;
    const bmessenceItems = bmessenceModules;

    if (catalogTab === "course") return [{ title: "All courses", items: courseItems }];
    if (catalogTab === "device") return [{ title: "All devices", items: deviceItems }];
    if (catalogTab === "bmessence") {
      return [{ title: "All BMEssence modules", items: bmessenceItems }];
    }
    return [
      { title: "All courses", items: courseItems },
      { title: "All devices", items: deviceItems },
      { title: "All BMEssence modules", items: bmessenceItems },
    ];
  }, [catalogTab, courses, devices, bmessenceModules]);

  if (loading) {
    return (
      <div className="courseConfig seatControl">
        <Toaster position="top-center" />
        <div className="seatControl__loading">Loading material configuration…</div>
      </div>
    );
  }

  if (!instituteId || !uid) {
    return (
      <div className="courseConfig seatControl">
        <Toaster position="top-center" />
        <p className="courseConfig__locked">
          Sign in as an organization admin to configure materials.
        </p>
      </div>
    );
  }

  return (
    <div className="courseConfig seatControl allUsers">
      <Toaster position="top-center" />

      <div className="seatControl__header">
        <h1 className="seatControl__title">Material Configuration</h1>
        <p className="seatControl__subtitle">
          Select courses, devices, or BMEssence modules, set the class window
          (start &amp; end), assign institute students, and track performance
          for courses. After the end date the assignment expires — re-select the
          item and assign students again to reopen it.
          {isEnterprise ? " (Enterprise)" : " (Advanced)"}
        </p>
      </div>

     

      {view === "catalog" && (
        <>
          <div className="courseConfig__stats">
            <div className="courseConfig__statCard">
              <span className="courseConfig__statLabel">Courses</span>
              <span className="courseConfig__statValue">{courses.length}</span>
            </div>
            <div className="courseConfig__statCard">
              <span className="courseConfig__statLabel">Devices</span>
              <span className="courseConfig__statValue">{devices.length}</span>
            </div>
            <div className="courseConfig__statCard">
              <span className="courseConfig__statLabel">BMEssence</span>
              <span className="courseConfig__statValue">{bmessenceModules.length}</span>
            </div>
            <div className="courseConfig__statCard">
              <span className="courseConfig__statLabel">Your assignments</span>
              <span className="courseConfig__statValue">
                {selectedMaterials.length}
              </span>
            </div>
            <div className="courseConfig__statCard">
              <span className="courseConfig__statLabel">Students</span>
              <span className="courseConfig__statValue">{students.length}</span>
            </div>
          </div>

          {selectedMaterials.length > 0 && (
            <div className="courseConfig__section">
              <h2 className="seatControl__listTitle">Your configured materials</h2>
              <div className="courseConfig__grid">
                {selectedMaterials.map((c) => {
                  const parsed = parseMaterialDocId(c.id || c.courseId, c);
                  const coursePayload = {
                    id: parsed.itemId,
                    title: c.title,
                    image: c.image,
                    materialType: parsed.materialType,
                  };
                  return renderMaterialCard(coursePayload, {
                    configured: true,
                    assignment: c,
                  });
                })}
              </div>
            </div>
          )}

          <div className="courseConfig__catalogTabs">
            {[
              { id: "all", label: "All" },
              { id: "course", label: "Courses" },
              { id: "device", label: "Devices" },
              { id: "bmessence", label: "BMEssence" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`courseConfig__catalogTab${catalogTab === tab.id ? " courseConfig__catalogTab--active" : ""}`}
                onClick={() => setCatalogTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {catalogSections.map((section) => (
            <div className="courseConfig__section" key={section.title}>
              <h2 className="seatControl__listTitle">{section.title}</h2>
              {catalogTab === "all" && (
                <p className="allUsers__accessDescription courseConfig__multiHint">
                  Click any item to configure it. After assigning, you return here
                  and can select another — configure as many courses, devices, and
                  BMEssence modules as you need.
                </p>
              )}
              <div className="courseConfig__grid">
                {section.items.map((item) => renderMaterialCard(item))}
              </div>
              {section.items.length === 0 && (
                <p className="allUsers__empty">No items found in this catalog.</p>
              )}
            </div>
          ))}
        </>
      )}

      {view === "assign" && activeMaterial && (
        <div className="courseConfig__section courseConfig__assignPanel">
          <button
            type="button"
            className="seatControl__copyBtn courseConfig__backBtn"
            onClick={() => {
              setView("catalog");
              setActiveMaterial(null);
            }}
          >
            ← Back to catalog
          </button>
          <div className="courseConfig__assignHeader">
            <div className="courseConfig__assignThumb">
              {activeMaterial.image ? (
                <img src={activeMaterial.image} alt={activeMaterial.title} />
              ) : (
                <div className="courseConfig__cardPlaceholder">
                  {(activeMaterial.title || "?").slice(0, 1)}
                </div>
              )}
            </div>
            <div>
              <p className="courseConfig__assignType">
                {MATERIAL_TYPE_LABELS[activeMaterial.materialType || MATERIAL_TYPES.COURSE]}
              </p>
              <h2 className="seatControl__listTitle">{activeMaterial.title}</h2>
              <p className="allUsers__accessDescription">
                Set the access window and choose students from this institute.
                Outside this window the item is locked for those students.
              </p>
            </div>
          </div>

          <div className="courseConfig__dateRow">
            <div className="courseConfig__field">
              <label className="courseConfig__label">Start date &amp; time</label>
              <input
                type="datetime-local"
                className="courseConfig__input"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
              />
            </div>
            <div className="courseConfig__field">
              <label className="courseConfig__label">End date &amp; time</label>
              <input
                type="datetime-local"
                className="courseConfig__input"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
              />
            </div>
          </div>

          <div className="courseConfig__csvSection">
            <div className="courseConfig__csvHeader">
              <div>
                <h3 className="allUsers__accessTitle">Import students from CSV</h3>
                <p className="allUsers__accessDescription courseConfig__csvHint">
                  Upload a CSV with one student email per row (optional header:{" "}
                  <code>email</code>). Emails matched to this institute are
                  selected automatically. Manual selection below still works.
                </p>
              </div>
              <div className="courseConfig__csvActions">
                <button
                  type="button"
                  className="seatControl__copyBtn"
                  onClick={downloadStudentCsvTemplate}
                  disabled={saving || csvUploading}
                >
                  Download template
                </button>
                <input
                  ref={csvFileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="courseConfig__csvInput"
                  onChange={handleCsvUpload}
                  disabled={saving || csvUploading}
                />
                <button
                  type="button"
                  className="allUsers__saveButton courseConfig__csvUploadBtn"
                  onClick={() => csvFileInputRef.current?.click()}
                  disabled={saving || csvUploading}
                >
                  {csvUploading ? "Reading CSV…" : "Upload CSV"}
                </button>
              </div>
            </div>

            {csvImportResult ? (
              <div className="courseConfig__csvResults">
                <p className="courseConfig__csvFileMeta">
                  Last file: <strong>{csvImportResult.fileName}</strong>
                </p>
                <div className="courseConfig__csvCounts">
                  <button
                    type="button"
                    className={`courseConfig__csvCount courseConfig__csvCount--matched${csvListExpanded === "matched" ? " courseConfig__csvCount--open" : ""}`}
                    onClick={() => toggleCsvList("matched")}
                    disabled={!csvImportResult.matched.length}
                  >
                    <span className="courseConfig__csvCountValue">
                      {csvImportResult.matched.length}
                    </span>
                    <span className="courseConfig__csvCountLabel">
                      Selected from CSV
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`courseConfig__csvCount courseConfig__csvCount--ignored${csvListExpanded === "ignored" ? " courseConfig__csvCount--open" : ""}`}
                    onClick={() => toggleCsvList("ignored")}
                    disabled={!csvImportResult.ignored.length}
                  >
                    <span className="courseConfig__csvCountValue">
                      {csvImportResult.ignored.length}
                    </span>
                    <span className="courseConfig__csvCountLabel">
                      Not in institute (ignored)
                    </span>
                  </button>
                  {csvImportResult.duplicates.length > 0 ? (
                    <button
                      type="button"
                      className={`courseConfig__csvCount courseConfig__csvCount--dup${csvListExpanded === "duplicates" ? " courseConfig__csvCount--open" : ""}`}
                      onClick={() => toggleCsvList("duplicates")}
                    >
                      <span className="courseConfig__csvCountValue">
                        {csvImportResult.duplicates.length}
                      </span>
                      <span className="courseConfig__csvCountLabel">
                        Duplicate emails skipped
                      </span>
                    </button>
                  ) : null}
                </div>

                {csvListExpanded === "matched" && csvImportResult.matched.length > 0 ? (
                  <div className="courseConfig__csvEmailList">
                    <p className="courseConfig__csvListTitle">Selected emails</p>
                    <ul>
                      {csvImportResult.matched.map((s) => (
                        <li key={s.id}>
                          {[s.name, s.email].filter(Boolean).join(" — ") || s.email}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {csvListExpanded === "ignored" && csvImportResult.ignored.length > 0 ? (
                  <div className="courseConfig__csvEmailList courseConfig__csvEmailList--ignored">
                    <p className="courseConfig__csvListTitle">
                      Ignored emails (not found in this institute)
                    </p>
                    <ul>
                      {csvImportResult.ignored.map((email) => (
                        <li key={email}>{email}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {csvListExpanded === "duplicates" &&
                csvImportResult.duplicates.length > 0 ? (
                  <div className="courseConfig__csvEmailList courseConfig__csvEmailList--dup">
                    <p className="courseConfig__csvListTitle">Duplicate emails in CSV</p>
                    <ul>
                      {csvImportResult.duplicates.map((email) => (
                        <li key={email}>{email}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="courseConfig__studentsHeader">
            <h3 className="allUsers__accessTitle">
              Students ({selectedStudentIds.length} selected)
            </h3>
            <div className="courseConfig__studentTools">
              <input
                type="search"
                className="courseConfig__input courseConfig__search"
                placeholder="Search by email or name…"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
              <button
                type="button"
                className="seatControl__copyBtn"
                onClick={selectAllFiltered}
                disabled={saving}
              >
                Select filtered
              </button>
              <button
                type="button"
                className="seatControl__copyBtn"
                onClick={clearStudents}
                disabled={saving}
              >
                Clear
              </button>
            </div>
          </div>

          <div className="courseConfig__studentList">
            {filteredStudents.length === 0 ? (
              <p className="allUsers__empty">No students found for this institute.</p>
            ) : (
              filteredStudents.map((s) => (
                <label key={s.id} className="courseConfig__studentRow">
                  <input
                    type="checkbox"
                    checked={selectedStudentIds.includes(s.id)}
                    onChange={() => toggleStudent(s.id)}
                  />
                  <span className="courseConfig__studentLabel">
                    {[s.name, s.email].filter(Boolean).join(" — ") || s.id}
                  </span>
                </label>
              ))
            )}
          </div>

          <div className="allUsers__saveButtonContainer">
            <button
              type="button"
              className="allUsers__saveButton"
              onClick={handleAssign}
              disabled={
                saving ||
                !startAt ||
                !endAt ||
                selectedStudentIds.length === 0
              }
            >
              {saving
                ? "Assigning…"
                : `Assign to ${selectedStudentIds.length} student${selectedStudentIds.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      )}

      {view === "track" && trackCourse && (
        <div className="courseConfig__section">
          <button
            type="button"
            className="seatControl__copyBtn courseConfig__backBtn"
            onClick={() => {
              setView("catalog");
              setTrackCourse(null);
              setTrackStudents([]);
            }}
          >
            ← Back to catalog
          </button>
          <h2 className="seatControl__listTitle">
            Performance — {trackCourse.title}
          </h2>
          <p className="allUsers__accessDescription">
            Window:{" "}
            {toDate(trackCourse.startAt)
              ? toDate(trackCourse.startAt).toLocaleString()
              : "—"}{" "}
            →{" "}
            {toDate(trackCourse.endAt)
              ? toDate(trackCourse.endAt).toLocaleString()
              : "—"}{" "}
            · Status: {getAssignmentStatus(trackCourse)}
            <br />
            Progress matches /course-introduction (topics read ÷ total topics).
          </p>

          {trackLoading ? (
            <div className="seatControl__loading">Loading students…</div>
          ) : trackStudents.length === 0 ? (
            <p className="allUsers__empty">No students assigned yet.</p>
          ) : (
            <div className="seatControl__tableWrap">
              <table className="seatControl__table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Student</th>
                    <th>Progress</th>
                    <th>Completed</th>
                    <th>Time spent</th>
                    <th>Last active</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {trackStudents.map((s, i) => {
                    const secs = s.timeSpentSeconds || 0;
                    const mins = Math.round(secs / 60);
                    const dayCount = Object.keys(s.timeSpentByDay || {}).length;
                    return (
                      <tr key={s.id || s.studentId}>
                        <td>{i + 1}</td>
                        <td>
                          {[s.name, s.email].filter(Boolean).join(" — ") ||
                            s.studentId ||
                            s.id}
                        </td>
                        <td>
                          <div className="courseConfig__progressCell">
                            <div className="courseConfig__progressBar">
                              <div
                                className="courseConfig__progressFill"
                                style={{
                                  width: `${Math.min(100, s.progressPercent || 0)}%`,
                                }}
                              />
                            </div>
                            <span>
                              {Math.round(s.progressPercent || 0)}%
                              {s.totalTopics > 0
                                ? ` (${s.completedTopics || 0}/${s.totalTopics})`
                                : ""}
                            </span>
                          </div>
                        </td>
                        <td>{s.completed ? "Yes" : "No"}</td>
                        <td>
                          {mins} min
                          {dayCount > 0 ? ` · ${dayCount} days` : ""}
                        </td>
                        <td>
                          {s.lastActiveAt
                            ? toDate(s.lastActiveAt)?.toLocaleString() || "—"
                            : "—"}
                        </td>
                        <td>
                          <span
                            className={`courseConfig__statusBadge courseConfig__statusBadge--${getAssignmentStatus(s)}`}
                          >
                            {getAssignmentStatus(s)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {trackStudents.some(
            (s) => (s.previousProgressSnapshots || []).length > 0
          ) && (
            <div className="courseConfig__historyNote">
              Some students have previous progress snapshots from earlier class
              windows (stored under previousProgressSnapshots).
            </div>
          )}
        </div>
      )}
    </div>
  );
}
