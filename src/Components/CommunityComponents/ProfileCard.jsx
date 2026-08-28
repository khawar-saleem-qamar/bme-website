import "./ProfileCard.css";
import { RiPencilFill } from "react-icons/ri";
import { firestore } from "../../firebase";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import useUserTier from "../../hooks/useUserTier";
import {
  getTierStyle,
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor,
} from "../../hooks/tierUtils";
import camera from "../../assets/ccamera.png";
import profileFallback from "../../assets/guest.png";

const ProfileCard = ({
  name,
  title,
  imageUrl,
  coverImage,
  customBadgeStyle,
}) => {
  const userId = localStorage.getItem("uid");
  const [points, setPoints] = useState(0);
  const [friendsCount, setFriendsCount] = useState(0);
  const [userChapters, setUserChapters] = useState([]);
  const [activeCourses, setActiveCourses] = useState([]);

  // Use the custom hook for tier and verification
  const { currentTier, isVerified, isLoading, hasYearlySubscription, swordBadgeSrc } = useUserTier();
  const usernameColor = getUsernameColor(currentTier);
  // Get tier-specific styles
  const tierStyle = getTierStyle(currentTier);
  const profileImageStyle = getProfileImageStyle(currentTier);

  // Get the main badge to show (tier badge or shield); yearly subscription has priority
  const mainBadge = getMainProfileBadge(currentTier, isVerified);

  // If we have a badge, get its style with optional custom style
  const badgeStyle = mainBadge
    ? getBadgeStyle(mainBadge.isTierBadge, customBadgeStyle)
    : null;
  const showBadge = hasYearlySubscription || (mainBadge && badgeStyle);
  const profileBadge = hasYearlySubscription ? { src: swordBadgeSrc, alt: "Yearly subscription" } : mainBadge;
  const profileBadgeStyle = profileBadge
    ? (hasYearlySubscription ? getBadgeStyle(true, customBadgeStyle) : badgeStyle)
    : null;

  useEffect(() => {
    if (!userId) {
      console.warn("No userId found in localStorage");
      setPoints(0);
      setFriendsCount(0);
      setUserChapters([]);
      setActiveCourses([]);
      return;
    }

    const userDocRef = doc(firestore, "users", userId);

    // Set up real-time listener with onSnapshot
    const unsubscribe = onSnapshot(
      userDocRef,
      (userDocSnap) => {
        try {
          if (userDocSnap.exists() && userDocSnap.id === userId) {
            const userData = userDocSnap.data();
            console.log(`User data for userId ${userId}:`, userData);

            // Calculate total points from quizzes
            const quizzes = Array.isArray(userData.quizzes)
              ? userData.quizzes
              : [];
            const totalPoints = quizzes.reduce((sum, quiz) => {
              const marks = parseFloat(quiz.quiz_obtained_marks) || 0;
              return sum + marks;
            }, 0);
            setPoints(totalPoints);

            // Set friends count
            const friends = Array.isArray(userData.friends)
              ? userData.friends
              : [];
            setFriendsCount(friends.length);

            // Set completed chapters
            const completedChapters = Array.isArray(userData.completedChapters)
              ? userData.completedChapters
              : [];
            setUserChapters(completedChapters);

            // Set active courses
            const activeCourses = Array.isArray(userData.activeCourses)
              ? userData.activeCourses
              : [];
            setActiveCourses(activeCourses);
          } else {
            console.warn(`No user document found for userId: ${userId}`);
            setPoints(0);
            setFriendsCount(0);
            setUserChapters([]);
            setActiveCourses([]);
          }
        } catch (error) {
          console.error(
            `Error processing user data for userId ${userId}:`,
            error
          );
          setPoints(0);
          setFriendsCount(0);
          setUserChapters([]);
          setActiveCourses([]);
        }
      },
      (error) => {
        console.error(`Error in onSnapshot for userId ${userId}:`, error);
        setPoints(0);
        setFriendsCount(0);
        setUserChapters([]);
        setActiveCourses([]);
      }
    );

    // Cleanup listener on component unmount
    return () => unsubscribe();
  }, [userId, firestore]);

  function truncateText(text) {
    const maxLength = 20;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  const hasProfileImage = Boolean(imageUrl) && imageUrl !== camera;
  const hasCoverImage = Boolean(coverImage) && coverImage !== camera;
  const profileImageSrc = hasProfileImage ? imageUrl : profileFallback;

  return (
    <div className="profile-card">
      <div className="profile-background">
        {hasCoverImage ? (
          <img src={coverImage} alt={`${name}'s profile`} className="profile-cready" />
        ) : (
          <div className="profile-cready profile-cover-fallback-white" aria-hidden="true" />
        )}
        <div
          className="profile-image-container"
          style={{ position: "relative" }}
        >
          <img
            src={profileImageSrc}
            alt={`${name}'s profile`}
            className={`profile-card__image ${!hasProfileImage ? "profile-avatar-fallback" : ""}`}
            style={profileImageStyle}
          />

          {/* Single badge (either yearly sword or tier badge or shield) */}
          {showBadge && profileBadge && profileBadgeStyle && (
            <img
              src={profileBadge.src}
              alt={profileBadge.alt}
              style={{
                ...profileBadgeStyle,
                ...(hasYearlySubscription
                  ? { transform: "rotate(-20deg)" }
                  : {}),
              }}
            />
          )}
        </div>
      </div>
      <div className="profile-card__info">
        <h2 className="profile-card__name" style={{ color: usernameColor }}>
          {name}
        </h2>
        <p className="profile-card__title">{truncateText(title)}</p>
      </div>
      <div className="profile-card__actions">
        <Link
          to="/edit-profile"
          style={{ textDecoration: "none", color: "#0CC0DF" }}
        >
          <span>Edit Profile</span>
        </Link>
        <RiPencilFill color="#0CC0DF" />
      </div>
      <div className="stats">
        <div className="stat-container">
          <div className="number">{points}</div>
          <div className="stat">Points</div>
        </div>
        <div className="stat-container">
          <div className="number">{activeCourses.length}</div>
          <div className="stat">Courses</div>
        </div>
        <div className="stat-container">
          <div className="number">{userChapters.length}</div>
          <div className="stat">Chapters</div>
        </div>
        <div className="stat-container">
          <div className="number">{friendsCount}</div>
          <div className="stat">Friends</div>
        </div>
      </div>
    </div>
  );
};

export default ProfileCard;
