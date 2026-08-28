import React, { useState } from "react";
import InstitutionalRequestIntake from "./InstitutionalRequestIntake";
import DealStateManagement from "./DealStateManagement";
import B2CSubscriptionGranting from "./B2CSubscriptionGranting";
import LearningPathAssignment from "./LearningPathAssignment";
import ActiveStacksVisibility from "./ActiveStacksVisibility";
import StackAnalytics from "./StackAnalytics";
import ArchitectManagement from "./ArchitectManagement";
import StackHistory from "./StackHistory";
import B2CSubscriptionDashboard from "./B2CSubscriptionDashboard";
import "./InternalAdmin.css";

const SECTIONS = [
  { id: "requests", label: "Request intake" },
  { id: "deal-state", label: "Deal states" },
  { id: "b2c-grant", label: "B2C granting" },
  { id: "learning-path", label: "Learning path" },
  { id: "active-stacks", label: "Active stacks" },
  { id: "stack-analytics", label: "Stack analytics" },
  { id: "architect", label: "Architect" },
  { id: "stack-history", label: "Stack history" },
  { id: "b2c-dashboard", label: "B2C dashboard" },
];

/**
 * Single "Internal Admin" tab: sub-nav for request intake, deal states,
 * B2C granting, learning path, active stacks, stack analytics, Architect, stack history, B2C dashboard.
 */
export default function InternalAdminPanel() {
  const [active, setActive] = useState("requests");

  const renderContent = () => {
    switch (active) {
      case "requests":
        return <InstitutionalRequestIntake />;
      case "deal-state":
        return <DealStateManagement />;
      case "b2c-grant":
        return <B2CSubscriptionGranting />;
      case "learning-path":
        return <LearningPathAssignment />;
      case "active-stacks":
        return <ActiveStacksVisibility />;
      case "stack-analytics":
        return <StackAnalytics />;
      case "architect":
        return <ArchitectManagement />;
      case "stack-history":
        return <StackHistory />;
      case "b2c-dashboard":
        return <B2CSubscriptionDashboard />;
      default:
        return <InstitutionalRequestIntake />;
    }
  };

  return (
    <div className="internalAdminPanel">
      <nav className="internalAdminPanel__nav">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`internalAdminPanel__navBtn ${active === s.id ? "active" : ""}`}
            onClick={() => setActive(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>
      <div className="internalAdminPanel__content">
        {renderContent()}
      </div>
    </div>
  );
}
