import React, { useState } from "react";
import { FaGift, FaTimes, FaCopy } from "react-icons/fa";
import { buildReferralLink } from "../../utils/referralSystem";
import "./ReferralInviteModal.css";

export default function ReferralInviteModal({
  userId,
  signupCount = 0,
  spinsAvailable = 0,
  onClose,
}) {
  const [copied, setCopied] = useState(false);
  const referralLink = buildReferralLink(userId);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy your referral link:", referralLink);
    }
  };

  return (
    <div className="referral-invite-overlay" onClick={onClose}>
      <div
        className="referral-invite-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="referral-invite-close"
          onClick={onClose}
          aria-label="Close"
        >
          <FaTimes />
        </button>

        <div className="referral-invite-icon">
          <FaGift />
        </div>

        <h2>Invite Friends, Earn Free Spins</h2>
        <p className="referral-invite-sub">
          Share your unique link. When a friend signs up using your link, you
          earn <strong>1 free spin</strong>.
        </p>

        <div className="referral-invite-stats">
          <div>
            <span className="referral-invite-stat-value">{signupCount}</span>
            <span className="referral-invite-stat-label">Friends joined</span>
          </div>
          <div>
            <span className="referral-invite-stat-value">{spinsAvailable}</span>
            <span className="referral-invite-stat-label">Spins available</span>
          </div>
        </div>

        <label className="referral-invite-label">Your referral link</label>
        <div className="referral-invite-link-row">
          <input type="text" value={referralLink} readOnly />
          <button type="button" onClick={handleCopy}>
            <FaCopy /> {copied ? "Copied" : "Copy"}
          </button>
        </div>

        <p className="referral-invite-hint">
          Link format: platform URL + your unique user ID parameter
        </p>
      </div>
    </div>
  );
}
