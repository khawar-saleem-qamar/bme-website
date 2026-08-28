import img from "../../assets/certificate1.png";
import cert2 from "../../assets/certificate2.png";
import cert3 from "../../assets/certificates3.png";
import cert4 from "../../assets/award.jpg";
import cert5 from "../../assets/award2.png";
import cert6 from "../../assets/award1.png";
import cert7 from "../../assets/award2.png";
import { FaAngleDoubleRight } from "react-icons/fa";
import { useState } from "react";
const certificates = [
  {
    image: img,
    university: "Duke University",
    duration: "Aug 2020 - Present",
    position: "Full Time",
    location: "London",
  },
  {
    image: cert2,
    university: "Duke University",
    duration: "Aug 2020 - Present",
    position: "Full Time",
    location: "London",
  },
  {
    image: cert3,
    university: "Duke University",
    duration: "Aug 2020 - Present",
    position: "Full Time",
    location: "London",
  },
  {
    image: cert7,
    university: "Duke University",
    duration: "Aug 2020 - Present",
    position: "Full Time",
    location: "London",
  },
];

const awards = [
  {
    image: cert4,
    university: "Duke University",
    duration: "Aug 2020 - Present",
    location: "California, USA",
    description: "Long-term monitoring,Long-term monitoring",
  },
  {
    image: cert5,
    university: "Duke University",
    duration: "Aug 2020 - Present",
    location: "California, USA",
    description: "Long-term monitoring,Long-term monitoring",
  },
  {
    image: cert6,
    university: "Duke University",
    duration: "Aug 2020 - Present",
    location: "California, USA",
    description: "Long-term monitoring,Long-term monitoring",
  },
];
import "./Certificates.css";

const Certificates = () => {
  const [modalImage, setModalImage] = useState(null);

  const handleImageClick = (image) => {
    setModalImage(image);
  };

  const closeModal = () => {
    setModalImage(null);
  };
  return (
    <div className="certificates">
      <div className="certificates-heading">
        <h3>
          Certificates<span className="semi">:</span>
        </h3>
      </div>

      <div className="certificates-section">
        {certificates.map((certificate, index) => (
          <div key={index} className="certificates-list">
            <div
              className="certificates-img"
              onClick={() => handleImageClick(certificate.image)}
              style={{ cursor: "pointer" }}
            >
              <img src={certificate.image} />
            </div>
            <div className="certificates-info">
              <h3>{certificate.university}</h3>
              <p>{certificate.position}</p>
              <p>{certificate.duration}</p>
              <p>{certificate.location}</p>
            </div>
          </div>
        ))}
      </div>
      <hr
        style={{
          backgroundColor: "rgba(255, 255, 255, 0.5)",
          height: "1px",
          border: "none",
        }}
      />

      <div className="awards-profile">
        <h3 className="awards-heading">
          Awards & Achievements<span className="semi">:</span>
        </h3>

        <div className="awards-section">
          {awards.map((award, index) => (
            <div key={index} className="awards-list">
              <div
                className="awards-img"
                onClick={() => handleImageClick(award.image)}
                style={{ cursor: "pointer" }}
              >
                <img
                  src={award.image}
                  alt=""
                  height={107}
                  width={156}
                  style={{ borderRadius: "6px" }}
                />
              </div>
              <div className="awards-info">
                <h3>{award.university}</h3>
                <p>{award.duration}</p>
                <p>{award.location}</p>
                <p
                  className="awards-desc"
                  style={{ fontSize: "10px", margin: "0" }}
                >
                  {award.description}
                </p>
              </div>
            </div>
          ))}
        </div>
        <hr
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.5)",
            height: "1px",
            border: "none",
          }}
        />
      </div>
      <div className="show-all">
        <p>Show all Certificates</p>
        <FaAngleDoubleRight className="more-button" />
      </div>

      {modalImage && (
        <div className="modal" onClick={closeModal}>
          {/* <img src={modalImage} alt="Full Screen" className="modal-content" /> */}
          <div
            className="modal-background"
            style={{
              backgroundImage: `url(${modalImage})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              width: "60%",
              height: "90vh",
            }}
          />
        </div>
      )}
    </div>
  );
};

export default Certificates;
