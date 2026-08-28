import { FaAngleDoubleRight } from "react-icons/fa";
import { useState, useEffect } from "react";
import "./Certificates.css";
import { firestore } from "../../firebase";
import { doc, collection, getDocs } from "firebase/firestore";
import toast, { Toaster } from "react-hot-toast";

const FriendsCertificates = ({ userid }) => {
  const [certificates, setCertificates] = useState([]);
  const [awards, setAwards] = useState([]);
  const [modalImage, setModalImage] = useState(null);
  const [showAll, setShowAll] = useState(false);

  const fetchData = async (subcollection, setData) => {
    if (!userid) {
      console.warn("No userid found in localStorage");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const collectionRef = collection(userDocRef, subcollection);
      const snapshot = await getDocs(collectionRef);

      if (!snapshot.empty) {
        const data = snapshot.docs.map((doc) => {
          const docData = doc.data();
          return {
            id: doc.id,
            title: docData.title || "Unknown Title",
            university: docData.university || "Unknown University",
            location: docData.location || "Unknown Location",
            start_date: docData.start_date || "",
            end_date: docData.end_date || "",
            image: docData.image || "",
            posted_at: docData.posted_at || null,
          };
        });
        console.log(`${subcollection} data for userid ${userid}:`, data);
        setData(data);
      } else {
        console.warn(`No ${subcollection} found for userid: ${userid}`);
        setData([]);
      }
    } catch (error) {
      console.error(
        `Error fetching ${subcollection} for userid ${userid}:`,
        error
      );
      setData([]);
    }
  };

  useEffect(() => {
    fetchData("certificates", setCertificates);
    fetchData("awards", setAwards);
  }, [userid]);

  const toggleShowAll = () => {
    setShowAll((prev) => !prev);
  };

  const handleImageClick = (image) => {
    setModalImage(image);
  };

  const closeModal = () => {
    setModalImage(null);
  };
  const truncateHeading = (text) => {
    if (text.length > 15) {
      return text.slice(0, 15) + "...";
    }
    return text;
  };
  const truncateHeading1 = (text) => {
    if (text.length > 12) {
      return text.slice(0, 12) + "...";
    }
    return text;
  };
  return (
    <>
      <Toaster position="bottom-center" reverseOrder={false} />
      <div className="certificates">
        <div className="certificates-heading">
          <div className="edit-header">
            <h3>
              Certificates<span className="semi">:</span>
            </h3>
          </div>
        </div>

        <div className="certificates-section">
          {certificates.length > 0 ? (
            (showAll ? certificates : certificates.slice(0, 4)).map(
              (certificate, index) => (
                <div key={index} className="certificates-list">
                  <div
                    className="certificates-img"
                    onClick={() => handleImageClick(certificate.image)}
                    style={{ cursor: "pointer" }}
                  >
                    {certificate.image ? (
                      <img
                        src={certificate.image}
                        alt=""
                        height={117}
                        width={156}
                        style={{ borderRadius: "6px" }}
                      />
                    ) : (
                      <span>N/A</span>
                    )}
                  </div>
                  <div className="certificates-info">
                    <h3>{truncateHeading1(certificate.title)}</h3>
                    <p>{truncateHeading1(certificate.university)}</p>
                    <p>
                      {truncateHeading1(certificate.start_date)}{" "}
                      {certificate.end_date
                        ? `- ${truncateHeading1(certificate.end_date)}`
                        : ""}
                    </p>
                    <p>{truncateHeading1(certificate.location)}</p>
                  </div>
                </div>
              )
            )
          ) : (
            <div className="certificates-list">
              <div className="certificates-img">
                <span>N/A</span>
              </div>
              <div className="certificates-info">
                <p style={{ fontSize: 12 }}>No certificates available</p>
              </div>
            </div>
          )}
        </div>
        <hr
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.5)",
            height: "1px",
            border: "none",
          }}
        />

        <div className="awards">
          <h3 className="awards-heading">
            Awards & Achievements<span className="semi">:</span>
          </h3>

          <div className="certificates-section">
            {awards.length > 0 ? (
              (showAll ? awards : awards.slice(0, 3)).map((award, index) => (
                <div key={index} className="awards-list">
                  <div
                    className="awards-img"
                    onClick={() => handleImageClick(award.image)}
                    style={{ cursor: "pointer" }}
                  >
                    {award.image ? (
                      <img
                        src={award.image}
                        alt=""
                        height={107}
                        width={156}
                        style={{ borderRadius: "6px" }}
                      />
                    ) : (
                      <span>N/A</span>
                    )}
                  </div>
                  <div className="awards-info">
                    <h3>{truncateHeading(award.title)}</h3>
                    <p>{truncateHeading(award.university)}</p>
                    <p>
                      {truncateHeading(award.start_date)}{" "}
                      {award.end_date
                        ? `- ${truncateHeading(award.end_date)}`
                        : ""}
                    </p>
                    <p>{truncateHeading(award.location)}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="awards-list">
                <div className="awards-img">
                  <span>N/A</span>
                </div>
                <div className="awards-info">
                  <p style={{ fontSize: 12 }}>No awards available</p>
                </div>
              </div>
            )}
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
          <p onClick={toggleShowAll} style={{ cursor: "pointer" }}>
            {showAll
              ? "Show less Certificates & Awards"
              : "Show all Certificates & Awards"}
          </p>
          <FaAngleDoubleRight className="more-button" />
        </div>

        {modalImage && (
          <div className="modal" onClick={closeModal}>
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
    </>
  );
};

export default FriendsCertificates;
