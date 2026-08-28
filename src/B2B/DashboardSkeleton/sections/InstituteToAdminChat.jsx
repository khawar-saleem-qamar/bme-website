import React, { useState, useEffect, useRef } from "react";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
  doc,
  getDoc,
  setDoc,
} from "firebase/firestore";
import { firestore } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import "../../../userDashbord/seatControl/seatControl.css";
import "./InstituteToAdminChat.css";

const COLLECTION = "instituteAdminChat";

export default function InstituteToAdminChat({ institutionalApproved }) {
  const uid = localStorage.getItem("uid");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [instituteName, setInstituteName] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef(null);
  const isLocked = institutionalApproved === false;

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return;
    }
    const fetchName = async () => {
      try {
        const instRef = doc(firestore, "Institutional", uid);
        const snap = await getDoc(instRef);
        if (snap.exists()) {
          const d = snap.data();
          setInstituteName(d.organizationName || d.fullName || "Institute");
        }
      } catch (err) {
        console.error("Error fetching institute name:", err);
      }
    };
    fetchName();
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    const messagesRef = collection(firestore, COLLECTION, uid, "messages");
    const q = query(messagesRef, orderBy("timestamp", "asc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
          timestamp: d.data().timestamp?.toDate?.() || null,
        }));
        setMessages(list);
        setLoading(false);
      },
      (err) => {
        console.error("InstituteToAdminChat snapshot error:", err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [uid]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = (input || "").trim();
    if (!text || !uid || isLocked || sending) return;
    setSending(true);
    try {
      const chatDocRef = doc(firestore, COLLECTION, uid);
      await setDoc(chatDocRef, { instituteId: uid, lastUpdated: serverTimestamp() }, { merge: true });
      const messagesRef = collection(firestore, COLLECTION, uid, "messages");
      await addDoc(messagesRef, {
        senderId: uid,
        senderName: instituteName || "Institute",
        text,
        timestamp: serverTimestamp(),
        senderType: "institute",
      });
      setInput("");
      toast.success("Message sent.");
    } catch (err) {
      console.error("Send error:", err);
      toast.error("Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  if (!uid) {
    return (
      <div className="instituteToAdminChat seatControl">
        <div className="seatControl__loading">You must be logged in to use this chat.</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="instituteToAdminChat seatControl">
        <Toaster position="top-center" />
        <div className="seatControl__loading">Loading chat…</div>
      </div>
    );
  }

  return (
    <div className="instituteToAdminChat seatControl">
      <Toaster position="top-center" />
      <div className="seatControl__header">
        <h1 className="seatControl__title">Support Chat</h1>
        <p className="seatControl__subtitle">
          Chat with platform support. Your messages are stored securely.
        </p>
      </div>

      <div className="instituteToAdminChat__card">
        <div className="instituteToAdminChat__messages">
          {messages.length === 0 ? (
            <p className="instituteToAdminChat__empty">No messages yet. Start the conversation below.</p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`instituteToAdminChat__message ${
                  msg.senderType === "institute" ? "instituteToAdminChat__message--institute" : "instituteToAdminChat__message--admin"
                }`}
              >
                <span className="instituteToAdminChat__messageSender">{msg.senderName}</span>
                <p className="instituteToAdminChat__messageText">{msg.text}</p>
                {msg.timestamp && (
                  <span className="instituteToAdminChat__messageTime">
                    {msg.timestamp.toLocaleString()}
                  </span>
                )}
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSend} className="instituteToAdminChat__form">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isLocked ? "Chat is unavailable." : "Type a message…"}
            disabled={isLocked || sending}
            className="instituteToAdminChat__input"
          />
          <button
            type="submit"
            disabled={isLocked || sending || !input.trim()}
            className="instituteToAdminChat__sendBtn"
          >
            {sending ? "Sending…" : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}
