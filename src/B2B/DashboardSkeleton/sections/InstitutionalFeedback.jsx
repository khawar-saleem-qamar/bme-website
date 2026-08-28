import React, { useState, useEffect } from "react";
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
  doc,
  getDoc,
} from "firebase/firestore";
import { firestore } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import "../../../userDashbord/seatControl/seatControl.css";
import "./InstitutionalFeedback.css";

const CATEGORIES = [
  { id: "general", label: "General Feedback" },
  { id: "bug", label: "Bug Report" },
  { id: "feature", label: "Feature Request" },
  { id: "issue", label: "Issue" },
];

export default function InstitutionalFeedback({ institutionalApproved, licenseSlug }) {
  const uid = localStorage.getItem("uid");
  const isEnterprise = (licenseSlug || "").toLowerCase() === "enterprise";
  const priority = isEnterprise ? 1 : 2;

  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState("general");
  const [submitting, setSubmitting] = useState(false);
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [instituteName, setInstituteName] = useState("");

  useEffect(() => {
    if (!uid) return;
    const fetchInstituteName = async () => {
      try {
        const instRef = doc(firestore, "Institutional", uid);
        const instSnap = await getDoc(instRef);
        if (instSnap.exists()) {
          const data = instSnap.data();
          setInstituteName(data.instituteName || data.organizationName || "");
        }
      } catch (err) {
        console.error("Error fetching institute name:", err);
      }
    };
    fetchInstituteName();
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    const fetchMyFeedbacks = async () => {
      try {
        const q = query(
          collection(firestore, "institutionalFeedbacks"),
          where("userId", "==", uid)
        );
        const snap = await getDocs(q);
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => {
          const tsA = a.timestamp?.toDate ? a.timestamp.toDate() : new Date(a.timestamp || 0);
          const tsB = b.timestamp?.toDate ? b.timestamp.toDate() : new Date(b.timestamp || 0);
          return tsB - tsA;
        });
        setFeedbacks(list);
      } catch (err) {
        console.error("Error fetching feedbacks:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchMyFeedbacks();
  }, [uid]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      toast.error("Please fill in both subject and message.");
      return;
    }
    if (institutionalApproved === false) {
      toast.error("Your institutional access is not yet approved.");
      return;
    }
    setSubmitting(true);
    toast.loading("Submitting feedback…", { id: "feedback-submit" });
    try {
      const feedbackData = {
        userId: uid,
        instituteName: instituteName || "",
        licenseType: isEnterprise ? "enterprise" : "advanced",
        priority,
        subject: subject.trim(),
        message: message.trim(),
        category,
        status: "open",
        timestamp: serverTimestamp(),
      };
      const docRef = await addDoc(collection(firestore, "institutionalFeedbacks"), feedbackData);
      toast.success("Feedback submitted successfully!", { id: "feedback-submit" });
      setFeedbacks((prev) => [
        { id: docRef.id, ...feedbackData, timestamp: new Date() },
        ...prev,
      ]);
      setSubject("");
      setMessage("");
      setCategory("general");
    } catch (err) {
      console.error("Error submitting feedback:", err);
      toast.error("Failed to submit feedback. Please try again.", { id: "feedback-submit" });
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimestamp = (ts) => {
    if (!ts) return "";
    const date = ts.toDate ? ts.toDate() : new Date(ts);
    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hour12: true,
    });
  };

  const getStatusClass = (status) => {
    if (status === "resolved") return "instFeedback__statusResolved";
    if (status === "in-progress") return "instFeedback__statusInProgress";
    return "instFeedback__statusOpen";
  };

  const isLocked = institutionalApproved === false;

  return (
    <div className="instFeedback seatControl">
      <Toaster position="top-center" />
      <div className="seatControl__header">
        <h1 className="seatControl__title">Feedback</h1>
        <p className="seatControl__subtitle">
          Submit feedback, report issues, or request features.
          {isEnterprise && (
            <span className="instFeedback__priorityBadge instFeedback__priorityEnterprise">
              Enterprise Priority
            </span>
          )}
          {!isEnterprise && (
            <span className="instFeedback__priorityBadge instFeedback__priorityAdvanced">
              Advanced
            </span>
          )}
        </p>
      </div>

      <div className="seatControl__listWrap">
        <h2 className="seatControl__listTitle">Submit Feedback</h2>
        <form className="instFeedback__form" onSubmit={handleSubmit}>
          <div className="instFeedback__field">
            <label className="instFeedback__label">Category</label>
            <select
              className="instFeedback__select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={isLocked || submitting}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="instFeedback__field">
            <label className="instFeedback__label">Subject</label>
            <input
              type="text"
              className="instFeedback__input"
              placeholder="Brief summary of your feedback"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={isLocked || submitting}
              maxLength={200}
            />
          </div>

          <div className="instFeedback__field">
            <label className="instFeedback__label">Message</label>
            <textarea
              className="instFeedback__textarea"
              placeholder="Describe your feedback, issue, or feature request in detail…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={isLocked || submitting}
              rows={5}
              maxLength={2000}
            />
          </div>

          <div className="instFeedback__actions">
            <button
              type="submit"
              className="seatControl__generateBtn"
              disabled={isLocked || submitting || !subject.trim() || !message.trim()}
            >
              {submitting ? "Submitting…" : "Submit Feedback"}
            </button>
          </div>
        </form>
      </div>

      <div className="seatControl__listWrap instFeedback__historySection">
        <h2 className="seatControl__listTitle">Your Previous Feedback</h2>
        {loading ? (
          <div className="seatControl__loading">Loading…</div>
        ) : feedbacks.length === 0 ? (
          <p className="instFeedback__empty">No feedback submitted yet.</p>
        ) : (
          <div className="instFeedback__list">
            {feedbacks.map((fb) => (
              <div key={fb.id} className="instFeedback__card">
                <div className="instFeedback__cardHeader">
                  <span className="instFeedback__cardCategory">{fb.category}</span>
                  <span className={`instFeedback__cardStatus ${getStatusClass(fb.status)}`}>
                    {fb.status}
                  </span>
                </div>
                <h3 className="instFeedback__cardSubject">{fb.subject}</h3>
                <p className="instFeedback__cardMessage">{fb.message}</p>
                <p className="instFeedback__cardDate">{formatTimestamp(fb.timestamp)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
