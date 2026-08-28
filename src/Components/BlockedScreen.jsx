// src/components/BlockedScreen.jsx
import gif from "../assets/block.gif";

export default function BlockedScreen() {
  return (
    <div className="customDialogOverlay" style={{ overflow: "hidden" }}>
      <div
        className="customDialog"
        style={{
          width: "100vw",
          height: "100vh",
          maxHeight: "100vh",
          overflow: "hidden",
          textAlign: "center",
        }}
      >
        <div className="announcement-content1" style={{ textAlign: "center" }}>
          <img src={gif} alt="Loading animation" className="my-gif" />
          <h2
            style={{
              color: "var(--secondColor)",
              marginBottom: "15px",
              fontSize: "24px",
              fontWeight: "bold",
            }}
          >
            Account Blocked
          </h2>
          <p style={{ maxWidth: "60rem", textAlign: "center" }}>
            Your account has been temporarily blocked due to a violation of
            our community guidelines or terms of service. Please contact our
            support team at support@example.com for more information or to
            appeal this decision.
          </p>
        </div>
      </div>
    </div>
  );
}