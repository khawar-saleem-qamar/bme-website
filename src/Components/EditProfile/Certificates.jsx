import { FaAngleDoubleRight } from "react-icons/fa";
import green_plus from "../../assets/green_cross.svg";
import blue_pencil from "../../assets/blue_pencil.svg";
import { useState, useEffect } from "react";
import "./Certificates.css";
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
import CustomSelectDropdown from "../../customComponents/CustomSelectDropdown/CustomSelectDropdown";
import { UNIVERSITY_NAME_OPTIONS } from "../../customComponents/CustomSelectDropdown/educationOptions";

const Certificates = () => {
  const userid = localStorage.getItem("uid");
  const [certificates, setCertificates] = useState([]);
  const [awards, setAwards] = useState([]);
  const [modalImage, setModalImage] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [showEditIcons, setShowEditIcons] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);
  const [editingCollection, setEditingCollection] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    university: "",
    location: "",
    start_date: "",
    end_date: "",
    image: "",
    type: "certificate",
  });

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

  const handleImageUpload = async (file) => {
    if (!file) return;

    try {
      const timestamp = Date.now();
      const storagePath = `awards/${userid}/${timestamp}_${file.name}`;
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
    if (!formData.title.trim() || !formData.university.trim()) {
      toast.error("Please enter at least title and university");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userid);
      const collectionName =
        formData.type === "certificate" ? "certificates" : "awards";
      const collectionRef = collection(userDocRef, collectionName);
      const newItem = {
        title: formData.title,
        university: formData.university,
        location: formData.location,
        start_date: formData.start_date,
        end_date: formData.end_date,
        image: formData.image,
        posted_at: serverTimestamp(),
        user_id: userid,
        id: "",
      };

      const docRef = await addDoc(collectionRef, newItem);
      await updateDoc(docRef, { id: docRef.id });

      setFormData({
        title: "",
        university: "",
        location: "",
        start_date: "",
        end_date: "",
        image: "",
        type: "certificate",
      });
      setShowDialog(false);
      await fetchData("certificates", setCertificates);
      await fetchData("awards", setAwards);
      toast.success(`${collectionName} added successfully!`);
    } catch (error) {
      console.error(`Error adding ${formData.type}:`, error);
      toast.error(`Failed to add ${formData.type}`);
    }
  };

  const handleEditItem = async () => {
    if (!formData.title.trim() || !formData.university.trim()) {
      toast.error("Please enter at least title and university");
      return;
    }

    try {
      const itemDocRef = doc(
        firestore,
        `users/${userid}/${editingCollection}/${editingItemId}`
      );
      await updateDoc(itemDocRef, {
        title: formData.title,
        university: formData.university,
        location: formData.location,
        start_date: formData.start_date,
        end_date: formData.end_date,
        image: formData.image,
        posted_at: serverTimestamp(),
        user_id: userid,
      });

      setFormData({
        title: "",
        university: "",
        location: "",
        start_date: "",
        end_date: "",
        image: "",
        type: "certificate",
      });
      setEditingItemId(null);
      setEditingCollection(null);
      setShowDialog(false);
      await fetchData("certificates", setCertificates);
      await fetchData("awards", setAwards);
      toast.success(`${editingCollection} updated successfully!`);
    } catch (error) {
      console.error(`Error updating ${editingCollection}:`, error);
      toast.error(`Failed to update ${editingCollection}`);
    }
  };

  const openAddDialog = () => {
    setEditingItemId(null);
    setEditingCollection(null);
    setFormData({
      title: "",
      university: "",
      location: "",
      start_date: "",
      end_date: "",
      image: "",
      type: "certificate",
    });
    setShowDialog(true);
  };

  const openEditDialog = (item, collectionName) => {
    setEditingItemId(item.id);
    setEditingCollection(collectionName);
    setFormData({
      title: item.title,
      university: item.university,
      location: item.location,
      start_date: item.start_date,
      end_date: item.end_date,
      image: item.image || "",
      type: collectionName === "certificates" ? "certificate" : "award",
    });
    setShowDialog(true);
  };

  const closeDialog = () => {
    setShowDialog(false);
    setFormData({
      title: "",
      university: "",
      location: "",
      start_date: "",
      end_date: "",
      image: "",
      type: "certificate",
    });
    setEditingItemId(null);
    setEditingCollection(null);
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
                    {showEditIcons && (
                      <img
                        src={blue_pencil}
                        alt="Edit certificate"
                        style={{ cursor: "pointer", marginTop: "5px" }}
                        onClick={() =>
                          openEditDialog(certificate, "certificates")
                        }
                      />
                    )}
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
                    {showEditIcons && (
                      <img
                        src={blue_pencil}
                        alt="Edit award"
                        style={{ cursor: "pointer", marginTop: "5px" }}
                        onClick={() => openEditDialog(award, "awards")}
                      />
                    )}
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

        {showDialog && (
          <div className="customDialogOverlay">
            <div className="customDialog">
              <div
                className="congratsCrossIcon"
                onClick={closeDialog}
                style={{ cursor: "pointer" }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="red"
                  stroke="red"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </div>
              <h2 style={{ color: "white" }} className="top-heading">
                {editingItemId ? `Edit ${editingCollection}` : `Add New Item`}
              </h2>
              <div
                style={{
                  display: "grid",
                  gap: "10px",
                  marginBottom: "15px",
                  width: "100%",
                }}
              >
                {!editingItemId && (
                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    style={{
                      padding: "10px",
                      borderRadius: "5px",
                      border: "1px solid #ddd",
                      fontSize: "15px",
                      height: "50px",
                      fontFamily: "Poppins",
                      fontWeight: "600",
                    }}
                  >
                    <option value="certificate">Certificate</option>
                    <option value="award">Award</option>
                  </select>
                )}
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Title"
                  className="input-classname"
                />
                <CustomSelectDropdown
                  name="university"
                  value={formData.university}
                  onChange={handleInputChange}
                  options={UNIVERSITY_NAME_OPTIONS}
                  placeholder="University"
                  className="input-classname"
                  otherLabel="Can't find university? Add custom"
                  otherInputPlaceholder="Type your university name"
                />
                <input
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  placeholder="Location"
                  className="input-classname"
                />
                <CustomDatePicker
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleInputChange}
                  placeholder="Start Date (e.g., 01 Aug 2020)"
                  className="input-classname"
                />
                <CustomDatePicker
                  name="end_date"
                  value={formData.end_date}
                  onChange={handleInputChange}
                  placeholder="End Date (e.g., 30 May 2021)"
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

export default Certificates;
