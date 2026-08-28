import "./Projects.css";

const ProjectCards = ({ name, duration, description, image }) => {
  function truncateText(text) {
    const maxLength = 40;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
  return (
    <div className="project-container-community">
      <h3 className="project-name-community">{truncateText(name)}</h3>
      <p className="project-duration-community">{truncateText(duration)}</p>
      <div className="project-image-community">
        <img src={image} />
      </div>
      <p className="project-description-community">
        {truncateText(description)}
      </p>
    </div>
  );
};

export default ProjectCards;
