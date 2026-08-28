import img from "../../assets/placeholder_user.png";
import green_plus from "../../assets/green_cross.svg";
import blue_pencil from "../../assets/blue_pencil.svg";
import { FaAngleDoubleRight } from "react-icons/fa";
import "./ProfessionalExperience.css";
import { firestore } from "../../firebase";
import {
  doc,
  collection,
  getDocs,
  addDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { useState, useEffect } from "react";
import toast, { Toaster } from "react-hot-toast";
import CustomDatePicker from "../../customComponents/CustomDatePicker/CustomDatePicker";

const ProfessionalExperience = () => {
  const userid = localStorage.getItem("uid");
  const [experiences, setExperiences] = useState([]);
  const [showDialog, setShowDialog] = useState(false);
  const [showEditIcons, setShowEditIcons] = useState(false);
  const [editingExpId, setEditingExpId] = useState(null);
  const [showAllExperiences, setShowAllExperiences] = useState(false);
  const [formData, setFormData] = useState({
    company_name: "",
    description: "",
    employment_type: "",
    start_date: "",
    end_date: "",
    location: "",
    title: "",
  });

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

  const handleAddExperience = async () => {
    if (!formData.company_name.trim() || !formData.title.trim()) {
      toast.error("Please enter at least company name and title");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const expCollectionRef = collection(
        userDocRef,
        "professional_experience"
      );
      const newExp = {
        company_name: formData.company_name,
        description: formData.description,
        employment_type: formData.employment_type,
        start_date: formData.start_date,
        end_date: formData.end_date,
        location: formData.location,
        title: formData.title,
        created_at: serverTimestamp(),
        user_id: userid,
        id: "",
      };

      const docRef = await addDoc(expCollectionRef, newExp);
      await updateDoc(docRef, { id: docRef.id });

      setFormData({
        company_name: "",
        description: "",
        employment_type: "",
        start_date: "",
        end_date: "",
        location: "",
        title: "",
      });
      setShowDialog(false);
      await fetchExperiences();
      toast.success("Experience added successfully!");
    } catch (error) {
      console.error("Error adding experience:", error);
      toast.error("Failed to add experience");
    }
  };

  const handleEditExperience = async () => {
    if (!formData.company_name.trim() || !formData.title.trim()) {
      toast.error("Please enter at least company name and title");
      return;
    }

    try {
      const expDocRef = doc(
        firestore,
        `users/${userid}/professional_experience/${editingExpId}`
      );
      await updateDoc(expDocRef, {
        company_name: formData.company_name,
        description: formData.description,
        employment_type: formData.employment_type,
        start_date: formData.start_date,
        end_date: formData.end_date,
        location: formData.location,
        title: formData.title,
        created_at: serverTimestamp(),
        user_id: userid,
      });

      setFormData({
        company_name: "",
        description: "",
        employment_type: "",
        start_date: "",
        end_date: "",
        location: "",
        title: "",
      });
      setEditingExpId(null);
      setShowDialog(false);
      await fetchExperiences();
      toast.success("Experience updated successfully!");
    } catch (error) {
      console.error("Error updating experience:", error);
      toast.error("Failed to update experience");
    }
  };

  const openAddDialog = () => {
    setEditingExpId(null);
    setFormData({
      company_name: "",
      description: "",
      employment_type: "",
      start_date: "",
      end_date: "",
      location: "",
      title: "",
    });
    setShowDialog(true);
  };

  const openEditDialog = (exp) => {
    setEditingExpId(exp.id);
    setFormData({
      company_name: exp.company_name,
      description: exp.description,
      employment_type: exp.employment_type,
      start_date: exp.start_date,
      end_date: exp.end_date,
      location: exp.location,
      title: exp.title,
    });
    setShowDialog(true);
  };

  const closeDialog = () => {
    setShowDialog(false);
    setFormData({
      company_name: "",
      description: "",
      employment_type: "",
      start_date: "",
      end_date: "",
      location: "",
      title: "",
    });
    setEditingExpId(null);
  };

  const toggleEditIcons = () => {
    setShowEditIcons((prev) => !prev);
  };

  const toggleShowAllExperiences = () => {
    setShowAllExperiences((prev) => !prev);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  function truncateText(text) {
    const maxLength = 160;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
     function truncateTextText(text) {
    const maxLength = 597;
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
                        {truncateText(exp.company_name)}
                      </p>
                      <p>{truncateText(exp.employment_type)}</p>
                      <p>
                        {truncateText(exp.start_date)}{" "}
                        {truncateText(exp.end_date ? `- ${exp.end_date}` : "")}
                      </p>
                      <p>{truncateText(exp.location)}</p>
                      {showEditIcons && (
                        <img
                          src={blue_pencil}
                          alt="Edit experience"
                          style={{ cursor: "pointer", marginTop: "5px" }}
                          onClick={() => openEditDialog(exp)}
                        />
                      )}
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
                    {truncateTextText(exp.title)}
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
                  <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
                </svg>
              </div>
              <h2 style={{ color: "white" }} className="top-heading">
                {editingExpId ? "Edit Experience" : "Add New Experience"}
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
                  name="company_name"
                  value={formData.company_name}
                  onChange={handleInputChange}
                  placeholder="Company Name"
                  className="input-classname"
                />
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Title"
                  className="input-classname"
                />
                <input
                  type="text"
                  name="employment_type"
                  value={formData.employment_type}
                  onChange={handleInputChange}
                  placeholder="Employment Type (e.g., Full-time)"
                  className="input-classname"
                />
                <CustomDatePicker
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleInputChange}
                  placeholder="Start Date (e.g., 13 Dec 2017)"
                  className="input-classname"
                />
                <CustomDatePicker
                  name="end_date"
                  value={formData.end_date}
                  onChange={handleInputChange}
                  placeholder="End Date (e.g., 13 Dec 2019)"
                  className="input-classname"
                />
                <input
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  placeholder="Location"
                  className="input-classname"
                />
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Description"
                  className="textarea-classname"
                />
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
                  onClick={
                    editingExpId ? handleEditExperience : handleAddExperience
                  }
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
      </div>
    </>
  );
};

export default ProfessionalExperience;
