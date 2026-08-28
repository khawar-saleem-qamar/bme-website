import "./Experience.css";
import { MdKeyboardDoubleArrowDown } from "react-icons/md";
import { useState } from "react";
import ExperienceCard from "./ExperienceCard";

const Experience = ({ experience }) => {
  console.log(experience, "experience");
  const [showAll, setShowAll] = useState(false);
  const displayedExperience = showAll ? experience : experience.slice(0, 2);

  const formatDuration = (startDate, endDate) => {
    if (!startDate && !endDate) return "Unknown duration";
    if (!endDate) return `${startDate} - Present`;
    return `${startDate} - ${endDate}`;
  };

  const getDynamicText = (companyName) => {
    if (!companyName || companyName.trim() === "") return "UNK";

    const words = companyName
      .trim()
      .split(/\s+/)
      .filter((word) => word.length > 0);

    if (words.length === 0) return "UNK";

    const acronym = words.map((word) => word.charAt(0).toUpperCase()).join("");

    return acronym || "UNK";
  };

  return (
    <div className="experience">
      <div className="experience-heading">
        <h3>Professional Experience:</h3>
      </div>

      <div className="experience-section">
        {displayedExperience.map((exp) => (
          <div key={exp.id}>
            <ExperienceCard
              dynamic_text={getDynamicText(exp.company_name)}
              title={exp.title || "Untitled Experience"}
              position={exp.company_name || "Unknown Company"}
              duration={formatDuration(exp.start_date, exp.end_date)}
              location={exp.location || "Unknown Location"}
              description={exp.description || "No description available"}
            />
            <div className="experienceSectionLine"></div>
          </div>
        ))}
      </div>
      <div className="show-more">
        <p>{showAll ? "Show less experience" : "Show all experience"}</p>
        <button
          className="show-more-button"
          onClick={() => setShowAll(!showAll)}
        >
          <MdKeyboardDoubleArrowDown size={27} />
        </button>
      </div>
    </div>
  );
};

export default Experience;
