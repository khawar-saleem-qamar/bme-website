import person from "../../assets/guest.png";
import "./ProfileVerification.css";
import shield from "../../assets/shield.svg";
import { useState, useEffect } from "react";
import { firestore } from "../../firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { gsap } from "gsap";
import useUserTier from "../../hooks/useUserTier";
import {
  getTierStyle,
  getProfileImageStyle,
  getMainProfileBadge,
  getBadgeStyle,
  getUsernameColor,
} from "../../hooks/tierUtils";

const ProfileVerification = ({ customBadgeStyle }) => {
  const userId = localStorage.getItem("uid");
  const [userPfp, setUserPfp] = useState(person);
  const [userName, setUserName] = useState("");
  const [isVerified, setIsVerified] = useState(false);

  const { currentTier, isVerified: tierVerified, hasYearlySubscription, swordBadgeSrc } = useUserTier();
  const usernameColor = getUsernameColor(currentTier);

  const profileImageStyle = getProfileImageStyle(currentTier);
  const mainBadge = getMainProfileBadge(currentTier, tierVerified);
  const badgeStyle = mainBadge
    ? getBadgeStyle(mainBadge.isTierBadge, customBadgeStyle)
    : null;
  const showBadge = hasYearlySubscription || (mainBadge && badgeStyle);
  const profileBadge = hasYearlySubscription ? { src: swordBadgeSrc, alt: "Yearly subscription" } : mainBadge;

  useEffect(() => {
    const fetchUserData = async () => {
      if (!userId) {
        console.warn("No userId found in localStorage");
        return;
      }

      try {
        const userDocRef = doc(firestore, "users", userId);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists() && userDocSnap.id === userId) {
          const userData = userDocSnap.data();
          console.log(`User data for userId ${userId}:`, userData);
          setUserPfp(userData.pfp || person);
          setUserName(userData.name || "No Name");
          setIsVerified(userData.verified || false);
        } else {
          console.warn(`No user document found for userId: ${userId}`);
          setUserPfp(person);
          setUserName("No Name");
          setIsVerified(false);
        }
      } catch (error) {
        console.error(`Error fetching user data for userId ${userId}:`, error);
        setUserPfp(person);
        setUserName("No Name");
        setIsVerified(false);
      }
    };

    fetchUserData();
  }, [userId]);

  // GSAP Animation for profile verification section
  useEffect(() => {
    gsap.fromTo(
      ".profile-verficiation",
      { y: "-100%", opacity: 0 },
      { y: "0%", opacity: 1, duration: 1, ease: "power2.out" }
    );
  }, []);

  const handleVerifyNow = async () => {
    if (!userId) {
      console.warn("No userId found in localStorage");
      return;
    }

    try {
      const userDocRef = doc(firestore, "users", userId);
      const userDocSnap = await getDoc(userDocRef);

      if (!userDocSnap.exists()) {
        console.warn(`No user document found for userId: ${userId}`);
        await updateDoc(userDocRef, { verified: false });
        setIsVerified(false);
        return;
      }

      const userData = userDocSnap.data();
      const subscriptionPlan = userData.subscriptionPlan;

      if (!subscriptionPlan) {
        console.warn(`No subscription plan found for userId: ${userId}`);
        await updateDoc(userDocRef, { verified: false });
        setIsVerified(false);
        return;
      }

      const { plan } = subscriptionPlan;

      if (plan === "free_trial") {
        console.log(
          `User ${userId} has free trial plan, setting verified to false`
        );
        await updateDoc(userDocRef, { verified: false });
        setIsVerified(false);
        return;
      }

      console.log(
        `User ${userId} has a subscription plan, setting verified to true`
      );
      await updateDoc(userDocRef, { verified: true });
      setIsVerified(true);
    } catch (error) {
      console.error(
        `Error verifying subscription for userId ${userId}:`,
        error
      );
      await updateDoc(doc(firestore, "users", userId), { verified: false });
      setIsVerified(false);
    }
  };

  function truncateText(text) {
    const maxLength = 10;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  return (
    <div className="profile-verficiation">
      <div className="profile-verficiation-section">
        <div className="profile-verification-image">
          <img
            src={userPfp}
            alt="Profile"
            height={60}
            width={60}
            className="person"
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
        <div className="profile-verification-info">
          {isVerified ? (
            <div className="profile-verification-text">
              <h3 style={{ color: usernameColor }}>
                {truncateText(userName)}, <span>Verified User</span>
              </h3>
              <p>
                Your account has been verified, giving others confidence to
                interact with you.
              </p>
            </div>
          ) : (
            <div className="profile-verification-text">
              <h3 style={{ color: usernameColor }}>
                {truncateText(userName)},{" "}
                <span>You haven't verified your account yet</span>
              </h3>
              <p>
                A verification badge gives others more confidence to interact
                with you.
              </p>
            </div>
          )}
          {!isVerified && <button onClick={handleVerifyNow}>Verify Now</button>}
        </div>
      </div>
    </div>
  );
};

export default ProfileVerification;
