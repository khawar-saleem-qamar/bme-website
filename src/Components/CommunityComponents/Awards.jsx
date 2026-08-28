import { useState } from "react";
import { MdKeyboardDoubleArrowDown } from "react-icons/md";
import "./Awards.css";
import img from "../../assets/award.jpg";

const Awards = ({ awards }) => {
  const [showAll, setShowAll] = useState(false);
  const displayedAwards = showAll ? awards : awards.slice(0, 2);
  return (
    <div className="awards">
      <div className="awards-heading">
        <h3>Awards & Achievments:</h3>
      </div>

      <div className="awards-section">
        {displayedAwards.map((award, index) => (
          <img
            key={index}
            src={award.image}
            alt="award"
            height={120}
            width={183}
          />
        ))}
      </div>
      <hr />
      <div className="show-more">
        <p>Show All Certificates</p>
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

export default Awards;
