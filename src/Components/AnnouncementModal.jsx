// src/components/AnnouncementModal.jsx
import { FaTimes } from "react-icons/fa";

export default function AnnouncementModal({ announcement, onClose }) {
  return (
    <div className="customDialogOverlay" onClick={onClose}>
      <div
        className="customDialog custum_finner"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-close" onClick={onClose}>
          <FaTimes style={{ color: "white" }} />
        </div>
        <div className="announcement-content">
          <h2>{announcement.title}</h2>
          {announcement.bannerImage && (
            <div className="announcement-imageee">
              <img src={announcement.bannerImage} alt="Announcement Banner" />
            </div>
          )}
          <p>{announcement.message}</p>
        </div>
      </div>
    </div>
  );
}