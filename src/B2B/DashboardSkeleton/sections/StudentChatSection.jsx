import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import LeftSideBar from "../../../Components/Chat/LeftSideBar";
import MainChat from "../../../Components/Chat/MainChat";
import { FaArrowLeft, FaList, FaTimes } from "react-icons/fa";
import "../../../userDashbord/seatControl/seatControl.css";
import "./StudentChatSection.css";

export default function StudentChatSection({ institutionalApproved }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [activeChat, setActiveChat] = useState(false);
  const [threadsPanelOpen, setThreadsPanelOpen] = useState(true);
  const isLocked = institutionalApproved === false;

  /* When landing with ?open=userId (e.g. from seat-control), open that conversation */
  useEffect(() => {
    const openId = searchParams.get("open");
    if (openId && openId.trim()) {
      setSelectedConversationId(openId.trim());
      setActiveChat(true);
      setThreadsPanelOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, []);

  const handleConversationClick = (id) => {
    setSelectedConversationId(id);
    setActiveChat(true);
    setThreadsPanelOpen(true);
  };

  const handleBack = () => {
    setActiveChat(false);
    setSelectedConversationId(null);
    setThreadsPanelOpen(true);
  };

  const toggleThreadsPanel = () => {
    setThreadsPanelOpen((prev) => !prev);
  };

  const hideSidebar = activeChat && !threadsPanelOpen;

  if (isLocked) {
    return (
      <div className="studentChatSection seatControl">
        <div className="seatControl__loading">
          Student Chat is unavailable until your institution is approved.
        </div>
      </div>
    );
  }

  return (
    <div className="studentChatSection seatControl">
      <div className="seatControl__header">
        <h1 className="seatControl__title">Student Chat</h1>
        <p className="seatControl__subtitle">
          View and manage all student conversations
        </p>
      </div>

      <div className="studentChatSection__card">
        <div
          className={`studentChatSection__body ${
            activeChat ? "studentChatSection__body--chat-active" : ""
          }`}
        >
          <aside
            className={`studentChatSection__sidebar ${
              hideSidebar ? "studentChatSection__sidebar--hidden" : ""
            }`}
          >
            <LeftSideBar
              onSelect={() => setActiveChat(true)}
              onConversationSelect={handleConversationClick}
              studentChatOnly
              onConversationClick={handleConversationClick}
              useEmailFallbackForUnknown
            />
          </aside>

          <main
            className={`studentChatSection__chat ${
              activeChat ? "studentChatSection__chat--active" : ""
            }`}
          >
            {activeChat && (
              <div className="studentChatSection__toolbar">
                <button
                  type="button"
                  className="studentChatSection__backBtn"
                  onClick={handleBack}
                  aria-label="Back to conversations"
                >
                  <FaArrowLeft /> Back
                </button>
                <button
                  type="button"
                  className="studentChatSection__threadsToggle"
                  onClick={toggleThreadsPanel}
                  aria-label={threadsPanelOpen ? "Hide threads" : "Show threads"}
                  title={threadsPanelOpen ? "Hide threads" : "Show threads"}
                >
                  {threadsPanelOpen ? (
                    <>
                      <FaTimes /> Hide threads
                    </>
                  ) : (
                    <>
                      <FaList /> Show threads
                    </>
                  )}
                </button>
              </div>
            )}
            {selectedConversationId ? (
              <MainChat
                onBack={handleBack}
                conversationId={selectedConversationId}
                useEmailFallbackForUnknown
              />
            ) : (
              <div className="studentChatSection__empty">
                <p>Select a conversation to start chatting</p>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
