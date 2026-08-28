import { FaVideo, FaPhotoVideo } from "react-icons/fa";
import { MdArticle } from "react-icons/md";
import { useState, useRef, useEffect } from "react";
import person from "../../assets/guest.png";
import video from "../../assets/video.png";
import picture from "../../assets/picture.png";
import article from "../../assets/doc.png";
import shield from "../../assets/shield.svg";
import "./PostInput.css";
import CommunityImageGallery from "./CommunityImageGallery";
import { firestore } from "../../firebase";
import { doc, getDoc, updateDoc, serverTimestamp, arrayUnion } from "firebase/firestore";
import toast, { Toaster } from "react-hot-toast";
import { gsap } from "gsap";
import useUserTier from "../../hooks/useUserTier";
import {
  getTierStyle,
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
} from "../../hooks/tierUtils";
import { useCommunityFeed } from "../../contexts/CommunityFeedContext";

const MAX_COMMUNITY_PHOTOS = 10;

const PostInput = () => {
  const { refreshPosts } = useCommunityFeed();
  const { currentTier, isVerified: tierVerified, hasYearlySubscription, swordBadgeSrc } = useUserTier();
  const profileImageStyle = getProfileImageStyle(currentTier);
  const mainBadge = getMainProfileBadge(currentTier, tierVerified);
  const badgeStyle = mainBadge ? getBadgeStyle(mainBadge.isTierBadge) : null;
  const showBadge = hasYearlySubscription || (mainBadge && badgeStyle);
  const profileBadge = hasYearlySubscription ? { src: swordBadgeSrc, alt: "Yearly subscription" } : mainBadge;
  const baseURL = import.meta.env.VITE_REACT_APP_BASE_URL;
  const userId = localStorage.getItem("uid");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileType, setFileType] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [userPfp, setUserPfp] = useState(person);
  const [isVerified, setIsVerified] = useState(false);
  const fileInputRef = useRef(null);
  const postInputRef = useRef(null);

  const [pageEnterTime, setPageEnterTime] = useState(null);
  const timeSpentEnoughRef = useRef(false);

  useEffect(() => {
    setPageEnterTime(Date.now());

    const timer = setTimeout(() => {
      timeSpentEnoughRef.current = true;
    }, 15000);

    return () => {
      clearTimeout(timer);
    };
  }, []);

  const awardCreatePostPoints = async () => {
    if (!userId) return;

    if (!timeSpentEnoughRef.current) {
      console.log("User left or posted too quickly (<15s) → no points");
      return;
    }

    const userDocRef = doc(firestore, "EssentiaPoints", userId);

    try {
      const docSnap = await getDoc(userDocRef);
      if (!docSnap.exists()) {
        console.log("User document does not exist");
        return;
      }

      const data = docSnap.data();
      const dailyActions = data.dailyActions || {};
      const currentAccum = dailyActions.create_post_accum || 0;
      const currentDailyEP = data.dailyEP || 0;
      const currentTotalEP = data.totalEP || 0;
      const currentHiddenPoints = Number(data.hiddenPoints) || 0;
      const currentTier = data.tier || "bronze";

      // Already completed today?
      if (dailyActions.create_post === true) {
        console.log("Create post task already completed today");
        return;
      }

      if (currentAccum >= 1) {
        if (dailyActions.create_post !== true) {
          await updateDoc(userDocRef, {
            "dailyActions.create_post": true,
            lastUpdated: serverTimestamp(),
          });
        }
        return;
      }
      const basePointsRef = doc(firestore, "EPPoints", userId);
      const basePointsSnap = await getDoc(basePointsRef);
      const basePointsData = basePointsSnap.data();
      const basePoints = Number(basePointsData?.CreateCommunityPost) || 5;
      const capReached = currentDailyEP >= 200;

      let pointsToVisible = 0;
      if (!capReached) {
        pointsToVisible = Math.min(basePoints, 200 - currentDailyEP);
      }

      const newAccum = currentAccum + 1;
      const newDailyEP = currentDailyEP + pointsToVisible;
      const newTotalEP = currentTotalEP + pointsToVisible;
      const newHiddenPoints = currentHiddenPoints + basePoints; // Always +20

      const isNowComplete = newAccum === 1;

      let newTier = currentTier;
      if (newTotalEP >= 10000 && !["platinum"].includes(currentTier)) {
        newTier = "platinum";
      } else if (
        newTotalEP >= 4000 &&
        !["gold", "platinum"].includes(currentTier)
      ) {
        newTier = "gold";
      } else if (
        newTotalEP >= 1500 &&
        !["silver", "gold", "platinum"].includes(currentTier)
      ) {
        newTier = "silver";
      }

      await updateDoc(userDocRef, {
        "dailyActions.create_post_accum": newAccum,
        "dailyActions.create_post": isNowComplete,
        dailyEP: newDailyEP,
        totalEP: newTotalEP,
        hiddenPoints: newHiddenPoints,
        tier: newTier,
        lastUpdated: serverTimestamp(),
         streakHistory: arrayUnion(
            {
                  ep: basePoints,
                  subtitle: "You Created a Community Post",
                  timestamp: new Date(),
                  title: "Created a Community Post",
                  type: "ep_earned"
                }
         )
      });

      if (capReached) {
        console.log(
          `Post created → +20 EP earned (hidden only - cap reached) (Task Completed!)`
        );
        toast.success(`Post created successfully!`, {
          position: "bottom-center",
          duration: 4000,
        });
      } else {
        console.log(`Post created → +${pointsToVisible} EP (Task Completed!)`);
        toast.success(`+${pointsToVisible} EP for creating a post!`, {
          position: "bottom-center",
          duration: 4000,
        });
      }
    } catch (error) {
      console.error("Error awarding create_post points:", error);
    }
  };
  useEffect(() => {
    const fetchUserData = async () => {
      // Validate userId before attempting Firestore operation
      if (!userId || typeof userId !== "string" || userId.trim() === "") {
        console.warn("Invalid or missing userId in localStorage");
        toast.error("Please log in to continue.", {
          position: "bottom-center",
          duration: 4000,
        });
        setUserPfp(person);
        setIsVerified(false);
        return;
      }

      try {
        const userDocRef = doc(firestore, "users", userId);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists() && userDocSnap.id === userId) {
          const userData = userDocSnap.data();
          console.log(`User data for userId ${userId}:`, userData);
          setUserPfp(userData.pfp || person);
          setIsVerified(userData.verified || false);
        } else {
          console.warn(`No user document found for userId: ${userId}`);
          setUserPfp(person);
          setIsVerified(false);
        }
      } catch (error) {
        console.error(`Error fetching user data for userId ${userId}:`, error);
        if (
          error.code === "invalid-argument" &&
          error.message.includes("documentPath")
        ) {
          console.error(
            "Invalid document path. Ensure userId is a non-empty string."
          );
          toast.error("Invalid user session. Please log in again.", {
            position: "bottom-center",
            duration: 4000,
          });
        } else {
          toast.error("Error fetching user data.", {
            position: "bottom-center",
            duration: 4000,
          });
        }
        setUserPfp(person);
        setIsVerified(false);
      }
    };

    fetchUserData();
  }, [userId]);

  useEffect(() => {
    // GSAP Animation for post container
    gsap.fromTo(
      ".post-container",
      { y: "-100%", opacity: 0 },
      { y: "0%", opacity: 1, duration: 0.8, ease: "power2.out" }
    );
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
      previewUrls.forEach((url) => {
        if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
      });
    };
  }, [previewUrl, previewUrls]);

  const clearMediaSelection = () => {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    previewUrls.forEach((url) => {
      if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
    });
    setSelectedFile(null);
    setSelectedFiles([]);
    setFileType(null);
    setPreviewUrl(null);
    setPreviewUrls([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileSelect = (event, type) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    if (type === "photo") {
      const imageFiles = files.filter((f) =>
        String(f.type || "").startsWith("image/"),
      );
      if (!imageFiles.length) {
        toast.error("Please select image files only.", {
          position: "bottom-center",
          duration: 3500,
        });
        return;
      }
      if (imageFiles.length > MAX_COMMUNITY_PHOTOS) {
        toast.error(`You can upload up to ${MAX_COMMUNITY_PHOTOS} images at a time.`, {
          position: "bottom-center",
          duration: 4000,
        });
      }
      const photos = imageFiles.slice(0, MAX_COMMUNITY_PHOTOS);
      previewUrls.forEach((url) => {
        if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
      });
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFiles(photos);
      setSelectedFile(null);
      setFileType("photo");
      setPreviewUrl(null);
      setPreviewUrls(photos.map((file) => URL.createObjectURL(file)));
      return;
    }

    const file = files[0];
    previewUrls.forEach((url) => {
      if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
    });
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFiles([]);
    setPreviewUrls([]);
    setSelectedFile(file);
    setFileType(type);
    if (type === "video") {
      setPreviewUrl(URL.createObjectURL(file));
    } else if (type === "article") {
      setPreviewUrl(file.name);
    }
  };

  const openFilePicker = (type) => {
    setFileType(type);
    if (!fileInputRef.current) return;
    fileInputRef.current.accept =
      type === "video"
        ? "video/*"
        : type === "photo"
        ? "image/*"
        : "application/pdf";
    fileInputRef.current.multiple = type === "photo";
    fileInputRef.current.click();
  };

  const handleSubmit = async () => {
    const hasPhotos = fileType === "photo" && selectedFiles.length > 0;
    const hasSingleMedia = Boolean(selectedFile);
    // Validate that at least one field is provided
    if (!description.trim() && !hasPhotos && !hasSingleMedia) {
      toast.error("Please enter a description or select a file to post.", {
        position: "bottom-center",
        duration: 4000,
      });
      return;
    }

    // Validate userId before API call
    if (!userId || typeof userId !== "string" || userId.trim() === "") {
      toast.error("User authentication required. Please log in.", {
        position: "bottom-center",
        duration: 4000,
      });
      return;
    }

    const formData = new FormData();
    // Keep original line breaks in caption text
    if (description.trim()) {
      formData.append("description", description);
    }
    // Always append userId and type
    formData.append("userid", userId);
    formData.append("type", "post");

    if (hasPhotos) {
      if (selectedFiles.length > MAX_COMMUNITY_PHOTOS) {
        toast.error(`You can upload up to ${MAX_COMMUNITY_PHOTOS} images at a time.`, {
          position: "bottom-center",
          duration: 4000,
        });
        return;
      }
      selectedFiles.slice(0, MAX_COMMUNITY_PHOTOS).forEach((file) => {
        formData.append("image", file);
      });
      formData.append(
        "imageCount",
        String(Math.min(selectedFiles.length, MAX_COMMUNITY_PHOTOS)),
      );
    } else if (selectedFile && fileType) {
      if (fileType === "video") {
        formData.append("video", selectedFile);
      } else if (fileType === "article") {
        formData.append("article", selectedFile);
      } else if (fileType === "photo") {
        formData.append("image", selectedFile);
      }
    }

    try {
      const response = await fetch(`${baseURL}/community/createPost`, {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        toast.success("Post created successfully!", {
          position: "bottom-center",
          duration: 4000,
        });
        setDescription("");
        clearMediaSelection();
        await awardCreatePostPoints();
        // Refresh feed via context so the new post appears without a full page reload
        if (typeof refreshPosts === "function") {
          await refreshPosts();
        }
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || "Failed to create post.", {
          position: "bottom-center",
          duration: 4000,
        });
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("An error occurred while creating the post.", {
        position: "bottom-center",
        duration: 4000,
      });
    }
  };

  const removePreview = () => {
    clearMediaSelection();
  };

  const resizePostInput = (el) => {
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = 140;
    const contentHeight = el.scrollHeight;
    if (contentHeight > maxHeight) {
      el.style.height = `${maxHeight}px`;
      el.style.overflowY = "auto";
    } else {
      el.style.height = `${contentHeight}px`;
      el.style.overflowY = "hidden";
    }
  };

  const handleDescriptionChange = (e) => {
    setDescription(e.target.value);
    resizePostInput(e.target);
  };

  useEffect(() => {
    const textarea = postInputRef.current?.querySelector("textarea");
    if (!textarea) return;
    if (!description) {
      textarea.style.height = "auto";
      textarea.style.overflowY = "hidden";
    } else {
      resizePostInput(textarea);
    }
  }, [description]);

  return (
    <div className="post-container">
      <Toaster />
      <div className="profile-and-input">
        <div className="post_input-image" style={{ position: "relative" }}>
          <img
            src={userPfp}
            alt="person"
            height={60}
            width={60}
            style={profileImageStyle}
          />
          {showBadge && profileBadge && (
            <img
              src={profileBadge.src}
              alt={profileBadge.alt}
              style={{
                position: "absolute",
                bottom: "15px",
                right: "-13px",
                width: "30px",
                height: "30px",
                ...(hasYearlySubscription
                  ? { transform: "rotate(-20deg)" }
                  : {}),
              }}
            />
          )}
        </div>
        <div className="post-input" ref={postInputRef}>
          <textarea
            rows={1}
            placeholder="Share what's on your mind..."
            value={description}
            onChange={handleDescriptionChange}
            aria-label="Share what's on your mind"
          />
        </div>
      </div>
      <div style={{ margin: "10px 0", textAlign: "right" }}>
        <button
          onClick={handleSubmit}
          style={{
            padding: "8px 16px",
            background: "#28a745",
            color: "white",
            border: "none",
            borderRadius: "5px",
            cursor: "pointer",
          }}
        >
          Post
        </button>
      </div>
      {(previewUrl || previewUrls.length > 0) && (
        <div
          className="preview-container"
          style={{ margin: "10px 0", textAlign: "center" }}
        >
          {fileType === "video" && previewUrl && (
            <video
              src={previewUrl}
              controls
              style={{ maxWidth: "100%", maxHeight: "300px" }}
            />
          )}
          {fileType === "photo" && previewUrls.length > 0 && (
            <CommunityImageGallery images={previewUrls} compact />
          )}
          {fileType === "photo" && previewUrls.length === 0 && previewUrl && (
            <CommunityImageGallery images={[previewUrl]} compact />
          )}
          {fileType === "article" && previewUrl && (
            <div
              style={{
                padding: "10px",
                background: "#f0f0f0",
                borderRadius: "5px",
              }}
            >
              <p>Selected PDF: {previewUrl}</p>
            </div>
          )}
          <div style={{ marginTop: "10px" }}>
            <button
              onClick={handleSubmit}
              style={{
                padding: "8px 16px",
                background: "#28a745",
                color: "white",
                border: "none",
                borderRadius: "5px",
                marginRight: "10px",
                cursor: "pointer",
              }}
            >
              Upload Post
            </button>
            <button
              onClick={removePreview}
              style={{
                padding: "8px 16px",
                background: "#dc3545",
                color: "white",
                border: "none",
                borderRadius: "5px",
                cursor: "pointer",
              }}
            >
              Remove
            </button>
          </div>
        </div>
      )}
      <div className="share-options">
        <div className="share-option" onClick={() => openFilePicker("video")}>
          <img className="skipopen" src={picture} alt="Video" />
          <p>Video</p>
        </div>
        <div className="share-option" onClick={() => openFilePicker("photo")}>
          <img className="skipopen" src={video} alt="picture" />
          <p>Photo</p>
        </div>
        <div className="share-option" onClick={() => openFilePicker("article")}>
          <img className="skipopen" src={article} alt="article" />
          <p>Upload Article</p>
        </div>
      </div>
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: "none" }}
        multiple
        onChange={(e) => handleFileSelect(e, fileType)}
      />
    </div>
  );
};

export default PostInput;
