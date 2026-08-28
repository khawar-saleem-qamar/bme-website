import { useEffect, useState } from "react";
import AboutUsDashboard from "../../userDashbord/aboutUs/aboutUs";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import TasteReturnFab from "../../Components/TasteReturnFab/TasteReturnFab";

const AboutUsForm = () => {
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
              About Us<span>.</span>
            </p>
          </div>
        </div>
        <div className="ContactUsMain">
          <div className="contactusForm">
            <AboutUsDashboard />
          </div>
        </div>
        <NewHomeFooter />
        <TasteReturnFab />
      </>
    </>
  );
};

export default AboutUsForm;
