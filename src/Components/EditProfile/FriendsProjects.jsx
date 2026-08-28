import { FaAngleDoubleRight } from "react-icons/fa";
import { useState, useEffect } from "react";
import "./Projects.css";
import { firestore } from "../../firebase";
import { doc, collection, getDocs } from "firebase/firestore";
import toast, { Toaster } from "react-hot-toast";

const FriendsProjects = ({ userid }) => {
  const [projects, setProjects] = useState([]);
  const [modalImage, setModalImage] = useState(null);
  const [showAll, setShowAll] = useState(false);

  const fetchData = async () => {
    if (!userid) {
      console.warn("No userid found in localStorage");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const collectionRef = collection(userDocRef, "projects");
      const snapshot = await getDocs(collectionRef);

      if (!snapshot.empty) {
        const data = snapshot.docs.map((doc) => {
          const docData = doc.data();
          return {
            id: doc.id,
            project_name: docData.project_name || "Unknown Project",
            description: docData.description || "No Description",
            start_date: docData.start_date || "",
            end_date: docData.end_date || "",
            image: docData.image || "",
            created_at: docData.created_at || null,
            user_id: docData.user_id || userid,
          };
        });
        console.log(`Projects data for userid ${userid}:`, data);
        setProjects(data);
      } else {
        console.warn(`No projects found for userid: ${userid}`);
        setProjects([]);
      }
    } catch (error) {
      console.error(`Error fetching projects for userid ${userid}:`, error);
      setProjects([]);
    }
  };

  useEffect(() => {
    fetchData();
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
    if (text.length > 45) {
      return text.slice(0, 45) + "...";
    }
    return text;
  };
  return (
    <>
      <Toaster position="bottom-center" reverseOrder={false} />
      <div className="projects">
        <div className="projects-heading">
          <div className="edit-header">
            <h3>
              Projects<span className="semi">:</span>
            </h3>
          </div>
        </div>

        <div className="projects-section">
          {projects.length > 0 ? (
            (showAll ? projects : projects.slice(0, 3)).map(
              (project, index) => (
                <div className="project-container" key={index}>
                  <h3 className="project-name">
                    {truncateHeading(project.project_name)}
                  </h3>
                  <p className="project-duration">
                    {truncateHeading(project.start_date)}{" "}
                    {project.end_date
                      ? `- ${truncateHeading(project.end_date)}`
                      : ""}
                  </p>
                  <div
                    className="project-image"
                    onClick={() => handleImageClick(project.image)}
                    style={{ cursor: "pointer" }}
                  >
                    {project.image ? (
                      <img
                        src={project.image}
                        alt=""
                        height={136}
                        width={147}
                        style={{ borderRadius: "6px" }}
                      />
                    ) : (
                      <span>N/A</span>
                    )}
                  </div>
                  <p className="project-description">
                    {" "}
                    {truncateHeading1(project.description)}
                  </p>
                </div>
              )
            )
          ) : (
            <div className="project-container">
              <div className="project-image">
                <span>N/A</span>
              </div>
              <p style={{ fontSize: 12, color:"white" }}>No projects available</p>
            </div>
          )}
        </div>
        <hr
          style={{
            backgroundColor: "#004B8580",
            height: "2px",
            border: "none",
          }}
        />

        <div className="show-all">
          <p onClick={toggleShowAll} style={{ cursor: "pointer" }}>
            {showAll ? "Show less Projects" : "Show all Projects"}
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

export default FriendsProjects;
