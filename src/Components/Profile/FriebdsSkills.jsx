import "./SkillsExpertise.css";
import { FaAngleDoubleRight } from "react-icons/fa";
import { firestore } from "../../firebase";
import { doc, collection, getDocs } from "firebase/firestore";
import { useState, useEffect } from "react";
import toast, { Toaster } from "react-hot-toast";

const FriebdsSkills = ({ userid }) => {
  const [skills, setSkills] = useState([]);
  const [showAllSkills, setShowAllSkills] = useState(false);

  const fetchSkills = async () => {
    if (!userid) {
      console.warn("No userid found in localStorage");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const skillsCollectionRef = collection(
        userDocRef,
        "skills_and_expertise"
      );
      const skillsSnapshot = await getDocs(skillsCollectionRef);

      if (!skillsSnapshot.empty) {
        const skillsData = skillsSnapshot.docs
          .map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              title: data.title,
              description: data.description || "No description available",
              created_at: data.created_at
                ? new Date(data.created_at.toDate()).toLocaleString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                    timeZone: "Asia/Kolkata",
                  })
                : "Unknown date",
              raw_created_at: data.created_at || null,
            };
          })
          .sort((a, b) => {
            const aTime = a.raw_created_at ? a.raw_created_at.toMillis() : 0;
            const bTime = b.raw_created_at ? b.raw_created_at.toMillis() : 0;
            return bTime - aTime;
          });
        console.log(`Skills data for userid ${userid}:`, skillsData);
        setSkills(skillsData);
      } else {
        console.warn(`No skills found for userid: ${userid}`);
        setSkills([]);
      }
    } catch (error) {
      console.error(`Error fetching skills for userid ${userid}:`, error);
      setSkills([]);
    }
  };

  useEffect(() => {
    fetchSkills();
  }, [userid]);

  const toggleShowAllSkills = () => {
    setShowAllSkills((prev) => !prev);
  };

  return (
    <>
      <Toaster position="bottom-center" reverseOrder={false} />
      <div className="skills-expertise">
        <div className="skills-heading">
          <div className="edit-header">
            <h3>
              Skills & Expertise<span className="semi">:</span>
            </h3>
          </div>
        </div>

        <ul className="skills-section">
          {skills.length > 0 ? (
            (showAllSkills ? skills : skills.slice(0, 5)).map((skill) => (
              <li key={skill.id} className="skills-list">
                <div>
                  <h4 style={{ color: "#fff", marginBottom: "5px" }}>
                    {skill.title}
                  </h4>
                  <p style={{ color: "#ccc" }}>{skill.description}</p>
                </div>
                <hr
                  style={{
                    backgroundColor: "rgba(255, 255, 255, 0.5)",
                    height: "1px",
                    border: "none",
                  }}
                />
              </li>
            ))
          ) : (
            <li className="skills-list">
              <p>No skills available</p>
              <hr
                style={{
                  backgroundColor: "rgba(255, 255, 255, 0.5)",
                  height: "1px",
                  border: "none",
                }}
              />
            </li>
          )}
        </ul>
        <div
          className="show-all"
          onClick={toggleShowAllSkills}
          style={{ cursor: "pointer" }}
        >
          <p>{showAllSkills ? "Show less Skills" : "Show all Skills"}</p>
          <FaAngleDoubleRight className="more-button" />
        </div>
      </div>
    </>
  );
};

export default FriebdsSkills;
