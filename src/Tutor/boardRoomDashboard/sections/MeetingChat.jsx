import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";

function getApiBaseUrl() {
    return (import.meta.env.VITE_REACT_APP_BASE_URL || "").replace(/\/$/, "");
}

// socket.io connects to the host origin; the REST base may include a path.
function getSocketUrl() {
    const base = getApiBaseUrl();
    if (!base) return "";
    try {
        return new URL(base).origin;
    } catch {
        return base;
    }
}

function messageKey(m) {
    return (
        m._id ||
        m.id ||
        `${m.senderId || ""}-${m.createdAt || ""}-${m.message || ""}`
    );
}

// Merge two message lists, de-duplicating by id and keeping chronological order.
// This is what makes the chat resilient: realtime socket events and REST polling
// can both feed messages in and we never show duplicates or lose ordering.
function mergeMessages(prev, incoming) {
    if (!incoming || incoming.length === 0) return prev;
    const map = new Map();
    for (const m of prev) map.set(messageKey(m), m);
    for (const m of incoming) {
        const key = messageKey(m);
        map.set(key, { ...map.get(key), ...m });
    }
    return Array.from(map.values()).sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return ta - tb;
    });
}

const POLL_INTERVAL_MS = 4000;

/**
 * Live meeting chat backed by the REST + socket chat API. Reuses the existing
 * lecture chat markup/classes so the surrounding UI stays unchanged.
 *
 * Delivery strategy:
 *  - Realtime via socket.io (`meeting:chat:new`) when the websocket is healthy.
 *  - REST polling fallback every few seconds so messages still sync across
 *    every participant even if the websocket / room broadcast is unavailable.
 */
