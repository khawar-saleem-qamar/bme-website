import "./LeftSideBar.css";
import { FaFlag } from "react-icons/fa6";
import pencil from "../../assets/pencil.png";
import profileFallback from "../../assets/guest.png";
import CircularProgress from "./CircularProgress";
import info from "../../assets/info.svg";
import { firestore, storage } from "../../firebase";
import {
  doc,
  getDoc,
  updateDoc,
  getDocs,
  collection,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useEffect, useState, useRef } from "react";
import toast, { Toaster } from "react-hot-toast";
import { gsap } from "gsap";
import useUserTier from "../../hooks/useUserTier";
import {
  getTierStyle,
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor,
} from "../../hooks/tierUtils";

const ProfileCard = ({ imageUrl, name, title }) => {
  const { currentTier, isVerified, isLoading, hasYearlySubscription, swordBadgeSrc } = useUserTier();
  const usernameColor = getUsernameColor(currentTier);

  const tierStyle = getTierStyle(currentTier);
  const profileImageStyle = getProfileImageStyle(currentTier);
  const mainBadge = getMainProfileBadge(currentTier, isVerified);
  const badgeStyle = mainBadge ? getBadgeStyle(mainBadge.isTierBadge) : null;
  const showBadge = hasYearlySubscription || (mainBadge && badgeStyle);
  const profileBadge = hasYearlySubscription ? { src: swordBadgeSrc, alt: "Yearly subscription" } : mainBadge;

  const [quizPercentage, setQuizPercentage] = useState(0);
  const [coursePercentage, setCoursePercentage] = useState(0);
  const [showDialog, setShowDialog] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [formData, setFormData] = useState({
    pfp: "",
    coverImage: "",
    name: "",
    bio: "",
    jobDescription: "",
  });
  const [selectedPfpFile, setSelectedPfpFile] = useState(null);
  const [selectedCoverFile, setSelectedCoverFile] = useState(null);
  const [imageUploadLoading, setImageUploadLoading] = useState(false);
  const [imageUploadLabel, setImageUploadLabel] = useState("");
  const userid = localStorage.getItem("uid");
  const cardRef = useRef(null);

  // GSAP Animation useEffect
  useEffect(() => {
    gsap.fromTo(
      cardRef.current,
      {
        y: -100,
        opacity: 0,
      },
      {
        y: 0,
        opacity: 1,
        duration: 2,
        ease: "power3.out",
      }
    );
  }, []);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const userDocRef = doc(firestore, "users", userid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          console.log("Fetched user data:", userData);

          setFormData({
            pfp: userData.pfp || "",
            coverImage: userData.coverImage || "",
            name: userData.name || "",
            bio: userData.bio || "",
            jobDescription: userData.jobDescription || "",
          });
          setIsBlocked(userData.is_blocked || false);
          console.log("Fetched pfp URL:", userData.pfp);
          console.log("Fetched coverImage URL:", userData.coverImage);
          console.log("Fetched is_blocked:", userData.is_blocked);

          const activeCourses = Array.isArray(userData.activeCourses)
            ? userData.activeCourses
            : [];
          const completedChapters = Array.isArray(userData.completedChapters)
            ? userData.completedChapters
            : [];
          const quizzes = Array.isArray(userData.quizzes)
            ? userData.quizzes
            : [];

          if (activeCourses.length === 0) {
            setCoursePercentage(0);
            console.log(
              "No active courses found, setting coursePercentage to 0"
            );
          } else {
            const coursePercentages = await Promise.all(
              activeCourses.map(async (courseId) => {
                const obtainedCount = completedChapters.filter(
                  (chapter) =>
                    chapter.courseId === courseId && chapter.chapterCompleted
                ).length;

                let totalCount = 0;
                const chaptersCollection = collection(
                  firestore,
                  "courses",
                  courseId,
                  "chapters"
                );
                const chaptersSnapshot = await getDocs(chaptersCollection);
                totalCount = chaptersSnapshot.size;

                const chapterPercentage =
                  totalCount > 0
                    ? Math.round((obtainedCount / totalCount) * 100)
                    : 0;

                console.log(
                  `Course ${courseId}: obtainedCount=${obtainedCount}, totalCount=${totalCount}, percentage=${chapterPercentage}`
                );

                return chapterPercentage;
              })
            );

            const totalCoursePercentage =
              coursePercentages.length > 0
                ? Math.round(
                    coursePercentages.reduce(
                      (sum, percentage) => sum + percentage,
                      0
                    ) / coursePercentages.length
                  )
                : 0;
            setCoursePercentage(totalCoursePercentage);
            console.log("Total course percentage:", totalCoursePercentage);
          }

          const coursesCollection = collection(firestore, "courses");
          const coursesSnapshot = await getDocs(coursesCollection);
          const courseIds = coursesSnapshot.docs.map((doc) => doc.id);

          if (courseIds.length === 0) {
            setQuizPercentage(0);
            console.log("No courses found, setting quizPercentage to 0");
          } else {
            const quizPercentages = await Promise.all(
              courseIds.map(async (courseId) => {
                const obtainedCount = quizzes.filter(
                  (quiz) => quiz.courseId === courseId
                ).length;

                let totalCount = 0;
                const quizCollection = collection(
                  firestore,
                  "courses",
                  courseId,
                  "quiz"
                );
                const quizSnapshot = await getDocs(quizCollection);
                totalCount = quizSnapshot.size;

                const quizPercentage =
                  totalCount > 0
                    ? Math.round((obtainedCount / totalCount) * 100)
                    : 0;

                console.log(
                  `Course ${courseId}: obtainedQuizCount=${obtainedCount}, totalQuizCount=${totalCount}, percentage=${quizPercentage}`
                );

                return quizPercentage;
              })
            );

            const totalQuizPercentage =
              quizPercentages.length > 0
                ? Math.round(
                    quizPercentages.reduce(
                      (sum, percentage) => sum + percentage,
                      0
                    ) / quizPercentages.length
                  )
                : 0;
            setQuizPercentage(totalQuizPercentage);
            console.log("Total quiz percentage:", totalQuizPercentage);
          }
        } else {
          console.warn("User document does not exist for userid:", userid);
          setIsBlocked(false);
          setCoursePercentage(0);
          setQuizPercentage(0);
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
        toast.error("Failed to fetch user data");
        setIsBlocked(false);
        setCoursePercentage(0);
        setQuizPercentage(0);
      }
    };

    if (userid) {
      fetchUserData();
    }
  }, [userid]);

  const handleImageUpload = async (file, type) => {
    if (!file) {
      toast.error(`Please select an image for ${type}`);
      return;
    }

    const uploadLabel =
      type === "profile_pics"
        ? "Uploading profile picture..."
        : "Uploading cover image...";

    setImageUploadLoading(true);
    setImageUploadLabel(uploadLabel);

    try {
      const timestamp = Date.now();
      const storagePath = `${type}/${userid}/${timestamp}_${file.name}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      setFormData((prev) => ({
        ...prev,
        [type === "profile_pics" ? "pfp" : "coverImage"]: downloadURL,
      }));
      if (type === "profile_pics") {
        setSelectedPfpFile(null);
      } else {
        setSelectedCoverFile(null);
      }
      console.log(`Uploaded ${type} URL:`, downloadURL);
      toast.success(
        `${
          type === "profile_pics" ? "Profile picture" : "Cover image"
        } uploaded successfully!`
      );
    } catch (error) {
      console.error(`Error uploading ${type}:`, error);
      toast.error(
        `Failed to upload ${
          type === "profile_pics" ? "profile picture" : "cover image"
        }`
      );
    } finally {
      setImageUploadLoading(false);
      setImageUploadLabel("");
    }
  };

  const openDialog = () => {
    setShowDialog(true);
  };

  const closeDialog = () => {
    if (imageUploadLoading) return;
    setShowDialog(false);
    setSelectedPfpFile(null);
    setSelectedCoverFile(null);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === "jobDescription") {
      // Limit to three words
      const wordCount = value.trim().split(/\s+/).length;
      if (wordCount <= 3) {
        setFormData((prev) => ({ ...prev, [name]: value }));
      }
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handlePfpFileChange = (e) => {
    const file = e.target.files[0];
    setSelectedPfpFile(file);
    handleImageUpload(file, "profile_pics");
  };

  const handleCoverFileChange = (e) => {
    const file = e.target.files[0];
    setSelectedCoverFile(file);
    handleImageUpload(file, "cover_images");
  };

  const handleSave = async () => {
    try {
      const userDocRef = doc(firestore, "users", userid);
      await updateDoc(userDocRef, {
        pfp: formData.pfp,
        coverImage: formData.coverImage,
        name: formData.name,
        bio: formData.bio,
        jobDescription: formData.jobDescription,
      });
      closeDialog();
      toast.success("Profile updated successfully!");
    } catch (error) {
      console.error("Error updating user data:", error);
      toast.error("Failed to update profile");
    }
  };

  // Existing truncation functions
  function truncateText(text) {
    const maxLength = 13;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  function truncateText1(text) {
    const maxLength = 22;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  // Truncation function for bio/about-content
  // Truncates to 100 characters, counting letters, spaces, and all other characters
  function truncateTextBio(text) {
    const maxLength = 462;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  const hasProfileImage = Boolean(formData.pfp);
  const hasCoverImage = Boolean(formData.coverImage);
  const profileImageSrc = hasProfileImage ? formData.pfp : profileFallback;

  return (
    <>
      <Toaster position="bottom-center" reverseOrder={false} />
      <div className="profile-card-container" ref={cardRef}>
        <div className="background-section">
          {hasCoverImage ? (
            <img src={formData.coverImage} alt="cover" />
          ) : (
            <div className="profile-fallback-cover-white" aria-hidden="true" />
          )}
        </div>
        <div
          className="edit-pencil"
          onClick={openDialog}
          style={{ cursor: "pointer" }}
        >
          <img src={pencil} alt="edit" className="pencilIcn" />
        </div>
        <div className="info-section">
          <div className="profile">
            <div className="profile-picture">
              <img
                src={profileImageSrc}
                alt="profile"
                style={profileImageStyle}
                className={!hasProfileImage ? "profile-fallback-avatar" : ""}
              />
              {showBadge && profileBadge && (
                <img
                  src={profileBadge.src}
                  alt={profileBadge.alt}
                  style={{
                    position: "absolute",
                    bottom: "35px",
                    right: "-26px",
                    width: "60px",
                    height: "60px",
                    objectFit: "contain",
                    ...(hasYearlySubscription
                      ? { transform: "rotate(-20deg)" }
                      : {}),
                  }}
                />
              )}
            </div>
            <div className="profile-info">
              <h2 style={{ color: usernameColor }}>{formData.name || name}</h2>
              <p>{truncateText1(formData.jobDescription || title)}</p>
              <h4>Completion Percentage</h4>
              <div className="percentages">
                <span className="percentage-one">
                  <CircularProgress percentage={coursePercentage} />
                  <span>Courses</span>
                </span>
                <span className="percentage-two">
                  <CircularProgress percentage={quizPercentage} />
                  <span>Quizzes</span>
                </span>
              </div>
            </div>
          </div>
          <div className="about-section">
            <h2 className="about-heading">About</h2>
            <p className="about-content">
              {truncateTextBio(formData.bio || title)}
            </p>
            <div className="about-footer">
              <div className="about-profile-info-button">
                {/* <button className="chat-button">Chat</button> */}
                <div className="about-profile">
                  <img src={info} height={20} width={20} alt="info" />
                  <p>About this profile</p>
                </div>
              </div>
              {isBlocked && (
                <div className="buttons">
                  <div className="report">
                    <FaFlag color="red" />
                    <p>Report/block</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {showDialog && (
        <div className="customDialogOverlay">
          <div
            className="customDialog"
            aria-busy={imageUploadLoading}
          >
            <div
              className="congratsCrossIcon"
              onClick={closeDialog}
              style={{
                cursor: "pointer",
                marginBottom: "10px",
                textAlign: "right",
              }}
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
            <h2
              style={{ color: "white", marginBottom: "20px" }}
              className="top-heading"
            >
              Edit Profile
            </h2>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label
                className="low-heading"
                style={{ display: "block", marginBottom: "5px" }}
              >
                Profile Picture
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handlePfpFileChange}
                style={{
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid #ccc",
                  background: "#fff",
                  width: "100%",
                  boxSizing: "border-box",
                }}
              />
              {formData.pfp && (
                <div style={{ marginTop: "10px" }}>
                  <p style={{ color: "white" }} className="low-heading">
                    Current Profile Picture:
                  </p>
                  <img
                    src={formData.pfp}
                    alt="Profile"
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
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label
                style={{ display: "block", marginBottom: "5px" }}
                className="low-heading"
              >
                Cover Image
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleCoverFileChange}
                style={{
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid #ccc",
                  background: "#fff",
                  width: "100%",
                  boxSizing: "border-box",
                }}
              />
              {formData.coverImage && (
                <div style={{ marginTop: "10px" }}>
                  <p style={{ color: "white" }} className="low-heading">
                    Current Cover Image:
                  </p>
                  <img
                    src={formData.coverImage}
                    alt="Cover"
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
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label
                style={{ display: "block", marginBottom: "5px" }}
                className="low-heading"
              >
                Name
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                className="input-classname"
              />
            </div>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label
                className="low-heading"
                style={{ display: "block", marginBottom: "5px" }}
              >
                Job Description
              </label>
              <input
                type="text"
                name="jobDescription"
                value={formData.jobDescription}
                onChange={handleInputChange}
                className="input-classname"
                placeholder="Job Description"
              />
            </div>
            <div style={{ marginBottom: "15px", width: "100%" }}>
              <label
                className="low-heading"
                style={{ display: "block", marginBottom: "5px" }}
              >
                Bio Description
              </label>
              <textarea
                name="bio"
                value={formData.bio}
                onChange={handleInputChange}
                className="textarea-classname"
                placeholder="Enter your bio description"
              />
            </div>
            <div style={{ textAlign: "right" }}>
              <button
                onClick={closeDialog}
                disabled={imageUploadLoading}
                style={{
                  padding: "10px 20px",
                  background: "#ccc",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: imageUploadLoading ? "not-allowed" : "pointer",
                  marginRight: "10px",
                  opacity: imageUploadLoading ? 0.7 : 1,
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={imageUploadLoading}
                style={{
                  padding: "10px 20px",
                  backgroundColor: "#0090FF",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: imageUploadLoading ? "not-allowed" : "pointer",
                  opacity: imageUploadLoading ? 0.7 : 1,
                }}
              >
                Save
              </button>
            </div>
            {imageUploadLoading && (
              <div
                className="profile-edit-modal-upload-overlay"
                role="status"
                aria-live="polite"
                aria-label={imageUploadLabel}
              >
                <div className="profile-edit-modal-upload-inner">
                  <div className="profile-edit-upload-spinner" aria-hidden />
                  <p className="profile-edit-modal-upload-text">
                    {imageUploadLabel}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default ProfileCard;
