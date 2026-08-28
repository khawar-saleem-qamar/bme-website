import "./Education.css";
import img from "../../assets/placeholder_user.png";
import { FaAngleDoubleRight } from "react-icons/fa";
import { firestore } from "../../firebase";
import { doc, collection, getDocs } from "firebase/firestore";
import { useState, useEffect } from "react";
import toast, { Toaster } from "react-hot-toast";

const FriendsEducation = ({ userid }) => {
  const [educations, setEducations] = useState([]);
  const [showAllEducations, setShowAllEducations] = useState(false);

  const getDegreeAbbreviation = (degree) => {
    if (!degree || typeof degree !== "string") return "N/A";

    const words = degree.trim().split(/\s+/);

    if (words.length === 1) {
      return words[0].charAt(0).toUpperCase();
    } else if (words.length === 4) {
      return words
        .slice(0, 3)
        .map((word) => word.charAt(0).toUpperCase())
        .join("");
    } else {
      return words.map((word) => word.charAt(0).toUpperCase()).join("");
    }
  };

  const fetchEducations = async () => {
    if (!userid) {
      console.warn("No userid found in localStorage");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const eduCollectionRef = collection(userDocRef, "education");
      const eduSnapshot = await getDocs(eduCollectionRef);

      if (!eduSnapshot.empty) {
        const eduData = eduSnapshot.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            degree: data.degree || "Unknown Degree",
            description: data.description || "",
            field_of_study: data.field_of_study || "Unknown",
            start_date: data.start_date || "",
            end_date: data.end_date || "",
            location: data.location || "Unknown Location",
            school_name: data.school_name || "Unknown School",
            created_at: data.created_at || null,
          };
        });
        console.log(`Education data for userid ${userid}:`, eduData);
        setEducations(eduData);
      } else {
        console.warn(`No education found for userid: ${userid}`);
        setEducations([]);
      }
    } catch (error) {
      console.error(`Error fetching education for userid ${userid}:`, error);
      setEducations([]);
    }
  };

  useEffect(() => {
    fetchEducations();
  }, [userid]);

  const toggleShowAllEducations = () => {
    setShowAllEducations((prev) => !prev);
  };
  function truncateText(text) {
    const maxLength = 140;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
  return (
    <>
      <Toaster position="bottom-center" reverseOrder={false} />
      <div className="education-experience">
        <div className="education-experience-heading">
          <div className="edit-header">
            <h3>
              Education<span className="semi">:</span>
            </h3>
          </div>
        </div>

        <div className="education-experience-section">
          {educations.length > 0 ? (
            (showAllEducations ? educations : educations.slice(0, 5)).map(
              (edu, index) => (
                <>
                  <div key={index} className="education-experience-list">
                    <div className="education-experience-img">
                      <span>{getDegreeAbbreviation(edu.degree)}</span>
                    </div>
                    <div className="education-experience-info">
                      <p style={{ fontSize: 12 }}>
                        {truncateText(edu.school_name)}
                      </p>
                      <p>{truncateText(edu.field_of_study)}</p>
                      <p>
                        {truncateText(edu.start_date)}{" "}
                        {truncateText * edu.end_date
                          ? `- ${truncateText(edu.end_date)}`
                          : ""}
                      </p>
                      <p>{truncateText(edu.location)}</p>
                    </div>
                  </div>
                  <div
                    style={{
                      marginTop: 10,
                      marginBottom: 20,
                      fontSize: 12,
                      overflowWrap: "break-word",
                    }}
                  >
                    {edu.degree}
                  </div>
                  <hr
                    style={{
                      backgroundColor: "rgba(255, 255, 255, 0.5)",
                      height: "1px",
                      border: "none",
                    }}
                  />
                </>
              )
            )
          ) : (
            <>
              <div className="education-experience-list">
                <div className="education-experience-img">
                  <span>N/A</span>
                </div>
                <div className="education-experience-info">
                  <p style={{ fontSize: 12 }}>No education available</p>
                </div>
              </div>
              <hr
                style={{
                  backgroundColor: "rgba(255, 255, 255, 0.5)",
                  height: "1px",
                  border: "none",
                }}
              />
            </>
          )}
        </div>

        <div
          className="show-all"
          onClick={toggleShowAllEducations}
          style={{ cursor: "pointer" }}
        >
          <p>
            {showAllEducations ? "Show less Education" : "Show all Education"}
          </p>
          <FaAngleDoubleRight className="more-button" />
        </div>
      </div>
    </>
  );
};

export default FriendsEducation;
