import "./ExperienceCard.css";

const ExperienceCard = ({
  title,
  position,
  duration,
  location,
  description,
  dynamic_text,
}) => {
  function truncateText(text) {
    const maxLength = 30;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
  return (
    <div className="experience-card">
      <div className="experience-card-container">
        <div className="logo">
          <span>{dynamic_text}</span>
        </div>

        <div className="content">
          <p className="title">{truncateText(title)}</p>
          <p className="position">{truncateText(position)}</p>
          <p className="duration">{truncateText(duration)}</p>
          <p className="location">{truncateText(location)}</p>
        </div>
      </div>
      <p className="description">{truncateText(description)}</p>
    </div>
  );
};

export default ExperienceCard;
