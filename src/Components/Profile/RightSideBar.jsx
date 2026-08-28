import { useState, useRef, useEffect } from "react";
import ViewProfileCards from "../EditProfile/ViewProfileCards";
import "./RightSidebar.css";
import { gsap } from "gsap"; // Import GSAP

const RightSideBar = () => {
  const [isOpen3, setIsOpen3] = useState(false);
  const staticSidebarRef = useRef(null); // Ref for static sidebar
  const offcanvasSidebarRef = useRef(null); // Ref for offcanvas sidebar

  // GSAP Animation for static sidebar
  useEffect(() => {
    gsap.fromTo(
      staticSidebarRef.current,
      {
        x: 300, // Start 300px to the right
        opacity: 0, // Start invisible
      },
      {
        x: 0, // End at original position
        opacity: 1, // Fade in
        duration: 2, // Animation duration (1 second)
        ease: "power3.out", // Smooth easing
      }
    );
  }, []); // Empty dependency array to run once on mount

  // GSAP Animation for offcanvas sidebar
  useEffect(() => {
    if (isOpen3 && offcanvasSidebarRef.current) {
      gsap.fromTo(
        offcanvasSidebarRef.current,
        {
          x: 300, // Start 300px to the right
          opacity: 0, // Start invisible
        },
        {
          x: 0, // End at original position
          opacity: 1, // Fade in
          duration: 2, // Animation duration (1 second)
          ease: "power3.out", // Smooth easing
        }
      );
    }
  }, [isOpen3]); // Run when isOpen3 changes

  return (
    <>
      {/* Toggle Button - small screens only */}
      <button className="sidebarToggle4" onClick={() => setIsOpen3(true)}>
        ☰
      </button>

      {/* Offcanvas Sidebar - small screens */}
      <div className={`offcanvasSidebar3 ${isOpen3 ? "open3" : ""}`}>
        <div className="closeBtnmain3">
          <button className="closeBtn3" onClick={() => setIsOpen3(false)}>
            ✕
          </button>
        </div>
        <div
          className="rightbar-container-edit-profile2"
          ref={offcanvasSidebarRef}
        >
          <div className="rightbar-heading">
            <h3>More Profiles For You</h3>
          </div>
          <div className="profiles">
            <ViewProfileCards />
          </div>
        </div>
      </div>

      {/* Static Sidebar for large screens */}
      <div className="rightbar-container-edit-profile" ref={staticSidebarRef}>
        <div className="rightbar-heading">
          <h3>More Profiles For You</h3>
        </div>
        <div className="profiles">
          <ViewProfileCards />
        </div>
      </div>
    </>
  );
};

export default RightSideBar;