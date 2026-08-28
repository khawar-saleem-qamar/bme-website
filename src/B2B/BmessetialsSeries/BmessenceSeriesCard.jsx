import React, { memo } from "react";
import BlurUpImage from "../../customComponents/BlurUpImage/BlurUpImage";
import pin from "../../assets/pin.webp";

const LockIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="36"
    height="36"
    viewBox="0 0 24 24"
    fill="#a855f7"
    className="lock-overlay-icon"
  >
    <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
  </svg>
);

function BmessenceSeriesCard({
  mod,
  stripeClass,
  showLock,
  isStackSelected,
  isUserSaved,
  showFocusPin,
  isTroubleshootingFilter,
  staticCopy,
  hasCustomOverview,
  overviewHtml,
  hasCustomSummary,
  summaryText,
  onClick,
  eagerImage,
}) {
  return (
    <div
      className={`bmessential_colus_set bmessence-series-card ${stripeClass} ${showLock ? "locked-course" : ""} ${isStackSelected ? "stack-choose-selected" : ""} ${isUserSaved ? "bmessential-saved-from-dashboard" : ""}`}
      onClick={onClick}
      style={{ position: "relative" }}
    >
      {showFocusPin && (
        <div
          style={{
            position: "absolute",
            top: "8px",
            left: "8px",
            zIndex: 4,
            fontSize: "12px",
            lineHeight: "1",
            padding: "5px 7px",
            borderRadius: "999px",
            fontWeight: 700,
          }}
          title="Selected in your yearly focus stack"
        >
          <img className="pinImage" src={pin} alt="Focus" />
        </div>
      )}
      <div
        className="bmessence-series-card-title bmessence-series-card-line-clamp-title"
        title={mod.title || ""}
      >
        {mod.title || ""}
      </div>
      <div
        className={`bmessential_Why_does_box bmessence-series-card-media${
          isTroubleshootingFilter ? " bmessence-native-thumb" : ""
        }`}
      >
        <div className="bmessential_thumb_placeholder" aria-hidden="true" />
        {mod.thumbnailUrl ? (
          <BlurUpImage
            src={mod.thumbnailUrl}
            alt=""
            objectFit="contain"
            intrinsic={isTroubleshootingFilter}
            loading={eagerImage ? "eager" : "lazy"}
          />
        ) : null}
      </div>
      {hasCustomOverview ? (
        <div
          className="bmessence-series-card-desc bmessence-series-card-desc-rich bmessence-series-card-line-clamp-desc"
          dangerouslySetInnerHTML={{ __html: overviewHtml }}
        />
      ) : (
        <div className="bmessence-series-card-desc bmessence-series-card-line-clamp-desc">
          {staticCopy?.prefix || ""}
          {staticCopy?.accent ? (
            <span className="bmessence-series-card-desc-accent">
              {staticCopy.accent}
            </span>
          ) : null}
          {staticCopy?.suffix || ""}
        </div>
      )}
      {hasCustomSummary ? (
        <div className="bmessence-series-card-subdesc bmessence-series-card-line-clamp-subdesc">
          {summaryText}
        </div>
      ) : (
        <div className="bmessence-series-card-subdesc bmessence-series-card-line-clamp-subdesc">
          {staticCopy?.sub || ""}
        </div>
      )}
      {showLock && (
        <div className="lock-overlay" aria-hidden="true">
          <LockIcon />
        </div>
      )}
    </div>
  );
}

export default memo(BmessenceSeriesCard);
