import { useEffect, useState } from "react";
import NavBarImg from "./navbarImg";
import NavBar from "./navbar";
import "../../Pages/Home/home.css";
import "../../Pages/NewHome/new.css";

/**
 * Global site header used on New Home, tutor dashboards, board room, etc.
 */
export default function SiteNavbar({ className = "" }) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div
      className={`navbarMain new_home_navbar_spacer ${className}`.trim()}
    >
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
  );
}
