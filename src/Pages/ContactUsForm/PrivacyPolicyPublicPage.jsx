import { useEffect, useState } from "react";
import NavBar from "../../Components/Navbar/navbar";
import "./contactUsForm.css";
import NavBarImg from "../../Components/Navbar/navbarImg";
import PrivacyPolicyDashboard from "../../userDashbord/privacyPolicy/privacyPolicy";

/** Standalone privacy policy (navbar + content only, no user dashboard) — mirrors ContactUs/user & about-us-page. */
export default function PrivacyPolicyPublicPage() {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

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
            Privacy Policy<span>.</span>
          </p>
        </div>
      </div>
      <div className="ContactUsMain">
        <div className="contactusForm">
          <PrivacyPolicyDashboard />
        </div>
      </div>
    </>
  );
}
