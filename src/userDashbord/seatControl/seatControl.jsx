import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaRegCommentDots } from "react-icons/fa";
import { doc, getDoc, getDocs, collection, addDoc, updateDoc, setDoc, arrayUnion } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { firestore } from "../../firebase";
import toast, { Toaster } from "react-hot-toast";
import "./seatControl.css";

/**
 * Parse seat count from Institutional doc.
 * Uses seatCount if set, otherwise step4.estimatedNumberOfUsers range.
 */
function parseSeatCount(data) {
  if (data == null) return 0;
  const num = Number(data.seatCount);
  if (Number.isInteger(num) && num > 0) return num;
  const range = data.step4?.estimatedNumberOfUsers || "";
  const map = {
    "25-50": 50,
    "50–100": 100,
    "50-100": 100,
    "100–250": 250,
    "100-250": 250,
    "250+": 250,
  };
  return map[range] || 0;
}

/** Normalize fullName for email prefix: lowercase, no spaces (e.g. "Acme University" -> "acmeuniversity"). */
function emailPrefixFromFullName(fullName) {
  if (!fullName || typeof fullName !== "string") return "institute";
  return fullName.replace(/\s+/g, "").toLowerCase().replace(/[^a-z0-9]/g, "") || "institute";
}

/** Generate a random alphanumeric password (default 12 chars). */
function randomPassword(length = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function parseEmailsFromCsv(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const startIndex = lines[0].toLowerCase() === "email" ? 1 : 0;
  return lines
    .slice(startIndex)
    .map((line) => line.split(",")[0].trim())
    .filter(Boolean);
}

export default function SeatControl({ institutionalApproved } = {}) {
  const userId = localStorage.getItem("uid");
  // Org seats always live under the institute doc (owner uid), not a sub-admin's uid
  const instituteId = localStorage.getItem("instituteId") || userId;
  const navigate = useNavigate();
  const { license } = useParams();
  const licenseSlug = (license || "advanced").toLowerCase();
  const [instituteDoc, setInstituteDoc] = useState(null);
  const [seats, setSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [manualEmail, setManualEmail] = useState("");
  const [addingManual, setAddingManual] = useState(false);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [sendingCredentials, setSendingCredentials] = useState(false);
  const isLocked = institutionalApproved === false;

  useEffect(() => {
    if (!instituteId) {
      setLoading(false);
      return;
    }
    const load = async () => {
      try {
        const instRef = doc(firestore, "Institutional", instituteId);
        const instSnap = await getDoc(instRef);
        if (instSnap.exists()) {
          setInstituteDoc(instSnap.data());
        } else {
          setInstituteDoc(null);
        }
        const allUsersRef = collection(firestore, "Institutional", instituteId, "allUsers");
        const allUsersSnap = await getDocs(allUsersRef);
        const list = allUsersSnap.docs.map((d) => ({
          id: d.id,
          userId: d.id,
          ...d.data(),
          credentialsSent: d.data()?.credentialsSent === true,
        }));
        setSeats(list);
      } catch (err) {
        console.error("SeatControl load error:", err);
        toast.error("Failed to load seat data.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [instituteId]);

  const handleGenerateClick = async () => {
    if (isLocked) return;
    if (seats.length > 0) {
      toast.error("Seats have already been generated. Use the list below to copy credentials.");
      return;
    }
    const fullName = instituteDoc?.fullName;
    const seatCount = parseSeatCount(instituteDoc);
    if (!fullName || !seatCount) {
      toast.error(
        "Institutional fullName and seat count are required. Set fullName in your institutional profile and a seat range in Step 4 (or set seatCount on the Institutional doc).",
        { duration: 6000 }
      );
      return;
    }

    setGenerating(true);
    const prefix = emailPrefixFromFullName(fullName);
    const allUsersRef = collection(firestore, "Institutional", instituteId, "allUsers");
    const newSeats = [];

    try {
      for (let i = 1; i <= seatCount; i++) {
        const email = `${prefix}${i}@gmail.com`;
        const password = randomPassword();
        const docRef = await addDoc(allUsersRef, { email, password, index: i, credentialsSent: false });
        await updateDoc(docRef, { userId: docRef.id });
        newSeats.push({
          id: docRef.id,
          userId: docRef.id,
          email,
          password,
          index: i,
          credentialsSent: false,
        });
      }
      setSeats(newSeats);
      toast.success(`Generated ${newSeats.length} seat(s).`);
    } catch (err) {
      console.error("Seat generation error:", err);
      toast.error(err.message || "Failed to generate seats.", { duration: 5000 });
    } finally {
      setGenerating(false);
    }
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text).then(
      () => toast.success(`${label} copied`),
      () => toast.error("Copy failed")
    );
  };

  const getNextSeatIndex = () =>
    seats.reduce((max, seat) => {
      const idx = Number(seat.index);
      return Number.isFinite(idx) ? Math.max(max, idx) : max;
    }, 0) + 1;

  const handleAddManualEmail = async () => {
    if (isLocked) return;
    const seatCount = parseSeatCount(instituteDoc);
    if (!seatCount) {
      toast.error("Seat count is required before adding users.");
      return;
    }
    if (seats.length >= seatCount) {
      toast.error("No seat slots are available.");
      return;
    }

    const email = manualEmail.trim().toLowerCase();
    if (!isValidEmail(email)) {
      toast.error("Please enter a valid email.");
      return;
    }
    if (seats.some((s) => String(s.email || "").toLowerCase() === email)) {
      toast.error("This email already has a seat.");
      return;
    }

    setAddingManual(true);
    try {
      const password = randomPassword();
      const index = getNextSeatIndex();
      const allUsersRef = collection(firestore, "Institutional", instituteId, "allUsers");
      const docRef = await addDoc(allUsersRef, { email, password, index, credentialsSent: false });
      await updateDoc(docRef, { userId: docRef.id });
      setSeats((prev) => [
        ...prev,
        { id: docRef.id, userId: docRef.id, email, password, index, credentialsSent: false },
      ]);
      setManualEmail("");
      toast.success("Seat created.");
    } catch (err) {
      console.error("Manual seat creation error:", err);
      toast.error(err.message || "Failed to create seat.");
    } finally {
      setAddingManual(false);
    }
  };

  const handleCsvUpload = async (event) => {
    if (isLocked) return;
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const seatCount = parseSeatCount(instituteDoc);
    if (!seatCount) {
      toast.error("Seat count is required before uploading CSV.");
      return;
    }

    setUploadingCsv(true);
    try {
      const text = await file.text();
      const emails = parseEmailsFromCsv(text).map((e) => e.toLowerCase());
      if (emails.length === 0) {
        toast.error("CSV is empty or missing email rows.");
        return;
      }

      const invalidEmail = emails.find((e) => !isValidEmail(e));
      if (invalidEmail) {
        toast.error(`Invalid email in CSV: ${invalidEmail}`);
        return;
      }

      const uniqueCount = new Set(emails).size;
      if (uniqueCount !== emails.length) {
        toast.error("CSV contains duplicate emails.");
        return;
      }

      const existing = new Set(seats.map((s) => String(s.email || "").toLowerCase()));
      const alreadyExists = emails.find((e) => existing.has(e));
      if (alreadyExists) {
        toast.error(`Email already has a seat: ${alreadyExists}`);
        return;
      }

      const availableSlots = Math.max(seatCount - seats.length, 0);
      if (emails.length > availableSlots) {
        toast.error(
          `Only ${availableSlots} seat slots are available. CSV contains more emails than available seats.`
        );
        return;
      }

      const allUsersRef = collection(firestore, "Institutional", instituteId, "allUsers");
      const startIndex = getNextSeatIndex();
      const created = [];
      for (let i = 0; i < emails.length; i++) {
        const email = emails[i];
        const password = randomPassword();
        const index = startIndex + i;
        const docRef = await addDoc(allUsersRef, { email, password, index, credentialsSent: false });
        await updateDoc(docRef, { userId: docRef.id });
        created.push({ id: docRef.id, userId: docRef.id, email, password, index, credentialsSent: false });
      }

      setSeats((prev) => [...prev, ...created]);
      toast.success(`Created ${created.length} seat(s) from CSV.`);
    } catch (err) {
      console.error("CSV seat creation error:", err);
      toast.error(err.message || "Failed to upload CSV.");
    } finally {
      setUploadingCsv(false);
    }
  };

  const handleDownloadTemplate = () => {
    const template = "email\nstudent1@example.com\nstudent2@example.com\nstudent3@example.com\n";
    const blob = new Blob([template], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "seat-control-template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  };

  const [openingChatForSeatId, setOpeningChatForSeatId] = useState(null);
  const handleOpenStudentChat = async (seat) => {
    if (isLocked || !userId) return;
    const studentId = seat.userId || seat.id;
    if (!studentId) return;
    setOpeningChatForSeatId(seat.id);
    try {
      const userRef = doc(firestore, "users", userId);
      const userSnap = await getDoc(userRef);
      const userData = userSnap.exists() ? userSnap.data() : {};
      const studentChatPartners = userData.studentChatPartners || [];
      if (studentChatPartners.includes(studentId)) {
        navigate(`/dashboard/${licenseSlug}/student-chat?open=${studentId}`);
        return;
      }
      await updateDoc(userRef, {
        conversations: arrayUnion(studentId),
        studentChatPartners: arrayUnion(studentId),
        [`conversationMeta.${studentId}.isStudentChat`]: true,
      });
      const studentRef = doc(firestore, "users", studentId);
      await setDoc(
        studentRef,
        {
          conversations: arrayUnion(userId),
          studentChatPartners: arrayUnion(userId),
          [`conversationMeta.${userId}.isStudentChat`]: true,
        },
        { merge: true }
      );
      navigate(`/dashboard/${licenseSlug}/student-chat?open=${studentId}`);
    } catch (err) {
      console.error("Error opening student chat:", err);
      toast.error("Failed to open chat.");
    } finally {
      setOpeningChatForSeatId(null);
    }
  };

  const handleSendCredentials = async () => {
    if (isLocked || sendingCredentials) return;
    const callableSeats = seats.map((seat) => ({
      id: seat.id,
      userId: seat.userId || seat.id,
      email: seat.email || "",
      password: seat.password || "",
      index: seat.index ?? null,
      credentialsSent: seat.credentialsSent === true,
    }));

    if (callableSeats.length === 0) {
      toast.error("No seats available to email.");
      return;
    }

    setSendingCredentials(true);
    try {
      const functions = getFunctions();
      const sendSeatCredentials = httpsCallable(functions, "sendSeatCredentials");
      const result = await sendSeatCredentials({ seats: callableSeats });
      const sentSeatIds = result?.data?.sentSeatIds || [];
      const skippedCount = Number(result?.data?.skippedCount || 0);
      const failed = Array.isArray(result?.data?.failed) ? result.data.failed : [];

      if (sentSeatIds.length > 0) {
        const sentSet = new Set(sentSeatIds);
        setSeats((prev) =>
          prev.map((seat) => (sentSet.has(seat.id) ? { ...seat, credentialsSent: true } : seat))
        );
      }

      if (failed.length > 0) {
        toast.error(
          `Sent ${sentSeatIds.length}, skipped ${skippedCount}, failed ${failed.length}. Check function logs.`,
          { duration: 5000 }
        );
      } else {
        toast.success(`Credentials emailed: ${sentSeatIds.length}. Skipped already sent: ${skippedCount}.`);
      }
    } catch (err) {
      console.error("Send credentials error:", err);
      toast.error(err?.message || "Failed to send credentials.");
    } finally {
      setSendingCredentials(false);
    }
  };

  if (loading) {
    return (
      <div className="seatControl">
        <Toaster position="top-center" />
        <div className="seatControl__loading">Loading seat control…</div>
      </div>
    );
  }

  const fullName = instituteDoc?.fullName || "—";
  const seatCount = parseSeatCount(instituteDoc);
  const usedCount = seats.length;
  const availableSlots = seatCount > 0 ? Math.max(seatCount - usedCount, 0) : 0;
  const atCap = seatCount > 0 && usedCount >= seatCount;
  const seatType = instituteDoc?.seatType === "floating" ? "Floating" : "Named";
  const unsentCount = seats.filter((seat) => seat.credentialsSent !== true).length;

  return (
    <div className="seatControl">
      <Toaster position="top-center" />
      <div className="seatControl__header">
        <h1 className="seatControl__title">Seat control</h1>
        <p className="seatControl__subtitle">
          Institute: <strong>{fullName}</strong>
          {seatCount > 0 && (
            <> · Seat count: <strong>{seatCount}</strong></>
          )}
        </p>
        {seatCount > 0 && (
          <div className="seatControl__usage" aria-live="polite">
            <span className="seatControl__usageLabel">Real-time seat usage: </span>
            <strong className={atCap ? "seatControl__usageAtCap" : ""}>
              {usedCount} / {seatCount}
            </strong>
            <span className="seatControl__usageCap"> (hard cap, no overflow)</span>
            <span className="seatControl__seatType"> · Logic: {seatType}</span>
          </div>
        )}
      </div>

      {/* <div className="seatControl__actions">
        <button
          type="button"
          className="seatControl__generateBtn"
          onClick={handleGenerateClick}
          disabled={isLocked || generating || !seatCount || seats.length > 0}
          title={seats.length > 0 ? "Seats already generated" : undefined}
        >
          {generating ? "Generating…" : "Generate seats"}
        </button>
      </div> */}

      <div className="seatControl__extensions">
        <div className="seatControl__card">
          <h3 className="seatControl__cardTitle">Add Email Manually</h3>
          <p className="seatControl__cardText">
            Add one student email at a time. Password is auto-generated using existing logic.
          </p>
          <div className="seatControl__manualRow">
            <input
              type="email"
              value={manualEmail}
              onChange={(e) => setManualEmail(e.target.value)}
              placeholder="student@example.com"
              className="seatControl__input"
              disabled={isLocked || addingManual || availableSlots <= 0}
            />
            <button
              type="button"
              className="seatControl__actionBtn"
              onClick={handleAddManualEmail}
              disabled={isLocked || addingManual || !manualEmail.trim() || availableSlots <= 0}
            >
              {addingManual ? "Adding…" : "Add email"}
            </button>
          </div>
        </div>

        <div className="seatControl__card">
          <h3 className="seatControl__cardTitle">Upload CSV with Emails</h3>
          <p className="seatControl__cardText">
            Upload a CSV with an <strong>email</strong> column. Upload stops if rows exceed available seats.
          </p>
          <div className="seatControl__csvActions">
            <label
              className={`seatControl__uploadLabel ${
                isLocked || uploadingCsv || availableSlots <= 0 ? "seatControl__uploadLabelDisabled" : ""
              }`}
            >
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvUpload}
                className="seatControl__fileInput"
                disabled={isLocked || uploadingCsv || availableSlots <= 0}
              />
              {uploadingCsv ? "Uploading…" : "Upload CSV"}
            </label>
            <button
              type="button"
              className="seatControl__actionBtn seatControl__actionBtnSecondary"
              onClick={handleDownloadTemplate}
            >
              Download CSV Template
            </button>
          </div>
        </div>
      </div>

      {seats.length > 0 && (
        <div className="seatControl__listWrap">
          <div className="seatControl__listHeader">
            <h2 className="seatControl__listTitle">Generated seats (copy and share with users)</h2>
            <button
              type="button"
              className="seatControl__sendBtn"
              onClick={handleSendCredentials}
              disabled={isLocked || sendingCredentials || unsentCount <= 0}
            >
              {sendingCredentials ? "Sending..." : "Send Credentials"}
            </button>
          </div>
          <div className="seatControl__tableWrap">
            <table className="seatControl__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Email</th>
                  <th>Password</th>
                  <th>Status</th>
                  <th>Chat</th>
                  <th>Copy</th>
                </tr>
              </thead>
              <tbody>
                {seats
                  .slice()
                  .sort((a, b) => (a.index ?? 999) - (b.index ?? 999))
                  .map((seat, idx) => (
                    <tr key={seat.id}>
                      <td>{seat.index ?? idx + 1}</td>
                      <td>
                        <span
                          className="seatControl__copyable"
                          onClick={() => copyToClipboard(seat.email, "Email")}
                          title="Click to copy"
                        >
                          {seat.email}
                        </span>
                      </td>
                      <td>
                        <span
                          className="seatControl__copyable"
                          onClick={() => copyToClipboard(seat.password, "Password")}
                          title="Click to copy"
                        >
                          {seat.password}
                        </span>
                      </td>
                      <td>
                        {seat.credentialsSent ? (
                          <span className="seatControl__sentTag">Sent</span>
                        ) : (
                          <span className="seatControl__pendingTag">Pending</span>
                        )}
                      </td>
                      <td className="seatControl__chatCell">
                        <button
                          type="button"
                          className="seatControl__chatBtn"
                          onClick={() => handleOpenStudentChat(seat)}
                          disabled={isLocked || openingChatForSeatId === seat.id}
                          aria-label="Chat with Student"
                        >
                          {openingChatForSeatId === seat.id ? (
                            <span className="seatControl__chatBtnLoader" />
                          ) : (
                            <FaRegCommentDots aria-hidden />
                          )}
                          <span className="seatControl__chatTooltip">Chat with Student</span>
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="seatControl__copyBtn"
                          onClick={() =>
                            copyToClipboard(
                              `${seat.email}\t${seat.password}`,
                              "Email & password"
                            )
                          }
                        >
                          Copy both
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