export default function MeetingChat({ meetingId, userId, isHost }) {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [chatEnabled, setChatEnabled] = useState(true);
    const [isLoading, setIsLoading] = useState(true);
    const [isSending, setIsSending] = useState(false);
    const [isTogglingChat, setIsTogglingChat] = useState(false);

    const socketRef = useRef(null);
    const containerRef = useRef(null);
    const didInitialScrollRef = useRef(false);

    const canChat = Boolean(meetingId && userId);

    // Initial history load + realtime socket + REST polling fallback.
    useEffect(() => {
        if (!canChat) {
            setIsLoading(false);
            return undefined;
        }

        let cancelled = false;
        const baseUrl = getApiBaseUrl();

        const fetchHistory = async ({ initial } = {}) => {
            try {
                const url = `${baseUrl}/meeting/${meetingId}/chat?userid=${encodeURIComponent(
                    userId
                )}&pageNo=1&perPage=100`;
                const res = await fetch(url, { method: "GET" });
                const data = await res.json().catch(() => ({}));
                if (cancelled) return;
                if (res.ok && data?.success !== false) {
                    const body = data.body || {};
                    const incoming = Array.isArray(body.messages)
                        ? body.messages
                        : [];
                    setMessages((prev) => mergeMessages(prev, incoming));
                    if (typeof body.chatEnabled === "boolean") {
                        setChatEnabled(body.chatEnabled);
                    }
                } else if (initial) {
                    console.error("Failed to load chat history:", data);
                }
            } catch (err) {
                if (initial) console.error("Failed to load chat history:", err);
            } finally {
                if (!cancelled && initial) setIsLoading(false);
            }
        };

        fetchHistory({ initial: true });

        // ---- realtime socket ----
        const socketUrl = getSocketUrl();
        const socket = io(socketUrl, {
            auth: { userid: userId },
            transports: ["websocket", "polling"],
            reconnection: true,
            reconnectionAttempts: Infinity,
        });
        socketRef.current = socket;

        const joinMeeting = () => {
            socket.emit("meeting:join", { meetingId }, (res) => {
                if (!res?.success) {
                    console.warn(
                        "[meeting chat] join failed:",
                        res?.message || "unknown error"
                    );
                }
            });
        };

        const handleConnect = () => {
            joinMeeting();
            // Pull anything missed while we were offline.
            fetchHistory({});
        };
        const handleDisconnect = () => {};
        const handleConnectError = (err) => {
            console.warn("[meeting chat] socket connect_error:", err?.message);
        };

        const handleNewMessage = (payload) => {
            if (!payload) return;
            if (payload.meetingId && payload.meetingId !== meetingId) return;
            setMessages((prev) => mergeMessages(prev, [payload]));
        };

        const handleChatEnabled = (payload) => {
            if (!payload) return;
            if (payload.meetingId && payload.meetingId !== meetingId) return;
            if (typeof payload.chatEnabled === "boolean") {
                setChatEnabled(payload.chatEnabled);
            }
        };

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("connect_error", handleConnectError);
        socket.on("meeting:chat:new", handleNewMessage);
        socket.on("meeting:chat:enabled", handleChatEnabled);

        // ---- REST polling fallback (always on; cheap and guarantees sync) ----
        const pollId = setInterval(() => {
            fetchHistory({});
        }, POLL_INTERVAL_MS);

        return () => {
            cancelled = true;
            clearInterval(pollId);
            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);
            socket.off("connect_error", handleConnectError);
            socket.off("meeting:chat:new", handleNewMessage);
            socket.off("meeting:chat:enabled", handleChatEnabled);
            socket.disconnect();
            socketRef.current = null;
        };
    }, [canChat, meetingId, userId]);

    // Auto-scroll: jump to the newest message on first load, and afterwards only
    // when the user is already near the bottom (so reading history isn't yanked).
    useEffect(() => {
        const el = containerRef.current;
        if (!el || messages.length === 0) return;
        if (!didInitialScrollRef.current) {
            el.scrollTop = el.scrollHeight;
            didInitialScrollRef.current = true;
            return;
        }
        const nearBottom =
            el.scrollHeight - el.scrollTop - el.clientHeight < 160;
        if (nearBottom) el.scrollTop = el.scrollHeight;
    }, [messages]);

    const sendViaRest = async (text) => {
        const baseUrl = getApiBaseUrl();
        const res = await fetch(`${baseUrl}/meeting/${meetingId}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userid: userId, message: text }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.success === false) {
            throw new Error(data?.message || "Failed to send message");
        }
        return data?.body?.message;
    };

    const sendViaSocket = (text) =>
        new Promise((resolve) => {
            const socket = socketRef.current;
            if (!socket || !socket.connected) {
                resolve(undefined);
                return;
            }
            let settled = false;
            const timer = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    resolve(undefined);
                }
            }, 5000);
            socket.emit(
                "meeting:chat:send",
                { meetingId, message: text },
                (res) => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    if (res?.success) resolve(res?.body?.message || null);
                    else resolve(undefined);
                }
            );
        });

    const handleSend = async (e) => {
        e.preventDefault();
        const text = input.trim();
        if (!text || isSending || !canChat || !chatEnabled) return;

        setIsSending(true);
        const previousInput = input;
        setInput("");
        try {
            // Prefer socket; fall back to REST if the socket is down or times out.
            let sent = await sendViaSocket(text);
            if (sent === undefined) {
                sent = await sendViaRest(text);
            }
            if (sent) {
                setMessages((prev) => mergeMessages(prev, [sent]));
            }
        } catch (err) {
            console.error("Failed to send chat message:", err);
            // Restore the text so the user can retry.
            setInput((curr) => curr || previousInput);
        } finally {
            setIsSending(false);
        }
    };

    const handleToggleChat = async () => {
        if (!isHost || isTogglingChat || !canChat) return;
        setIsTogglingChat(true);
        const next = !chatEnabled;
        try {
            const baseUrl = getApiBaseUrl();
            const res = await fetch(`${baseUrl}/meeting/${meetingId}/chat`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userid: userId, enabled: next }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.success === false) {
                throw new Error(data?.message || "Failed to update chat");
            }
            const updated = data?.body?.chatEnabled;
            setChatEnabled(typeof updated === "boolean" ? updated : next);
        } catch (err) {
            console.error("Failed to toggle chat:", err);
        } finally {
            setIsTogglingChat(false);
        }
    };

    const placeholder = useMemo(() => {
        if (!chatEnabled) return "Chat is disabled by host";
        return "Message…";
    }, [chatEnabled]);

    return (
        <>
            {isHost && (
                <div className="meetingChatHostBar">
                    <button
                        type="button"
                        className="meetingChatToggleBtn"
                        onClick={handleToggleChat}
                        disabled={isTogglingChat}
                    >
                        {isTogglingChat
                            ? "Updating…"
                            : chatEnabled
                              ? "Disable chat"
                              : "Enable chat"}
                    </button>
                </div>
            )}

            <div className="liveVideoCallChatMessages" ref={containerRef}>
                {isLoading ? (
                    <p className="meetingChatNotice">Loading messages…</p>
                ) : messages.length === 0 ? (
                    <p className="meetingChatNotice">
                        No messages yet. Say hello to your cohort.
                    </p>
                ) : (
                    messages.map((msg) => {
                        const self = msg.senderId === userId;
                        return (
                            <div
                                key={messageKey(msg)}
                                className={`liveVideoCallChatBubble ${self ? "isSelf" : ""}`}
                            >
                                <span className="liveVideoCallChatAuthor">
                                    {self ? "You" : msg.senderName || "Guest"}
                                </span>
                                <p>{msg.message}</p>
                            </div>
                        );
                    })
                )}
            </div>

            <form className="liveVideoCallChatComposer" onSubmit={handleSend}>
                <input
                    type="text"
                    placeholder={placeholder}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    aria-label="Chat message"
                    disabled={!chatEnabled || isSending}
                />
                <button type="submit" disabled={!chatEnabled || isSending}>
                    {isSending ? "Sending…" : "Send"}
                </button>
            </form>
        </>
    );
}
