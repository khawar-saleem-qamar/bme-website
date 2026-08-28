import { FaAngleDoubleRight } from "react-icons/fa";
import green_plus from "../../assets/green_cross.svg";
import blue_pencil from "../../assets/blue_pencil.svg";
import { useState, useEffect } from "react";
import "./Projects.css";
import { firestore, storage } from "../../firebase";
import {
  doc,
  collection,
  getDocs,
  addDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import toast, { Toaster } from "react-hot-toast";
import CustomDatePicker from "../../customComponents/CustomDatePicker/CustomDatePicker";

const Projects = () => {
  const userid = localStorage.getItem("uid");
  const [projects, setProjects] = useState([]);
  const [modalImage, setModalImage] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [showEditIcons, setShowEditIcons] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [formData, setFormData] = useState({
    project_name: "",
    description: "",
    start_date: "",
    end_date: "",
    image: "",
  });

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

  // Handle image upload to Firebase Storage
  const handleImageUpload = async (file) => {
    if (!file) return;

    try {
      const timestamp = Date.now();
      const storagePath = `project_images/${userid}/${timestamp}_${file.name}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      setFormData((prev) => ({ ...prev, image: downloadURL }));
      toast.success("Image uploaded successfully!");
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error("Failed to upload image");
    }
  };

  const handleAddItem = async () => {
    if (!formData.project_name.trim() || !formData.description.trim()) {
      toast.error("Please enter at least project name and description");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const collectionRef = collection(userDocRef, "projects");
      const newItem = {
        project_name: formData.project_name,
        description: formData.description,
        start_date: formData.start_date,
        end_date: formData.end_date,
        image: formData.image,
        created_at: serverTimestamp(),
        user_id: userid,
        id: "",
      };

      const docRef = await addDoc(collectionRef, newItem);
      await updateDoc(docRef, { id: docRef.id });

      setFormData({
        project_name: "",
        description: "",
        start_date: "",
        end_date: "",
        image: "",
      });
      setShowDialog(false);
      await fetchData();
      toast.success("Project added successfully!");
    } catch (error) {
      console.error("Error adding project:", error);
      toast.error("Failed to add project");
    }
  };

  const handleEditItem = async () => {
    if (!formData.project_name.trim() || !formData.description.trim()) {
      toast.error("Please enter at least project name and description");
      return;
    }

    try {
      const itemDocRef = doc(
        firestore,
        `users/${userid}/projects/${editingItemId}`
      );
      await updateDoc(itemDocRef, {
        project_name: formData.project_name,
        description: formData.description,
        start_date: formData.start_date,
        end_date: formData.end_date,
        image: formData.image,
        created_at: serverTimestamp(),
        user_id: userid,
      });

      setFormData({
        project_name: "",
        description: "",
        start_date: "",
        end_date: "",
        image: "",
      });
      setEditingItemId(null);
      setShowDialog(false);
      await fetchData();
      toast.success("Project updated successfully!");
    } catch (error) {
      console.error("Error updating project:", error);
      toast.error("Failed to update project");
    }
  };

  const openAddDialog = () => {
    setEditingItemId(null);
    setFormData({
      project_name: "",
      description: "",
      start_date: "",
      end_date: "",
      image: "", // Ensure no image is pre-selected
    });
    setShowDialog(true);
  };

  const openEditDialog = (item) => {
    setEditingItemId(item.id);
    setFormData({
      project_name: item.project_name,
      description: item.description,
      start_date: item.start_date,
      end_date: item.end_date,
      image: item.image || "", // Load the existing image
    });
    setShowDialog(true);
  };

  const closeDialog = () => {
    setShowDialog(false);
    setFormData({
      project_name: "",
      description: "",
      start_date: "",
      end_date: "",
      image: "", // Reset image to avoid carryover
    });
    setEditingItemId(null);
  };

  const toggleEditIcons = () => {
    setShowEditIcons((prev) => !prev);
  };

  const toggleShowAll = () => {
    setShowAll((prev) => !prev);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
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
            <div className="edit-options">
              <div className="edit-option" onClick={openAddDialog}>
                <img src={green_plus} alt="" />
              </div>
              <div className="edit-option" onClick={toggleEditIcons}>
                <img src={blue_pencil} alt="" />
              </div>
            </div>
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
                    {truncateHeading1(project.description)}
                  </p>
                  {showEditIcons && (
                    <div>
                      <img
                        src={blue_pencil}
                        alt="Edit project"
                        style={{ cursor: "pointer", marginTop: "5px" }}
                        onClick={() => openEditDialog(project)}
                      />
                    </div>
                  )}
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

        {showDialog && (
          <div className="customDialogOverlay">
            <div className="customDialog">
              <div
                className="congratsCrossIcon"
                onClick={closeDialog}
                style={{ cursor: "pointer", marginBottom: "10px" }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="red"
                >
                  <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l-4.95-4.95a1 1 0 0 0 0-1.41z" />
                </svg>
              </div>
              <h2 style={{ color: "white" }} className="top-heading">
                {editingItemId ? "Edit Project" : "Add New Project"}
              </h2>
              <div
                style={{
                  display: "grid",
                  gap: "10px",
                  marginBottom: "15px",
                  width: "100%",
                }}
              >
                <input
                  type="text"
                  name="project_name"
                  value={formData.project_name}
                  onChange={handleInputChange}
                  placeholder="Project Name"
                  className="input-classname"
                />
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Description"
                  className="textarea-classname"
                />
                <CustomDatePicker
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleInputChange}
                  placeholder="Start Date (e.g., 20 Dec 2024)"
                  className="input-classname"
                />
                <CustomDatePicker
                  name="end_date"
                  value={formData.end_date}
                  onChange={handleInputChange}
                  placeholder="End Date (e.g., 29 Dec 2024)"
                  className="input-classname"
                />
                <div>
                  <label
                    style={{
                      color: "white",
                      marginBottom: "5px",
                      display: "block",
                    }}
                    className="low-heading"
                  >
                    Upload Image
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e.target.files[0])}
                    style={{
                      padding: "10px",
                      borderRadius: "5px",
                      border: "1px solid #ddd",
                      background: "#fff",
                      marginBottom: "10px",
                    }}
                  />
                  {formData.image && (
                    <div style={{ marginTop: "10px" }}>
                      <p style={{ color: "white" }}>Selected Image:</p>
                      <img
                        src={formData.image}
                        alt="Selected"
                        style={{
                          width: "100px",
                          height: "75px",
                          objectFit: "cover",
                          borderRadius: "5px",
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
              <div>
                <button
                  onClick={closeDialog}
                  style={{
                    padding: "10px 20px",
                    background: "#ccc",
                    color: "white",
                    border: "none",
                    borderRadius: "5px",
                    cursor: "pointer",
                    marginRight: "10px",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={editingItemId ? handleEditItem : handleAddItem}
                  style={{
                    padding: "10px 20px",
                    background: "#007bff",
                    color: "white",
                    border: "none",
                    borderRadius: "5px",
                    cursor: "pointer",
                  }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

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

export default Projects;
