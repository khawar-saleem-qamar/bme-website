import React, { useEffect, useState } from "react";
import NewFaqs from "../../Components/NewHome/NewFaqs/NewFaqs";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import "../Home/home.css";

const NewFaqsPage = () => {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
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
      <NewFaqs />
      <NewHomeFooter />
    </>
  );
};

export default NewFaqsPage;
