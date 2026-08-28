import "./Certification.css";
import { MdKeyboardDoubleArrowDown } from "react-icons/md";
import { useState } from "react";
import img from "../../assets/certificate.jpg";

const Certification = ({ certificates }) => {
  console.log(certificates, "certificates");
  const [showAll, setShowAll] = useState(false);
  const displayedCertificates = showAll
    ? certificates
    : certificates.slice(0, 2);
  return (
    <div className="certification">
      <div className="certification-heading">
        <h3>Certifications:</h3>
      </div>

      <div className="certification-section">
        {displayedCertificates.map((certificate, index) => (
          <img
            key={index}
            src={certificate.image}
            alt="certificate"
            height={120}
            width={180}
          />
        ))}
      </div>
      <hr />
      <div className="show-more">
        <p>Show all certifications</p>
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

export default Certification;
