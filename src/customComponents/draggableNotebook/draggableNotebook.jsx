import React, { useState, useEffect, useRef } from "react";
import { FaBook, FaMicrophone, FaTimes, FaEllipsisV } from "react-icons/fa";
import Draggable from "react-draggable";
import "./draggableNotebook.css";
import Logo from "../../assets/biomedica_icon.svg";
import NoteIcon from "../../assets/noteIcon.png";
import { useLocation } from "react-router-dom";
import {
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
  updateDoc,
  getDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";
import { firestore } from "../../firebase";

const CourseNotebook = ({ courseId }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentNote, setCurrentNote] = useState([]);
  const [currentText, setCurrentText] = useState("");
  const [savedNotes, setSavedNotes] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editName, setEditName] = useState("");
  const mediaRecorderRef = useRef(null);
  const userId = localStorage.getItem("uid");
  const hasRunThisSession = useRef(false);
  const hasAwardedThisOpen = useRef(false);
  let timeoutId = null;
  const location = useLocation();
  const isDeviceRoute = location.pathname.includes("/device");

  useEffect(() => {
    if (!userId || !isOpen) return;

    // If on device route, skip setting notepad: true (it should remain false)
    if (isDeviceRoute) {
      return; // Don't set notepad: true when on device route
    }

    // Track if we've already awarded points for this open session
    if (!hasAwardedThisOpen.current) {
      console.log("Notebook opened — waiting 3 seconds to award 5 EP...");

      timeoutId = setTimeout(async () => {
        if (!isOpen) {
          console.log("Notebook closed before 3s — no points awarded");
          return;
        }

        hasAwardedThisOpen.current = true; // Prevent awarding again this session

        const userDocRef = doc(firestore, "EssentiaPoints", userId);

        try {
          const snap = await getDoc(userDocRef);
          if (!snap.exists()) {
            console.log("User document doesn't exist");
            return;
          }

          const data = snap.data();
          const dailyEP = Number(data?.dailyEP) || 0;
          const totalEP = Number(data?.totalEP) || 0;
          const hiddenPoints = Number(data?.hiddenPoints) || 0;
          const tier = data?.tier || "bronze";
          const alreadyGotNotebookToday = data?.dailyActions?.notepad === true;

          // If already got notebook reward today, skip entirely
          if (alreadyGotNotebookToday) {
            console.log("Already received notebook open reward today");
            return;
          }

          const basePointsRef = doc(firestore, "EPPoints", userId);
          const basePointsSnap = await getDoc(basePointsRef);
          const basePointsData = basePointsSnap.data();
          const basePoints = Number(basePointsData?.SaveCourseNotePad) || 10;
          // const basePoints = 5;
          const capReached = dailyEP >= 200;

          let pointsToAddToDaily = 0;
          let pointsToAddToTotal = 0;

          if (!capReached) {
            pointsToAddToDaily = Math.min(basePoints, 200 - dailyEP);
            pointsToAddToTotal = pointsToAddToDaily;
          }
          // If cap reached → no visible points added

          const newDailyEP = dailyEP + pointsToAddToDaily;
          const newTotalEP = totalEP + pointsToAddToTotal;
          const newHiddenPoints = hiddenPoints + basePoints; // Always +5

          let newTier = tier;
          if (newTotalEP >= 10000) newTier = "platinum";
          else if (newTotalEP >= 4000) newTier = "gold";
          else if (newTotalEP >= 1500) newTier = "silver";

          // Always mark as claimed today (even if cap reached)
          await setDoc(
            userDocRef,
            {
              dailyActions: {
                ...data?.dailyActions,
                notepad: true, // Mark as claimed today
              },
              dailyEP: newDailyEP,
              totalEP: newTotalEP,
              hiddenPoints: newHiddenPoints, // Always add full 5
              tier: newTier,
              lastUpdated: serverTimestamp(),
              streakHistory: arrayUnion({
                ep: basePoints,
                subtitle: "You Opened the Notebook",
                timestamp: new Date(),
                title: "Opened the Notebook",
                type: "ep_earned",
              }),
            },
            { merge: true },
          );

          if (capReached) {
            console.log(
              `+5 EP earned (hidden only - daily cap reached) for keeping notebook open 3s!`,
            );
          } else {
            console.log(
              `+${pointsToAddToDaily} EP awarded for keeping notebook open 3s!`,
            );
          }
          // Optional: show toast/notification here
        } catch (error) {
          console.error("Error awarding notebook open points:", error);
        }
      }, 3000);
    }

    // Cleanup timeout if notebook closes early or component unmounts
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [isOpen, userId, isDeviceRoute]); // Only re-run when notebook opens or user changes
  // Load notes from localStorage and Firestore
  useEffect(() => {
    const loadNotes = async () => {
      try {
        // Load from localStorage first for speed
        const localNotes = localStorage.getItem(`notes_${courseId}`);
        if (localNotes) {
          const parsedNotes = JSON.parse(localNotes);
          setSavedNotes(parsedNotes);
        }

        // Sync with Firestore
        if (userId) {
          const notesRef = collection(firestore, `users/${userId}/notes`);
          const querySnapshot = await getDocs(notesRef);
          const firestoreNotes = querySnapshot.docs
            .filter((doc) => doc.data().courseId === courseId)
            .map((doc) => ({ id: doc.id, ...doc.data() }));

          // Merge localStorage and Firestore notes, prioritizing Firestore
          const mergedNotes = [...firestoreNotes];
          if (localNotes) {
            const parsedLocalNotes = JSON.parse(localNotes);
            parsedLocalNotes.forEach((localNote) => {
              if (!firestoreNotes.some((fNote) => fNote.id === localNote.id)) {
                mergedNotes.push(localNote);
              }
            });
          }

          setSavedNotes(mergedNotes);
          localStorage.setItem(
            `notes_${courseId}`,
            JSON.stringify(mergedNotes),
          );

          // Save any new local notes to Firestore
          if (localNotes) {
            const parsedLocalNotes = JSON.parse(localNotes);
            for (const note of parsedLocalNotes) {
              if (!firestoreNotes.some((fNote) => fNote.id === note.id)) {
                await setDoc(
                  doc(firestore, `users/${userId}/notes`, note.id.toString()),
                  {
                    ...note,
                    courseId,
                  },
                );
              }
            }
          }
        }
      } catch (error) {
        console.error("Error loading notes:", error);
        // Fallback to localStorage if Firestore fails
        const localNotes = localStorage.getItem(`notes_${courseId}`);
        if (localNotes) {
          setSavedNotes(JSON.parse(localNotes));
        }
      }
    };

    loadNotes();
  }, [courseId, userId]);

  const generateNoteName = (content) => {
    const textContent = content
      .filter((item) => item.type === "text")
      .map((item) => item.value)
      .join(" ");
    if (!textContent.trim()) return "No Title";
    const words = textContent.trim().split(/\s+/);
    return words.length >= 2
      ? words.slice(0, 2).join(" ")
      : words[0] || "No Title";
  };

  const saveCurrentNote = async () => {
    // Only proceed if there's actual content (text or audio)
    if (currentNote.length === 0) {
      return; // Do nothing if note is empty
    }

    const noteId = Date.now().toString();
    const noteName = generateNoteName(currentNote);
    const newNote = {
      id: noteId,
      name: noteName,
      content: currentNote,
      courseId,
    };

    const updatedNotes = [...savedNotes, newNote];
    setSavedNotes(updatedNotes);
    localStorage.setItem(`notes_${courseId}`, JSON.stringify(updatedNotes));

    // Save to Firestore
    if (userId) {
      try {
        await setDoc(doc(firestore, `users/${userId}/notes`, noteId), newNote);
      } catch (error) {
        console.error("Error saving note to Firestore:", error);
      }
    }

    // === Award +10 EP for saving a note (once per day) ===
    const pointsRef = doc(firestore, "EssentiaPoints", userId);

    try {
      const snap = await getDoc(pointsRef);
      if (!snap.exists()) {
        console.log("User EssentiaPoints document doesn't exist");
      } else {
        const data = snap.data();
        const dailyEP = Number(data?.dailyEP) || 0;
        const totalEP = Number(data?.totalEP) || 0;
        const hiddenPoints = Number(data?.hiddenPoints) || 0;
        const tier = data?.tier || "bronze";

        // Check if route contains "/device" to determine if this is a device notepad
        if (isDeviceRoute) {
          // Device notepad logic
          const deviceNotepadAccum =
            Number(data?.dailyActions?.device_notepad_accum) || 0;
          const deviceNotepad = data?.dailyActions?.device_notepad === true;

          // Check if already saved a device note today
          if (deviceNotepad) {
            console.log("Device note save reward already claimed today");
          } else {
            const basePointsRef = doc(firestore, "EPPoints", userId);
            const basePointsSnap = await getDoc(basePointsRef);
            const basePointsData = basePointsSnap.data();
            const basePoints = Number(basePointsData?.SaveDeviceNotePad) || 10;

            const capReached = dailyEP >= 200;

            let pointsToVisible = 0;
            if (!capReached) {
              pointsToVisible = Math.min(basePoints, 200 - dailyEP);
            }

            const newDailyEP = dailyEP + pointsToVisible;
            const newTotalEP = totalEP + pointsToVisible;
            const newHiddenPoints = hiddenPoints + basePoints; // Always +10
            const newDeviceNotepadAccum = deviceNotepadAccum + 1;

            let newTier = tier;
            if (newTotalEP >= 10000) newTier = "platinum";
            else if (newTotalEP >= 4000) newTier = "gold";
            else if (newTotalEP >= 1500) newTier = "silver";

            // Always mark as claimed and update hiddenPoints (even if cap reached)
            await setDoc(
              pointsRef,
              {
                dailyActions: {
                  ...(data?.dailyActions || {}),
                  device_notepad: true, // Mark as claimed today
                  device_notepad_accum: newDeviceNotepadAccum, // Increment accumulation
                },
                dailyEP: newDailyEP,
                totalEP: newTotalEP,
                hiddenPoints: newHiddenPoints, // Always +10
                tier: newTier,
                lastUpdated: serverTimestamp(),
                streakHistory: arrayUnion({
                  ep: basePoints,
                  subtitle: "You Saved a Note in the Notebook",
                  timestamp: new Date(),
                  title: "Saved a Note in the Notebook",
                  type: "ep_earned",
                }),
              },
              { merge: true },
            );

            if (capReached) {
              console.log(
                `+10 EP earned (hidden only - cap reached) for saving a device note!`,
              );
              // Optional: toast.success(`Note saved! (Daily cap reached)`);
            } else {
              console.log(
                `+${pointsToVisible} EP awarded for saving a device note!`,
              );
              // Optional: toast.success(`+${pointsToVisible} EP! Note saved!`);
            }
          }
        } else {
          // Course notepad logic (existing logic)
          // Check if already saved a note today
          if (data?.dailyActions?.course_note_saved === true) {
            console.log("Note save reward already claimed today");
          } else {
            const basePointsRef = doc(firestore, "EPPoints", userId);
            const basePointsSnap = await getDoc(basePointsRef);
            const basePointsData = basePointsSnap.data();
            const basePoints = Number(basePointsData?.SaveCourseNotePad) || 10;

            const capReached = dailyEP >= 200;

            let pointsToVisible = 0;
            if (!capReached) {
              pointsToVisible = Math.min(basePoints, 200 - dailyEP);
            }

            const newDailyEP = dailyEP + pointsToVisible;
            const newTotalEP = totalEP + pointsToVisible;
            const newHiddenPoints = hiddenPoints + basePoints; // Always +10

            let newTier = tier;
            if (newTotalEP >= 10000) newTier = "platinum";
            else if (newTotalEP >= 4000) newTier = "gold";
            else if (newTotalEP >= 1500) newTier = "silver";

            // Always mark as claimed and update hiddenPoints (even if cap reached)
            await setDoc(
              pointsRef,
              {
                dailyActions: {
                  ...(data?.dailyActions || {}),
                  course_note_saved: true, // Mark as claimed today
                },
                dailyEP: newDailyEP,
                totalEP: newTotalEP,
                hiddenPoints: newHiddenPoints, // Always +10
                tier: newTier,
                lastUpdated: serverTimestamp(),
                streakHistory: arrayUnion({
                  ep: basePoints,
                  subtitle: "You Saved a Note in the Notebook",
                  timestamp: new Date(),
                  title: "Saved a Note in the Notebook",
                  type: "ep_earned",
                }),
              },
              { merge: true },
            );

            if (capReached) {
              console.log(
                `+10 EP earned (hidden only - cap reached) for saving a note!`,
              );
              // Optional: toast.success(`Note saved! (Daily cap reached)`);
            } else {
              console.log(`+${pointsToVisible} EP awarded for saving a note!`);
              // Optional: toast.success(`+${pointsToVisible} EP! Note saved!`);
            }
          }
        }
      }
    } catch (error) {
      console.error("Error awarding note save points:", error);
    }

    // Clear current note after saving
    setCurrentNote([]);
    setCurrentText("");
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      const audioChunks = [];

      mediaRecorder.ondataavailable = (event) => audioChunks.push(event.data);
      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunks, { type: "audio/wav" });
        const audioUrl = URL.createObjectURL(audioBlob);
        setCurrentNote((prev) => [
          ...prev,
          { type: "audio", value: audioUrl, id: Date.now() },
        ]);
        mediaRecorderRef.current.stream
          .getTracks()
          .forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error("Error starting recording:", error);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const removeNote = async (id) => {
    const updatedNotes = savedNotes.filter((note) => note.id !== id);
    setSavedNotes(updatedNotes);
    localStorage.setItem(`notes_${courseId}`, JSON.stringify(updatedNotes));

    // Delete from Firestore
    if (userId) {
      try {
        await deleteDoc(doc(firestore, `users/${userId}/notes`, id.toString()));
      } catch (error) {
        console.error("Error deleting note from Firestore:", error);
      }
    }
  };

  const removeContentItem = (id) => {
    setCurrentNote((prev) => prev.filter((item) => item.id !== id));
  };

  const editNote = async (note) => {
    setCurrentNote(note.content);
    await removeNote(note.id);
  };

  const startEditingName = (note) => {
    setEditingNoteId(note.id);
    setEditName(note.name);
  };

  const saveNoteName = async (noteId) => {
    const updatedNotes = savedNotes.map((note) =>
      note.id === noteId ? { ...note, name: editName || note.name } : note,
    );
    setSavedNotes(updatedNotes);
    localStorage.setItem(`notes_${courseId}`, JSON.stringify(updatedNotes));

    // Update Firestore
    if (userId) {
      try {
        await updateDoc(
          doc(firestore, `users/${userId}/notes`, noteId.toString()),
          {
            name:
              editName || updatedNotes.find((note) => note.id === noteId).name,
          },
        );
      } catch (error) {
        console.error("Error updating note name in Firestore:", error);
      }
    }

    setEditingNoteId(null);
    setEditName("");
  };

  const exportAll = () => {
    const textContent = savedNotes
      .map((note) => {
        const noteText = note.content
          .filter((item) => item.type === "text")
          .map((item) => item.value)
          .join("\n");
        return `Note: ${note.name}\n${noteText}\n\n---\n`;
      })
      .join("");
    const blob = new Blob([textContent], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `course_notes.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const addText = () => {
    if (currentText.trim()) {
      setCurrentNote((prev) => [
        ...prev,
        { type: "text", value: currentText, id: Date.now() },
      ]);
      setCurrentText("");
    }
  };

  const updateText = (id, newValue) => {
    setCurrentNote((prev) =>
      prev.map((item) =>
        item.id === id && item.type === "text"
          ? { ...item, value: newValue }
          : item,
      ),
    );
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      addText();
    }
  };

  const handleStop = (e) => e.stopPropagation();
  const handleClick = (e) => {
    e.stopPropagation();
    setIsOpen((prev) => !prev);
  };

  return (
    <>
      <Draggable
        onStop={handleStop}
        defaultPosition={{ x: 0, y: 0 }}
        cancel="input, textarea, button, .editable-textarea"
      >
        <div
          className="notebook-button"
          onClick={handleClick}
          onTouchStart={handleClick}
        >
          <img src={NoteIcon} alt="Notebook" className="noteIcon skipopen" />
        </div>
      </Draggable>

      {isOpen && (
        <div className="notebook-modal">
          <Draggable onStop={handleStop} defaultPosition={{ x: 0, y: 0 }}>
            <div className="notebook-content">
              <div className="note-content">
                {currentNote.map((item, index) => (
                  <div key={item.id} className="note-item">
                    {item.type === "text" ? (
                      <div className="text-item">
                        <textarea
                          value={item.value}
                          onChange={(e) => updateText(item.id, e.target.value)}
                          className="editable-textarea"
                        />
                        <FaTimes
                          onClick={() => removeContentItem(item.id)}
                          onTouchStart={() => removeContentItem(item.id)}
                          className="remove-icon"
                        />
                      </div>
                    ) : (
                      <div className="audio-item">
                        <audio controls src={item.value} />
                        <FaTimes
                          onClick={() => removeContentItem(item.id)}
                          onTouchStart={() => removeContentItem(item.id)}
                          className="remove-icon"
                        />
                      </div>
                    )}
                  </div>
                ))}
                <div className="notebookHeaderLogoMain">
                  <img src={Logo} alt="Logo" className="notebookHeaderLogo" />
                </div>
                <textarea
                  value={currentText}
                  className="notepadTextArea"
                  onChange={(e) => setCurrentText(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Write your notes here..."
                  onTouchStart={(e) => {
                    e.stopPropagation();
                    e.target.focus();
                  }}
                />
              </div>

              {savedNotes.length >= 1 && (
                <div className="saved-items">
                  <h3>Saved Notes</h3>
                  {savedNotes.map((note) => (
                    <div key={note.id} className="saved-item">
                      {editingNoteId === note.id ? (
                        <div className="edit-name-container">
                          <input
                            type="text"
                            value={editName}
                            id="notePad"
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyPress={(e) =>
                              e.key === "Enter" && saveNoteName(note.id)
                            }
                            onMouseDown={(e) => e.stopPropagation()}
                            onMouseUp={(e) => e.stopPropagation()}
                            onTouchStart={(e) => {
                              e.stopPropagation();
                              e.target.focus();
                            }}
                          />
                          <button
                            onClick={() => saveNoteName(note.id)}
                            onTouchStart={() => saveNoteName(note.id)}
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <>
                          <span
                            onClick={() => editNote(note)}
                            onTouchStart={() => editNote(note)}
                          >
                            {note.name}
                          </span>
                          <div className="note-actions">
                            <FaEllipsisV
                              onClick={() => startEditingName(note)}
                              onTouchStart={() => startEditingName(note)}
                              className="menu-icon"
                            />
                            <FaTimes
                              onClick={() => removeNote(note.id)}
                              onTouchStart={() => removeNote(note.id)}
                              className="remove-icon"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="notebook-controls">
                <button
                  className="addTextButton"
                  onClick={addText}
                  onTouchStart={addText}
                >
                  Add Text
                </button>
                <button
                  onClick={saveCurrentNote}
                  onTouchStart={saveCurrentNote}
                >
                  Save Note
                </button>
                <button
                  onClick={isRecording ? stopRecording : startRecording}
                  onTouchStart={isRecording ? stopRecording : startRecording}
                  className={isRecording ? "recording" : ""}
                >
                  {isRecording ? "Stop Recording" : <FaMicrophone />}
                </button>
                <button onClick={exportAll} onTouchStart={exportAll}>
                  Export All
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  onTouchStart={() => setIsOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </Draggable>
        </div>
      )}
      
    </>
  );
};

export default CourseNotebook;
