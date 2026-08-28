import "./Skills.css";
import { useState } from "react";
import { MdKeyboardDoubleArrowDown } from "react-icons/md";

const Skills = ({ skills }) => {
  console.log(skills, "skills");
  const [showAll, setShowAll] = useState(false);
  const displayedSkills = showAll ? skills : skills.slice(0, 5);
  function truncateText1(text) {
    const maxLength = 10;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
  function truncateText(text) {
    const maxLength = 100;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
  return (
    <div className="skills">
      <div className="skills-heading">
        <h3 style={{ fontSize: "1.4rem" }}>Skills & Expertise :</h3>
      </div>

      <ul className="skills-list">
        {displayedSkills.map((skill, index) => (
          <li key={skill.id} className="skill">
            <h4 className="skill-name">{truncateText1(skill.title)}:</h4>
            <p>
              {truncateText(skill.description) || "No description available"}
            </p>
          </li>
        ))}
      </ul>
      <hr />
      <div className="show-more">
        <p>Show all skills & expertise</p>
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

export default Skills;
