import img from "../../assets/placeholder_user.png";
import { FaAngleDoubleRight } from "react-icons/fa";
import "./ProfessionalExperience.css";
import { firestore } from "../../firebase";
import { doc, collection, getDocs } from "firebase/firestore";
import { useState, useEffect } from "react";
import toast, { Toaster } from "react-hot-toast";

const FriendsExperience = ({ userid }) => {
  const [experiences, setExperiences] = useState([]);
  const [showAllExperiences, setShowAllExperiences] = useState(false);

  const getCompanyAbbreviation = (companyName) => {
    if (!companyName || typeof companyName !== "string") return "N/A";

    const words = companyName.trim().split(/\s+/);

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

  const fetchExperiences = async () => {
    if (!userid) {
      console.warn("No userid found in localStorage");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const expCollectionRef = collection(
        userDocRef,
        "professional_experience"
      );
      const expSnapshot = await getDocs(expCollectionRef);

      if (!expSnapshot.empty) {
        const expData = expSnapshot.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            company_name: data.company_name || "Unknown Company",
            description: data.description || "",
            employment_type: data.employment_type || "Unknown",
            start_date: data.start_date || "",
            end_date: data.end_date || "",
            location: data.location || "Unknown Location",
            title: data.title || "Unknown Title",
            created_at: data.created_at || null,
          };
        });
        console.log(
          `Professional experience data for userid ${userid}:`,
          expData
        );
        setExperiences(expData);
      } else {
        console.warn(`No professional experience found for userid: ${userid}`);
        setExperiences([]);
      }
    } catch (error) {
      console.error(
        `Error fetching professional experience for userid ${userid}:`,
        error
      );
      setExperiences([]);
    }
  };

  useEffect(() => {
    fetchExperiences();
  }, [userid]);

  const toggleShowAllExperiences = () => {
    setShowAllExperiences((prev) => !prev);
  };
  function truncateText(text) {
    const maxLength = 160;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
  return (
    <>
      <Toaster position="bottom-center" reverseOrder={false} />
      <div className="professional-experience">
        <div className="professional-experience-heading">
          <div className="edit-header">
            <h3>
              Professional Experience<span className="semi">:</span>
            </h3>
          </div>
        </div>

        <div className="professional-experience-section">
          {experiences.length > 0 ? (
            (showAllExperiences ? experiences : experiences.slice(0, 5)).map(
              (exp, index) => (
                <>
                  <div key={index} className="professional-experience-list">
                    <div className="professional-experience-img">
                      <span>{getCompanyAbbreviation(exp.company_name)}</span>
                    </div>
                    <div className="professional-experience-info">
                      <p style={{ fontSize: 12 }}>
                        {" "}
                        {truncateText(exp.company_name)}
                      </p>
                      <p>{truncateText(exp.employment_type)}</p>
                      <p>
                        {truncateText(exp.start_date)}{" "}
                        {truncateText(exp.end_date ? `- ${exp.end_date}` : "")}
                      </p>{" "}
                      <p>{truncateText(exp.location)}</p>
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
                    {exp.title}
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
              <div className="professional-experience-list">
                <div className="professional-experience-img">
                  <span>N/A</span>
                </div>
                <div className="professional-experience-info">
                  <p style={{ fontSize: 12 }}>No experience available</p>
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
          onClick={toggleShowAllExperiences}
          style={{ cursor: "pointer" }}
        >
          <p>
            {showAllExperiences
              ? "Show less Professional Experience"
              : "Show all Professional Experience"}
          </p>
          <FaAngleDoubleRight className="more-button" />
        </div>
      </div>
    </>
  );
};

export default FriendsExperience;
