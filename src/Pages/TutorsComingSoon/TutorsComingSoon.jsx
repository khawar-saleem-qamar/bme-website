import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import logo from "../../assets/MainLogo.png";
import "./tutorsComingSoon.css";

export default function TutorsComingSoon() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);

  const isHub = location.pathname.includes("my-tutoring-hub");
  const heading = isHub ? "Coming Soon" : "Coming Soon";
  const subtitle = isHub
    ? "Your cohorts, live lectures, and tutoring sessions will live here soon."
    : "BME specialists, live tutoring, and expert sessions are on the way.";

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      <div className="navbarMain new_home_navbar_spacer">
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

      <main className="tutors-coming-soon">
        <div className="tutors-coming-soon__card">
          <img
            src={logo}
            alt="BMEssentia"
            className="tutors-coming-soon__logo"
          />
          <h1 className="tutors-coming-soon__title">
            {heading}
            <span>.</span>
          </h1>
          <p className="tutors-coming-soon__text">{subtitle}</p>
          <p className="tutors-coming-soon__text tutors-coming-soon__text--muted">
            We&apos;re building a dedicated tutoring experience inside BMEssentia.
            Check back soon for live lectures, specialist sessions, and your personal
            tutoring hub.
          </p>
          <div className="tutors-coming-soon__actions">
            <button
              type="button"
              className="tutors-coming-soon__btn tutors-coming-soon__btn--primary"
              onClick={() => navigate("/courses")}
            >
              Explore courses
            </button>
            <button
              type="button"
              className="tutors-coming-soon__btn tutors-coming-soon__btn--ghost"
              onClick={() => navigate("/userDashboard")}
            >
              Back to dashboard
            </button>
          </div>
        </div>
      </main>
      <NewHomeFooter />
    </>
  );
}
