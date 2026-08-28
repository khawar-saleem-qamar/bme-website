import { useEffect, useState } from "react";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import "../../Pages/Home/home.css";
import "../../Pages/NewHome/new.css";

export default function InstituteNavbar() {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="navbarMain new_home_navbar_spacer institute_flow_navbar">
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
