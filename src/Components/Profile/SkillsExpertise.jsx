import "./SkillsExpertise.css";
import { FaAngleDoubleRight } from "react-icons/fa";
import green_plus from "../../assets/green_cross.svg";
import blue_pencil from "../../assets/blue_pencil.svg";
import { firestore } from "../../firebase";
import {
  doc,
  collection,
  getDocs,
  addDoc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { useState, useEffect } from "react";
import toast, { Toaster } from "react-hot-toast";

const SkillsExpertise = () => {
  const userid = localStorage.getItem("uid");
  const [skills, setSkills] = useState([]);
  const [showDialog, setShowDialog] = useState(false);
  const [newSkill, setNewSkill] = useState({
    title: "",
    description: "",
  });
  const [showEditIcons, setShowEditIcons] = useState(false);
  const [editingSkillId, setEditingSkillId] = useState(null);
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

  const handleAddSkill = async () => {
    if (!newSkill.title.trim() || !newSkill.description.trim()) {
      toast.error("Please enter both a title and description");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const skillsCollectionRef = collection(
        userDocRef,
        "skills_and_expertise"
      );
      const newSkillData = {
        title: newSkill.title,
        description: newSkill.description,
        created_at: serverTimestamp(),
        id: "",
      };

      const docRef = await addDoc(skillsCollectionRef, newSkillData);
      await updateDoc(docRef, { id: docRef.id });

      setNewSkill({ title: "", description: "" });
      setShowDialog(false);
      await fetchSkills();
      toast.success("Skill added successfully!");
    } catch (error) {
      console.error("Error adding skill:", error);
      toast.error("Failed to add skill");
    }
  };

  const handleEditSkill = async () => {
    if (!newSkill.title.trim() || !newSkill.description.trim()) {
      toast.error("Please enter both a title and description");
      return;
    }

    try {
      const skillDocRef = doc(
        firestore,
        `users/${userid}/skills_and_expertise/${editingSkillId}`
      );
      await updateDoc(skillDocRef, {
        title: newSkill.title,
        description: newSkill.description,
        created_at: serverTimestamp(),
      });

      setNewSkill({ title: "", description: "" });
      setEditingSkillId(null);
      setShowDialog(false);
      await fetchSkills();
      toast.success("Skill updated successfully!");
    } catch (error) {
      console.error("Error updating skill:", error);
      toast.error("Failed to update skill");
    }
  };

  const openAddDialog = () => {
    setEditingSkillId(null);
    setNewSkill({ title: "", description: "" });
    setShowDialog(true);
  };

  const openEditDialog = (skill) => {
    setEditingSkillId(skill.id);
    setNewSkill({
      title: skill.title,
      description: skill.description,
    });
    setShowDialog(true);
  };

  const closeDialog = () => {
    setShowDialog(false);
    setNewSkill({ title: "", description: "" });
    setEditingSkillId(null);
  };

  const toggleEditIcons = () => {
    setShowEditIcons((prev) => !prev);
  };

  const toggleShowAllSkills = () => {
    setShowAllSkills((prev) => !prev);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewSkill((prev) => ({ ...prev, [name]: value }));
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
            <div className="edit-options">
              <div className="edit-option" onClick={openAddDialog}>
                <img src={green_plus} alt="Add skill" />
              </div>
              <div className="edit-option" onClick={toggleEditIcons}>
                <img src={blue_pencil} alt="Toggle edit" />
              </div>
            </div>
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
                  <p style={{ color: "#ccc" }}>
                    {skill.description}
                    {showEditIcons && (
                      <img
                        src={blue_pencil}
                        alt="Edit skill"
                        style={{
                          marginLeft: "10px",
                          cursor: "pointer",
                          verticalAlign: "middle",
                        }}
                        onClick={() => openEditDialog(skill)}
                      />
                    )}
                  </p>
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
            <h2 style={{ color: "white" }}>
              {editingSkillId ? "Edit Skill" : "Add New Skill"}
            </h2>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label
                style={{
                  color: "white",
                  display: "block",
                  marginBottom: "5px",
                }}
              >
                Skill Title
              </label>
              <input
                type="text"
                name="title"
                value={newSkill.title}
                onChange={handleInputChange}
                placeholder="Enter skill title..."
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "5px",
                  border: "1px solid #ddd",
                }}
              />
            </div>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label
                style={{
                  color: "white",
                  display: "block",
                  marginBottom: "5px",
                }}
              >
                Skill Description
              </label>
              <textarea
                name="description"
                value={newSkill.description}
                onChange={handleInputChange}
                placeholder="Enter skill description..."
                style={{
                  width: "100%",
                  minHeight: "100px",
                  padding: "10px",
                  borderRadius: "5px",
                  border: "1px solid #ddd",
                  resize: "vertical",
                }}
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
                onClick={editingSkillId ? handleEditSkill : handleAddSkill}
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
    </>
  );
};

export default SkillsExpertise;
