import "./EditProfile.css";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import LeftSideBar from "../../Components/EditProfile/LeftSideBar";
import SkillsExpertise from "../../Components/EditProfile/SkillsExpertise";
import ProfessionalExperience from "../../Components/EditProfile/ProfessionalExperience";
import Education from "../../Components/EditProfile/Education";
import Certificates from "../../Components/EditProfile/Certificates";
import RightSideBar from "../../Components/EditProfile/RightSideBar";
import Projects from "../../Components/EditProfile/Projects";
import Courses from "../../Components/EditProfile/Courses";
import ProfileDevices from "../../Components/EditProfile/ProfileDevices";
import ProfileBmessentials from "../../Components/EditProfile/ProfileBmessentials";
import ProfileBmessence from "../../Components/EditProfile/ProfileBmessence";
import Footer from "../../Components/footer/footer";
import ActivityCards from "../../Components/Profile/ActivityCards";
import { useEffect, useState } from "react";
import { firestore, auth } from "../../firebase";
import { doc, getDoc, onSnapshot, updateDoc, setDoc } from "firebase/firestore";
import profile from "../../assets/ccamera.png";
import ProductTour from "../../customComponents/ProductTour/ProductTour";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import "../../Components/home/HeadCompHome/homeHead.css";

const EditProfile = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [userPfp, setUserPfp] = useState(profile);
  const [userName, setUserName] = useState("Unknown User");
  const [userBio, setUserBio] = useState("Unknown Bio");
  const [isFreeTrial, setIsFreeTrial] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showTour, setShowTour] = useState(false);
  const userid = localStorage.getItem("uid");

  const tourSteps = [
    {
      title: "Welcome to your personal biomedical engineering portfolio!",
      description:
        "Here, you control how the community and future collaborators see you.", 
      completePage: true,
      scrollPercentage: 0, // ← Fixed typo
    },
    {
      selector: ".left-sidebar-profile",
      title: "",
      description:
        "Your profile banner and picture make your page uniquely yours — click the pencil icon to update them anytime. The About section is where you introduce yourself. Add a short bio about your passions, specialties, and goals.",
      position: "right",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 3,
    },
    {
      selector: ".right-sidebar-profile",
      title: "",
      description:
        "On the right, you’ll see suggested profiles to connect with, helping you expand your professional network.",
      position: "left",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 3,
    },
    {
      selector: ".profile .profile-info .percentages",
      title: "Completion Tracker",
      description:
        "Your portfolio shows your completion percentage for courses and quizzes. This is your progress badge — the more you complete, the stronger your profile looks to peers and mentors.",
      position: "right",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 10,
    },
    {
      selector: ".edit-profile-section-two .activity",
      title: "Activity",
      description:
        "This section records your latest activity regarding your community posts and engagement. Click Show More to view your full history.",
      position: "right",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 20,
    },
    {
      selector: ".skills-expertise",
      title: "Skills & Expertise",
      description:
        "Here you can highlight your technical and biomedical skills. Add skills like imaging analysis, device design, biomechanics, or coding knowledge. This helps others understand your strengths.",
      position: "right",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 20,
    },
    {
      selector: ".professional-experience",
      title: "Professional Experience",
      description:
        "List your internships, research assistantships, or job roles here. Even small projects or lab experiences add weight to your profile.",
      position: "right",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 30,
    },
    {
      selector: ".education-experience",
      title: "Education",
      description:
        "Add your academic background — current program, previous degrees, or certifications. This helps others see your educational journey.",
      position: "right",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 40,
    },
    {
      selector: ".certificates",
      title: "Certificates, Awards & Achievements",
      description:
        "Upload your certifications, achievements, and awards — from course completions to conference presentations. These validate your expertise.",
      position: "right",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 50,
    },
    {
      selector: ".projects",
      title: "Projects",
      description:
        "Showcase your hands-on projects here. Whether it’s a device prototype, lab experiment, or software tool, projects make your portfolio stand out.",
      position: "right",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 60,
    },
    {
      selector: ".courses-container", // ← Fixed: was '.Courses'
      title: "Courses From BMEssentia",
      description:
        "At the bottom, you’ll see your current enrolled courses from BMEssentia",
      position: "right",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 80,
    },
    {
      // selector: '.CoursesNewwwww', // ← Reuse same correct selector
      title: "•	Each card shows your progress in both quizzes and lessons.",
      description:
        "•	This section keeps your learning progress and portfolio connected in one place.",
      scrollFromTop: true, // Enable custom scroll from top
      scrollPercentage: 80,
    },
  ];

  const markTourCompleted = async () => {
    if (!userid) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userid);
      await setDoc(userTutorialDocRef, { PersonalProfile: true }, { merge: true });
      console.log("PersonalProfile tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking personal profile tour as completed:", error);
    }
  };
  const markTourStarted = async () => {
    if (!userid) {
      console.error("No user ID found when marking tour started");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userid);
      await setDoc(userTutorialDocRef, { PersonalProfile: true }, { merge: true });
      console.log("CourseIntro field set to true when tour started");
    } catch (error) {
      console.error("Error setting CourseIntro to true:", error);
    }
  };

  useEffect(() => {
    console.log("Checking tour status for user:", userid);
    const checkTourStatus = async () => {
      if (!userid) {
        console.warn("No user ID found, disabling tour");
        setShowTour(false);
        return;
      }

      try {
        const userTutorialDocRef = doc(firestore, "userTutorials", userid);
        const userTutorialDocSnap = await getDoc(userTutorialDocRef);

        if (userTutorialDocSnap.exists()) {
          const tutorialData = userTutorialDocSnap.data();
          console.log("userTutorials document data:", tutorialData);
          setShowTour(!tutorialData.PersonalProfile);
          console.log("Show tour set to:", !tutorialData.PersonalProfile);
        } else {
          console.warn("userTutorials document not found for user:", userid);
          setShowTour(true);
          console.log("Show tour set to true (no document found)");
        }
      } catch (error) {
        console.error("Error checking tour status:", error);
        setShowTour(true);
        console.log("Show tour set to true due to error");
      }
    };

    checkTourStatus();
  }, [userid]);

  // Handle tour start
  useEffect(() => {
    if (showTour) {
      console.log("Tour is starting for user:", userid);
      markTourStarted();
    } else {
      console.log("Tour is not shown for user:", userid);
    }
  }, [showTour, userid]);

  // Fetch user profile data
  useEffect(() => {
    const fetchUserData = async () => {
      if (!userid) {
        console.warn("No userid found in localStorage");
        setUserPfp(profile);
        setUserName("Unknown User");
        setUserBio("Unknown Bio");
        return;
      }

      try {
        const userDocRef = doc(firestore, "users", userid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists() && userDocSnap.id === userid) {
          const userData = userDocSnap.data();
          console.log(`User data for userid ${userid}:`, userData);
          setUserPfp(userData.pfp || profile);
          setUserName(userData.name || "Unknown User");
          setUserBio(userData.bio || "Unknown Bio");
        } else {
          console.warn(`No user document found for userid: ${userid}`);
          setUserPfp(profile);
          setUserName("Unknown User");
          setUserBio("Unknown Bio");
        }
      } catch (error) {
        console.error(`Error fetching user data for userid ${userid}:`, error);
        setUserPfp(profile);
        setUserName("Unknown User");
        setUserBio("Unknown Bio");
      }
    };

    fetchUserData();
  }, [userid]);

  // Check subscription status for free trial
  useEffect(() => {
    let unsubscribe = () => {};
    const setupSubscriptionListener = async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          console.log("No user is signed in.");
          setIsFreeTrial(false);
          setLoading(false);
          return;
        }

        const userDocRef = doc(firestore, "users", user.uid);
        unsubscribe = onSnapshot(
          userDocRef,
          (doc) => {
            if (doc.exists()) {
              const userData = doc.data();
              const subscriptionPlan = userData.subscriptionPlan;
              setIsFreeTrial(
                subscriptionPlan && subscriptionPlan.plan === "free_trial"
              );
            } else {
              console.log("User document does not exist.");
              setIsFreeTrial(false);
            }
            setLoading(false);
          },
          (error) => {
            console.error("Error listening to subscription plan:", error);
            setIsFreeTrial(false);
            setLoading(false);
          }
        );
      } catch (error) {
        console.error("Error setting up subscription listener:", error);
        setIsFreeTrial(false);
        setLoading(false);
      }
    };

    setupSubscriptionListener();
    return () => unsubscribe();
  }, []);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, []);

  // Handle scroll for navbar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function truncateText(text) {
    const maxLength = 15;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  return (
    <>
      <div className="navbarMain">
        <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
          <div className="nabarHomeMain">
            <div className="navbarHome">
              <NavBarImg />
              <div className="navbarHead">
                <NavBar />
                <div className="homeHeadMain"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="homeHeadMain">
        <div className="homeHead">
          <p className="home_head_beamer">
            <p>
              {truncateText(userName)}
              <span>.</span>
            </p>
          </p>
        </div>
      </div>
      <div className="main">
        <div className="edit-profile">
          <div className="edit-profile-section">
            <aside className="left-sidebar-profile">
              <LeftSideBar imageUrl={userPfp} name={userName} title={userBio} />
            </aside>
            <aside className="right-sidebar-profile">
              <RightSideBar />
            </aside>
          </div>
          <div className="edit-profile-section-two">
            <div className="activity">
              <div className="activity-cards">
                <ActivityCards name={userName} />
              </div>
            </div>
            <SkillsExpertise className="skills-expertise" />
            <ProfessionalExperience className="professional-experience" />
            <Education className="education" />
            <Certificates className="certificates" />
            <Projects className="projects" />
            <Courses className="CoursesNewwwww" />
            <ProfileDevices userid={userid} />
            <ProfileBmessentials userid={userid} />
            <ProfileBmessence userid={userid} />
          </div>
        </div>
      </div>
      <NewHomeFooter />
      {!loading && showTour && (
        <ProductTour
          steps={tourSteps}
          onComplete={() => {
            console.log("Tour completed, calling markTourCompleted");
            markTourCompleted();
          }}
        />
      )}
    </>
  );
};

export default EditProfile;
