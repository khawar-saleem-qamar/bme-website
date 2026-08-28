import ProfileCard from "./ProfileCard";
import Skills from "../CommunityComponents/Skills";
import Experience from "../CommunityComponents/Experience";
import Certification from "./Certification";
import Education from "./Education";
import Projects from "./Projects";
import profile from "../../assets/ccamera.png";
import Awards from "./Awards";
import { useState, useEffect } from "react";
import { firestore } from "../../firebase";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { gsap } from "gsap";

const LeftSideBar = () => {
  const userid = localStorage.getItem("uid");
  const [userPfp, setUserPfp] = useState(profile);
  const [userCover, setUserCover] = useState(profile);
  const [userName, setUserName] = useState("Unknown User");
  const [userBio, setUserBio] = useState("Unknown Bio");
  const [awards, setAwards] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [experience, setExperience] = useState([]);
  const [projects, setProjects] = useState([]);
  const [skills, setSkills] = useState([]);
  const [education, setEducation] = useState([]);
  const [userChapters, setUserChapters] = useState([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const fetchUserData = async () => {
      if (!userid) {
        console.warn("No userid found in localStorage");
        return;
      }

      try {
        const userDocRef = doc(firestore, "users", userid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists() && userDocSnap.id === userid) {
          const userData = userDocSnap.data();
          console.log(`User data for userid ${userid}:`, userData);
          setUserPfp(userData.pfp || profile);
          setUserCover(userData.coverImage || profile);
          setUserName(userData.name || "Unknown User");
          setUserBio(userData.bio || "Unknown Bio");
          setUserChapters(userData.completedChapters);
        } else {
          console.warn(`No user document found for userid: ${userid}`);
          setUserPfp(profile);
          setUserCover(profile);
          setUserName("Unknown User");
          setUserBio("Unknown Bio");
        }

        const subcollections = [
          { name: "awards", setState: setAwards },
          { name: "certificates", setState: setCertificates },
          { name: "professional_experience", setState: setExperience },
          { name: "projects", setState: setProjects },
          { name: "skills_and_expertise", setState: setSkills },
          { name: "education", setState: setEducation },
        ];

        for (const { name, setState } of subcollections) {
          try {
            const collectionRef = collection(userDocRef, name);
            const snapshot = await getDocs(collectionRef);
            const data = snapshot.docs.map((doc) => ({
              id: doc.id,
              ...doc.data(),
            }));
            console.log(`Fetched ${name} for userid ${userid}:`, data);
            setState(data);
          } catch (error) {
            console.error(
              `Error fetching ${name} for userid ${userid}:`,
              error
            );
            setState([]);
          }
        }
      } catch (error) {
        console.error(`Error fetching user data for userid ${userid}:`, error);
        setUserPfp(profile);
        setUserCover(profile);
        setUserName("Unknown User");
        setUserBio("Unknown Bio");
        setAwards([]);
        setCertificates([]);
        setExperience([]);
        setProjects([]);
        setSkills([]);
        setEducation([]);
      }
    };

    fetchUserData();
  }, [userid]);

  // GSAP Animation for sidebar content
  useEffect(() => {
    // Animate LeftSideBarContent (mobile offcanvas)
    gsap.fromTo(
      ".LeftSideBarContent",
      { x: "-100%", opacity: 0 },
      { x: "0%", opacity: 1, duration: 0.8, ease: "power2.out" }
    );

    // Animate LeftSideBarCont (desktop sidebar)
    gsap.fromTo(
      ".LeftSideBarCont",
      { x: "-100%", opacity: 0 },
      { x: "0%", opacity: 1, duration: 0.8, ease: "power2.out", delay: 0.2 }
    );
  }, []);

  return (
    <>
      {/* Toggle Button - small screens only */}
      <button className="sidebarToggle" onClick={() => setIsOpen(true)}>
        ☰
      </button>

      {/* Offcanvas Sidebar - small screens */}
      <div className={`offcanvasSidebar ${isOpen ? "open" : ""}`}>
        <div className="closeBtnmain">
          <button className="closeBtn" onClick={() => setIsOpen(false)}>
            ✕
          </button>
        </div>
        <div className="LeftSideBarContent">
          <ProfileCard
            imageUrl={userPfp}
            name={userName}
            title={userBio}
            coverImage={userCover}
            userChapters={userChapters}
          />
          <Skills skills={skills} />
          <Experience experience={experience} />
          <Certification certificates={certificates} />
          <Education education={education} />
          <Projects projects={projects} />
          <Awards awards={awards} />
        </div>
      </div>

      {/* Static Sidebar for large screens */}
      <div className="LeftSideBarCont">
        <ProfileCard
          imageUrl={userPfp}
          name={userName}
          title={userBio}
          coverImage={userCover}
        />
        <Skills skills={skills} />
        <Experience experience={experience} />
        <Certification certificates={certificates} />
        <Education education={education} />
        <Projects projects={projects} />
        <Awards awards={awards} />
      </div>
    </>
  );
};

export default LeftSideBar;