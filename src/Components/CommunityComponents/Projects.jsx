import "./Projects.css";
import proj from "../../assets/proj.png";
import { MdKeyboardDoubleArrowDown } from "react-icons/md";
import ProjectCards from "./ProjectCards";
import { useState } from "react";

const formatDuration = (startDate, endDate) => {
  if (!startDate || !endDate) return "Unknown Duration";

  const isValidDate = (date) =>
    date && date !== "sadsadsa" && date !== "sadsa" && date !== "asdas";
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return `${startDate} - ${endDate}`;
  }
  return `${startDate} - ${endDate}`;
};

const transformProjects = (firebaseProjects) => {
  return firebaseProjects.map((project) => ({
    name: project.project_name || "Unnamed Project",
    duration: formatDuration(project.start_date, project.end_date),
    description: project.description || "No description available",
    image: project.image || proj,
  }));
};

const Projects = ({ projects: firebaseProjects }) => {
  const transformedProjects = transformProjects(firebaseProjects || []);

  const [showAll, setShowAll] = useState(false);
  const displayedProjects = showAll
    ? transformedProjects
    : transformedProjects.slice(0, 1);

  return (
    <div className="projects-community">
      <div className="projects-heading-community">
        <h3>Projects:</h3>
      </div>
      <div className="projects-section-community">
        {displayedProjects.length > 0 ? (
          displayedProjects.map((project, index) => (
            <div key={project.id || index}>
              <ProjectCards
                name={project.name}
                duration={project.duration}
                description={project.description}
                image={project.image}
              />
              <div className="experienceSectionLine"></div>
            </div>
          ))
        ) : (
          <p className="show-more"  style={{color:"white", fontSize:"12px"}}>No projects available.</p>
        )}
      </div>

      {transformedProjects.length > 1 && (
        <div className="show-more">
          <p>{showAll ? "Show fewer projects" : "Show all projects"}</p>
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

export default Projects;
