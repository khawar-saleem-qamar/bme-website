import React, { useState, useEffect } from "react";
import { doc, getDoc, getDocs, collection } from "firebase/firestore";
import { firestore } from "../../../firebase";
import "./AllUsers.css";

/**
 * Shows full progress for a user (userId from allUsers doc):
 * users/{userId} -> courses, devices, quizzes, BMEssentials progress.
 */
export default function UserDetailsModal({ userId, onClose }) {
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [courseProgress, setCourseProgress] = useState([]);
  const [deviceProgress, setDeviceProgress] = useState([]);
  const [quizProgress, setQuizProgress] = useState(null);
  const [bmeProgress, setBmeProgress] = useState({ video: [], pdf: [] });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const userRef = doc(firestore, "users", userId);
        const userSnap = await getDoc(userRef);
        if (cancelled) return;
        if (!userSnap.exists()) {
          setUserData(null);
          setLoading(false);
          return;
        }
        const data = userSnap.data();
        setUserData({ id: userSnap.id, ...data });

        const courseIds = Array.isArray(data.courses) ? data.courses : [];
        const savedCourseIds = Array.isArray(data.saved_courses) ? data.saved_courses : [];
        const allCourseIds = [...new Set([...courseIds, ...savedCourseIds])];
        const courseProgressMap = data.courseProgress || {};
        const completedChapters = Array.isArray(data.completedChapters) ? data.completedChapters : [];

        if (allCourseIds.length > 0) {
          const ids = allCourseIds.slice(0, 30);
          const courseTitles = {};
          await Promise.all(
            ids.map(async (courseId) => {
              const ref = doc(firestore, "courses", courseId);
              const snap = await getDoc(ref).catch(() => null);
              if (snap?.exists()) {
                const c = snap.data();
                courseTitles[courseId] = c.title || c.courseTitle || c.course || courseId;
              } else {
                courseTitles[courseId] = courseId;
              }
            })
          );
          const list = ids.map((courseId) => {
            const progress = courseProgressMap[courseId];
            const completed = completedChapters.filter((ch) => ch?.courseId === courseId || ch?.courseId === courseId);
            return {
              courseId,
              title: courseTitles[courseId] || courseId,
              progress: progress || {},
              completedChaptersCount: completed.length,
            };
          });
          setCourseProgress(list);
        } else {
          setCourseProgress([]);
        }

        const deviceIds = Array.isArray(data.completedDevices) ? data.completedDevices : [];
        const savedDeviceIds = Array.isArray(data.saved_devices) ? data.saved_devices : [];
        const allDeviceIds = [...new Set([...deviceIds, ...savedDeviceIds])];
        if (allDeviceIds.length > 0) {
          const devIds = allDeviceIds.slice(0, 30);
          const deviceNames = {};
          await Promise.all(
            devIds.map(async (deviceId) => {
              const ref = doc(firestore, "products", deviceId);
              const snap = await getDoc(ref).catch(() => null);
              if (snap?.exists()) {
                const p = snap.data();
                deviceNames[deviceId] = p.productName || deviceId;
              } else {
                deviceNames[deviceId] = deviceId;
              }
            })
          );
          const list = devIds.map((deviceId) => ({
            deviceId,
            name: deviceNames[deviceId] || deviceId,
            completed: (data.completedDevices || []).includes(deviceId),
            saved: (data.saved_devices || []).includes(deviceId),
          }));
          setDeviceProgress(list);
        } else {
          setDeviceProgress([]);
        }

        setQuizProgress({
          mcq_done_quizzes: data.mcq_done_quizzes || [],
          mcq_quiz_count: data.mcq_quiz_count ?? 0,
          fib_done_quizzes: data.fib_done_quizzes || [],
          fib_quiz_count: data.fib_quiz_count ?? 0,
          completedChapters: completedChapters.length,
        });

        const videoSnap = await getDocs(collection(firestore, "bmessentials_video_progress"));
        const pdfSnap = await getDocs(collection(firestore, "bmessentials_pdf_progress"));
        if (cancelled) return;
        const videoList = videoSnap.docs
          .filter((d) => d.id.startsWith(`${userId}_`) || d.data().userId === userId)
          .map((d) => ({ id: d.id, ...d.data() }));
        const pdfList = pdfSnap.docs
          .filter((d) => d.id.startsWith(`${userId}_`) || d.data().userId === userId)
          .map((d) => ({ id: d.id, ...d.data() }));
        setBmeProgress({ video: videoList, pdf: pdfList });
      } catch (err) {
        console.error("UserDetails load error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [userId]);

  if (!userId) return null;

  return (
    <div className="allUsers__modalOverlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="allUsers__modal" onClick={(e) => e.stopPropagation()}>
        <div className="allUsers__modalHeader">
          <h2 className="allUsers__modalTitle">User details & progress</h2>
          <button type="button" className="allUsers__modalClose" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="allUsers__modalBody">
          {loading ? (
            <p className="allUsers__loading">Loading progress…</p>
          ) : !userData ? (
            <p className="allUsers__empty">No user document found for this ID. User may not have logged in yet.</p>
          ) : (
            <>
              <div className="allUsers__detailSection">
                <h3>User</h3>
                <p><strong>User ID:</strong> {userId}</p>
                <p><strong>Name:</strong> {userData.name || "—"}</p>
                <p><strong>Email:</strong> {userData.email || "—"}</p>
              </div>

              <div className="allUsers__detailSection">
                <h3>Course progress</h3>
                {courseProgress.length === 0 ? (
                  <p className="allUsers__empty">No course progress.</p>
                ) : (
                  <ul className="allUsers__progressList">
                    {courseProgress.map((c) => (
                      <li key={c.courseId}>
                        <strong>{c.title}</strong>
                        {c.completedChaptersCount > 0 && ` · ${c.completedChaptersCount} chapters completed`}
                        {c.progress && typeof c.progress === "object" && Object.keys(c.progress).length > 0 && (
                          <span> · Progress data</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="allUsers__detailSection">
                <h3>Device progress</h3>
                {deviceProgress.length === 0 ? (
                  <p className="allUsers__empty">No device progress.</p>
                ) : (
                  <ul className="allUsers__progressList">
                    {deviceProgress.map((d) => (
                      <li key={d.deviceId}>
                        <strong>{d.name}</strong>
                        {d.saved && " · Saved"}
                        {d.completed && " · Completed"}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="allUsers__detailSection">
                <h3>Quiz progress</h3>
                {quizProgress && (
                  <p>
                    MCQ completed: {quizProgress.mcq_done_quizzes?.length ?? 0} ({quizProgress.mcq_quiz_count ?? 0} count)
                    <br />
                    FIB completed: {quizProgress.fib_done_quizzes?.length ?? 0} ({quizProgress.fib_quiz_count ?? 0} count)
                    <br />
                    Completed chapters (with quizzes): {quizProgress.completedChapters ?? 0}
                  </p>
                )}
              </div>

              <div className="allUsers__detailSection">
                <h3>BMEssentials progress</h3>
                <p>Video: {bmeProgress.video.length} module(s) with progress</p>
                {bmeProgress.video.length > 0 && (
                  <ul className="allUsers__progressList">
                    {bmeProgress.video.map((v) => (
                      <li key={v.id}>
                        Module {v.moduleId || v.id} · {v.progressPercent ?? 0}%
                      </li>
                    ))}
                  </ul>
                )}
                <p>PDF: {bmeProgress.pdf.length} module(s) with progress</p>
                {bmeProgress.pdf.length > 0 && (
                  <ul className="allUsers__progressList">
                    {bmeProgress.pdf.map((p) => (
                      <li key={p.id}>
                        Module {p.moduleId || p.id} · {p.completed ? "Completed" : "In progress"}
                      </li>
                    ))}
                  </ul>
                )}
                {bmeProgress.video.length === 0 && bmeProgress.pdf.length === 0 && (
                  <p className="allUsers__empty">No BMEssentials progress.</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
