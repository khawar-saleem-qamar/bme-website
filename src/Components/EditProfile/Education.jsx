import "./Education.css";
import img from "../../assets/placeholder_user.png";
import green_plus from "../../assets/green_cross.svg";
import blue_pencil from "../../assets/blue_pencil.svg";
import { FaAngleDoubleRight } from "react-icons/fa";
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
import CustomSelectDropdown from "../../customComponents/CustomSelectDropdown/CustomSelectDropdown";
import {
  FIELD_OF_STUDY_OPTIONS,
  SCHOOL_NAME_OPTIONS,
} from "../../customComponents/CustomSelectDropdown/educationOptions";

const Education = () => {
  const userid = localStorage.getItem("uid");
  const [educations, setEducations] = useState([]);
  const [showDialog, setShowDialog] = useState(false);
  const [showEditIcons, setShowEditIcons] = useState(false);
  const [editingEduId, setEditingEduId] = useState(null);
  const [showAllEducations, setShowAllEducations] = useState(false);
  const [formData, setFormData] = useState({
    degree: "",
    description: "",
    field_of_study: "",
    start_date: "",
    end_date: "",
    location: "",
    school_name: "",
  });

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

  const handleAddEducation = async () => {
    if (!formData.degree.trim() || !formData.school_name.trim()) {
      toast.error("Please enter at least degree and school name");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const eduCollectionRef = collection(userDocRef, "education");
      const newEdu = {
        degree: formData.degree,
        description: formData.description,
        field_of_study: formData.field_of_study,
        start_date: formData.start_date,
        end_date: formData.end_date,
        location: formData.location,
        school_name: formData.school_name,
        created_at: serverTimestamp(),
        user_id: userid,
        id: "",
      };

      const docRef = await addDoc(eduCollectionRef, newEdu);
      await updateDoc(docRef, { id: docRef.id });

      setFormData({
        degree: "",
        description: "",
        field_of_study: "",
        start_date: "",
        end_date: "",
        location: "",
        school_name: "",
      });
      setShowDialog(false);
      await fetchEducations();
      toast.success("Education added successfully!");
    } catch (error) {
      console.error("Error adding education:", error);
      toast.error("Failed to add education");
    }
  };

  const handleEditEducation = async () => {
    if (!formData.degree.trim() || !formData.school_name.trim()) {
      toast.error("Please enter at least degree and school name");
      return;
    }

    try {
      const eduDocRef = doc(
        firestore,
        `users/${userid}/education/${editingEduId}`
      );
      await updateDoc(eduDocRef, {
        degree: formData.degree,
        description: formData.description,
        field_of_study: formData.field_of_study,
        start_date: formData.start_date,
        end_date: formData.end_date,
        location: formData.location,
        school_name: formData.school_name,
        created_at: serverTimestamp(),
        user_id: userid,
      });

      setFormData({
        degree: "",
        description: "",
        field_of_study: "",
        start_date: "",
        end_date: "",
        location: "",
        school_name: "",
      });
      setEditingEduId(null);
      setShowDialog(false);
      await fetchEducations();
      toast.success("Education updated successfully!");
    } catch (error) {
      console.error("Error updating education:", error);
      toast.error("Failed to update education");
    }
  };

  const openAddDialog = () => {
    setEditingEduId(null);
    setFormData({
      degree: "",
      description: "",
      field_of_study: "",
      start_date: "",
      end_date: "",
      location: "",
      school_name: "",
    });
    setShowDialog(true);
  };

  const openEditDialog = (edu) => {
    setEditingEduId(edu.id);
    setFormData({
      degree: edu.degree,
      description: edu.description,
      field_of_study: edu.field_of_study,
      start_date: edu.start_date,
      end_date: edu.end_date,
      location: edu.location,
      school_name: edu.school_name,
    });
    setShowDialog(true);
  };

  const closeDialog = () => {
    setShowDialog(false);
    setFormData({
      degree: "",
      description: "",
      field_of_study: "",
      start_date: "",
      end_date: "",
      location: "",
      school_name: "",
    });
    setEditingEduId(null);
  };

  const toggleEditIcons = () => {
    setShowEditIcons((prev) => !prev);
  };

  const toggleShowAllEducations = () => {
    setShowAllEducations((prev) => !prev);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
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
                      {showEditIcons && (
                        <img
                          src={blue_pencil}
                          alt="Edit education"
                          style={{ cursor: "pointer", marginTop: "5px" }}
                          onClick={() => openEditDialog(edu)}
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
                {editingEduId ? "Edit Education" : "Add New Education"}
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
                  name="degree"
                  value={formData.degree}
                  onChange={handleInputChange}
                  placeholder="Degree"
                  className="input-classname"
                />
                <CustomSelectDropdown
                  name="school_name"
                  value={formData.school_name}
                  onChange={handleInputChange}
                  options={SCHOOL_NAME_OPTIONS}
                  placeholder="School / University Name"
                  className="input-classname"
                  otherLabel="Can't find school/university? Add custom"
                  otherInputPlaceholder="Type your school or university name"
                />
                <CustomSelectDropdown
                  name="field_of_study"
                  value={formData.field_of_study}
                  onChange={handleInputChange}
                  options={FIELD_OF_STUDY_OPTIONS}
                  placeholder="Field of Study"
                  className="input-classname"
                  otherLabel="Can't find field? Add custom"
                  otherInputPlaceholder="Type your field of study"
                />
                <CustomDatePicker
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleInputChange}
                  placeholder="Start Date (e.g., 01 Aug 2013)"
                  className="input-classname"
                />
                <CustomDatePicker
                  name="end_date"
                  value={formData.end_date}
                  onChange={handleInputChange}
                  placeholder="End Date (e.g., 30 May 2018)"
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
                    editingEduId ? handleEditEducation : handleAddEducation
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

export default Education;
