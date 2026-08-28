import "./FriendProfile.css";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import LeftSideBar from "../../Components/Profile/LeftSideBar";
import RightSideBar from "../../Components/Profile/RightSideBar";
import Footer from "../../Components/footer/footer";
import Courses from "../../Components/Profile/Courses";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import profile from "../../assets/ccamera.png";
import { firestore } from "../../firebase";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import FriendsActivity from "../../Components/Profile/FriendsActivity";
import FriebdsSkills from "../../Components/Profile/FriebdsSkills";
import FriendsExperience from "../../Components/EditProfile/FriendsExperience";
import FriendsEduction from "../../Components/EditProfile/FriendsEduction";
import FriendsCertificates from "../../Components/EditProfile/FriendsCertificates";
import FriendsProjects from "../../Components/EditProfile/FriendsProjects";
import FriendsCourses from "../../Components/EditProfile/FriendsCourses";
import ProfileDevices from "../../Components/EditProfile/ProfileDevices";
import ProfileBmessentials from "../../Components/EditProfile/ProfileBmessentials";
import ProfileBmessence from "../../Components/EditProfile/ProfileBmessence";
import ProductTour from "../../customComponents/ProductTour/ProductTour";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";

const FriendProfile = () => {
  const { id } = useParams();
  console.log(id, "userid");
  const userid = id;
  const [isScrolled, setIsScrolled] = useState(false);
  const [userPfp, setUserPfp] = useState(profile);
  const [userJob, setUserJob] = useState("UnKnown Job");
  const [userName, setUserName] = useState("Unknown User");
  const [userBio, setUserBio] = useState("Unknown Bio");
  const [userCover, setUserCover] = useState(profile);
  const [showTour, setShowTour] = useState(false);
  const [loading, setLoading] = useState(true);
  const useridd = localStorage.getItem("uid");
  const [isFreeTrial, setIsFreeTrial] = useState(false);


  const tourSteps = [
    {
      title: 'Welcome to Friends Profile!',
      description: 'Here, you can see the Personal profile of Friends',
      completePage: true,
      scrollPercentage: 0,
    },

    {
      selector: '.left-sidebar-profile',
      title: '',
      description: 'Their profile banner and picture make their page uniquely theirs. The About section is where they introduce themselves — read a short bio about their passions, specialties, and goals.',
      position: 'right',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 3
    },
    {
      selector: '.right-sidebar-profile',
      title: '',
      description: 'On the right, you’ll see suggested profiles to connect with, helping you expand your professional network.',
      position: 'left',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 3

    },
    {
      selector: '.profile .profile-info .percentages',
      title: 'Completion Tracker',
      description: 'Their portfolio shows their completion percentage for courses and quizzes. This is their progress badge — the more they complete, the stronger their profile looks to peers and mentors.',
      position: 'right',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 10
    },
    {
      selector: '.activity',
      title: 'Activity',
      description: 'This section records their latest activity regarding their community posts and engagement. Click Show More to view their full history.',
      position: 'right',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 20
    },
    {
      selector: '.skills-expertise',
      title: 'Skills & Expertise',
      description: 'Here you can explore their technical and biomedical skills — such as imaging analysis, device design, biomechanics, or coding knowledge. This helps you understand their strengths.',
      position: 'right',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 20
    },
    {
      selector: '.professional-experience',
      title: 'Professional Experience',
      description: 'This area lists their internships, research assistantships, or job roles. Even small projects or lab experiences highlight their professional journey.',
      position: 'right',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 30
    },
    {
      selector: '.education-experience',
      title: 'Education',
      description: 'This section shows their academic background — current program, previous degrees, or certifications — giving insight into their educational journey.',
      position: 'right',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 40
    },
    {
      selector: '.certificates',
      title: 'Certificates, Awards & Achievements',
      description: 'Here you can view their certifications, achievements, and awards — from course completions to conference presentations — showcasing their expertise.',
      position: 'right',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 50
    },
    {
      selector: '.projects',
      title: 'Projects',
      description: 'This section showcases their hands-on projects — whether a device prototype, lab experiment, or software tool — that make their portfolio stand out.',
      position: 'right',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 60
    },
    {
      selector: '.courses-container',
      title: 'Courses From BMEssentia',
      description: 'At the bottom, you’ll see the courses they’re currently enrolled in from BMEssentia.',
      position: 'right',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 80
    },
    {
      title: '• Each card shows their progress in both quizzes and lessons.',
      description: '• This section keeps their learning progress and portfolio connected in one place.',
      scrollFromTop: true,      // Enable custom scroll from top
      scrollPercentage: 80
    },

  ];

  useEffect(() => {
      let unsubscribe = () => {};
      const setupSubscriptionListener = async () => {
        try {
            const userid = localStorage.getItem("uid");

          if (!userid) {
            console.log("No user is signed in.");
            setIsFreeTrial(false);
            setLoading(false);
            return;
          }
  
          const userDocRef = doc(firestore, "users", userid);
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

  const markTourCompleted = async () => {
    if (!useridd) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", useridd);
      await setDoc(userTutorialDocRef, { friendProfile: true }, { merge: true });
      console.log("Friend profile tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking friend profile tour as completed:", error);
    }
  };

  // Function to log tour start (no update needed; completion handles the flag)
  const markTourStarted = () => {
    if (!useridd) {
      console.error("No user ID found when marking tour started");
      return;
    }
    console.log("Friend profile tour started for user:", useridd);
    // Optionally set a 'started' flag here if needed for analytics
  };

  // Check tour status from userTutorials collection
  useEffect(() => {
    console.log("Checking tour status for user:", useridd);
    const checkTourStatus = async () => {
      if (!useridd) {
        console.warn("No user ID found, disabling tour");
        setShowTour(false);
        return;
      }

      try {
        const userTutorialDocRef = doc(firestore, "userTutorials", useridd);
        const userTutorialDocSnap = await getDoc(userTutorialDocRef);

        if (userTutorialDocSnap.exists()) {
          const tutorialData = userTutorialDocSnap.data();
          console.log("userTutorials document data:", tutorialData);
          setShowTour(!tutorialData.friendProfile);
          console.log("Show tour set to:", !tutorialData.friendProfile);
        } else {
          console.warn("userTutorials document not found for user:", useridd);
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
  }, [useridd]);

  // Handle tour start
  useEffect(() => {
    if (showTour) {
      console.log("Tour is starting for user:", useridd);
      markTourStarted();
    } else {
      console.log("Tour is not shown for user:", useridd);
    }
  }, [showTour, useridd]);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const userDocRef = doc(firestore, "users", userid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists() && userDocSnap.id === userid) {
          const userData = userDocSnap.data();
          console.log(`User data for userid ${userid}:`, userData);
          setUserPfp(userData.pfp || profile);
          setUserName(userData.name || "Unknown User");
          setUserBio(userData.bio || "Unknown Bio");
          setUserJob(userData.jobDescription || "Unknown Job");
          setUserCover(userData.coverImage);
        } else {
          console.warn(`No user document found for userid: ${userid}`);
          setUserPfp(profile);
          setUserName("Unknown User");
          setUserBio("Unknown Bio");
          setUserJob("Unknown Job");
        }
      } catch (error) {
        console.error(`Error fetching user data for userid ${userid}:`, error);
        setUserPfp(profile);
        setUserName("Unknown User");
        setUserBio("Unknown Bio");
        setUserJob("Unknown Job");
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [userid]);

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, []);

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
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="homeHeadMain">
        <div className="homeHead">
          <p>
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
              <LeftSideBar
                imageUrl={userPfp}
                name={userName}
                title={userBio}
                userCover={userCover}
                userid={userid}
                userJob={userJob}
              />
            </aside>
            <aside className="right-sidebar-profile">
              <RightSideBar />
            </aside>
          </div>
          <div className="edit-profile-section-two">
            <div className="activity">
              <div className="activity-cards">
                <FriendsActivity name={userName} userid={userid} />
              </div>
            </div>


            <FriebdsSkills userid={userid} className="skills-expertise" />



            <FriendsExperience userid={userid} className="professional-experience" />



            <FriendsEduction userid={userid} className="education" />



            <FriendsCertificates userid={userid} className="certificates" />



            <FriendsProjects userid={userid} className="projects" />


            <FriendsCourses userid={userid} className="CoursesNewwwww" />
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

export default FriendProfile;