import img from "../../assets/proj1.svg";
import { FaAngleDoubleRight } from "react-icons/fa";
import proj2 from "../../assets/proj2.svg";
import proj3 from "../../assets/proj3.svg";
import "./Projects.css";
const projects = [
  {
    name: "Medical Imaging",
    duration: "jan 2018 - May 2020",
    description:
      "Long-term monitoring, lifestyle guidance, and advanced diagnostics.",
    image: img,
  },
  {
    name: "Project Name",
    duration: "jan 2018 - May 2020",
    description:
      "Long-term monitoring, lifestyle guidance, and advanced diagnostics.",
    image: proj2,
  },
  {
    name: "Project Name",
    duration: "jan 2018 - May 2020",
    description:
      "Long-term monitoring, lifestyle guidance, and advanced diagnostics.",
    image: proj3,
  },
];

const Projects = () => {
  return (
    <div className="projects">
      <div className="projects-heading">
        <h3>
          Projects<span className="semi">:</span>
        </h3>
      </div>

      <div className="projects-section">
        {projects.map((project, index) => (
          <div className="project-container" key={index}>
            <h3 className="project-name">{project.name}</h3>
            <p className="project-duration">{project.duration}</p>
            <div className="project-image">
              <img src={project.image} height={136} width={147} />
            </div>
            <p className="project-description">{project.description}</p>
          </div>
        ))}
      </div>
      <hr
        style={{ backgroundColor: "#004B8580", height: "1px", border: "none" }}
      />
      <div className="show-all">
        <p>Show all Projects</p>
        <FaAngleDoubleRight className="more-button" />
      </div>
    </div>
  );
};

export default Projects;
