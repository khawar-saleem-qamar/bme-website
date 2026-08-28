import ExperienceCard from "./ExperienceCard";
import "./Education.css";
import { MdKeyboardDoubleArrowDown } from "react-icons/md";
import { useState } from "react";

const getDynamicText = (degree) => {
  if (!degree || degree.trim() === "") return "UNK";

  const words = degree
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);

  if (words.length === 0) return "UNK";

  const acronym = words.map((word) => word.charAt(0).toUpperCase()).join("");

  return acronym || "UNK";
};

const Education = ({ education }) => {
  const [showAll, setShowAll] = useState(false);
  const displayedEducation = showAll ? education : education.slice(0, 2);

  return (
    <div className="education">
      <div className="education-heading">
        <h3>Education:</h3>
      </div>

      <div className="education-section">
        {displayedEducation.map((edu) => (
          <div key={edu.id}>
            <ExperienceCard
              dynamic_text={getDynamicText(edu.degree)}
              title={edu.school_name}
              position={`${edu.degree} in ${edu.field_of_study}`}
              duration={`${edu.start_date} - ${edu.end_date}`}
              location={edu.location}
              description={edu.description}
            />
            <div className="experienceSectionLine"></div>
          </div>
        ))}
      </div>
      {education.length > 2 && (
        <div className="show-more">
          <p>Show all Education Levels</p>
          <button
            className="show-more-button"
            onClick={() => setShowAll(!showAll)}
          >
            <MdKeyboardDoubleArrowDown size={27} />
          </button>
        </div>
      )}
    </div>
  );
};

export default Education;
