import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import "./NewHomeFooter.css";
import logo from "../../../assets/MainLogo.png";
import playstore from "../../../assets/playstore.svg";
import apple from "../../../assets/appleIcon.svg";
import { firestore } from "../../../firebase";
import {
  goAboutUs,
  goContactUs,
  goPrivacyPolicy,
} from "../../../utils/marketingNavRoutes";
import { getTasteEntryPath } from "../../../utils/tasteSystem";

export default function NewHomeFooter() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sessionUid, setSessionUid] = useState(() =>
    localStorage.getItem("uid"),
  );
  const [isInstituteUser, setIsInstituteUser] = useState(false);
  const [licenseType, setLicenseType] = useState("");

  useEffect(() => {
    const sync = () => setSessionUid(localStorage.getItem("uid"));
    window.addEventListener("authChange", sync);
    return () => window.removeEventListener("authChange", sync);
  }, []);

  useEffect(() => {
    if (!sessionUid) {
      setIsInstituteUser(false);
      setLicenseType("");
      return;
    }
    const userDocRef = doc(firestore, "users", sessionUid);
    const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const userData = docSnap.data();
        setIsInstituteUser(userData.isInstitute === true);
        setLicenseType(userData.licenseType || userData.LicenseType || "");
      }
    });
    return () => unsubscribe();
  }, [sessionUid]);

  const navOpts = { isInstituteUser, licenseType };
  const isLoggedIn = Boolean(sessionUid);

  const scrollToHomeSection = (sectionId) => {
    const target = `/#${sectionId}`;
    if (location.pathname !== "/") {
      navigate(target);
      return;
    }

    navigate(target, { replace: false });
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 110;
      window.scrollTo({ top, left: 0, behavior: "smooth" });
    }, 0);
  };

  /** Gated CTAs → taste once, then /auth. Catalogs stay free to open. */
  const handleGatedClick = (e) => {
    if (isLoggedIn) return;
    e.preventDefault();
    navigate(getTasteEntryPath() || "/taste");
  };

  const handleAbout = () => {
    goAboutUs(navigate, navOpts);
  };

  const handleContact = () => {
    goContactUs(navigate, navOpts);
  };

  const handlePrivacy = () => {
    goPrivacyPolicy(navigate);
  };

  const handleTerms = () => {
    if (isLoggedIn) {
      navigate(
        isInstituteUser
          ? `${(licenseType || "").toLowerCase().includes("enterprise") ? "/dashboard/enterprise" : "/dashboard/advanced"}/terms-&-conditions`
          : "/userDashboard/terms-&-conditions",
      );
      return;
    }
    // Logged-out: public legal page (same standalone shell as privacy)
    navigate("/userDashboard/privacy-policy/user");
  };

  return (
    <footer className="newhome-footer">
      <div className="newhome-footer__inner">
        <div className="newhome-footer__columns" style={{ paddingRight: "20px"}}>
          <div className="newhome-footer__col">
            <div className="newhome-footer__pill">Platform</div>
            <ul>
              <li>
                <Link className="newhome-footer__link" to="/device-library">
                  Device Library
                </Link>
              </li>
              <li>
                <Link className="newhome-footer__link" to="/courses">
                  Master BME Courses
                </Link>
              </li>
              <li>
                <Link className="newhome-footer__link" to="/bmessentials-series">
                  BMEssentials Series
                </Link>
              </li>
              <li>
                <Link className="newhome-footer__link" to="/bmessence-series">
                  Business Mastery Series
                </Link>
              </li>

              <li>
                <Link
                  className="newhome-footer__link"
                  to="/edit-profile"
                  onClick={handleGatedClick}
                >
                  Portfolio Builder
                </Link>
              </li>
              <li>
                <Link className="newhome-footer__link" to="/quiz-gallery">
                  Quiz Gallery
                </Link>
              </li>
              <li>
                <Link className="newhome-footer__link" to="/bmessence-series">
                  BMEssence Vault
                </Link>
              </li>
            </ul>
          </div>

          <div className="newhome-footer__col">
            <div className="newhome-footer__pill">Learning</div>
            <ul>
              <li>
                <button
                  type="button"
                  className="newhome-footer__link"
                  onClick={() => scrollToHomeSection("what-you-get")}
                >
                  What You Get
                </button>
              </li>
              <li>
                <Link
                  className="newhome-footer__link"
                  to="/learn-stack-system"
                  onClick={handleGatedClick}
                >
                  Learning Stacks
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  className="newhome-footer__link"
                  onClick={() => scrollToHomeSection("pricing-plans")}
                >
                  Pricing Plans
                </button>
              </li>
              <li>
                <Link
                  className="newhome-footer__link"
                  to="/signup"
                  onClick={handleGatedClick}
                >
                  Free Trial
                </Link>
              </li>
              <li>
                <Link
                  className="newhome-footer__link"
                  to="/payment/yearly"
                  onClick={handleGatedClick}
                >
                  Become Architect
                </Link>
              </li>
            </ul>
          </div>

          <div className="newhome-footer__col">
            <div className="newhome-footer__pill">Company</div>
            <ul>
              <li>
                <button
                  type="button"
                  className="newhome-footer__link"
                  onClick={handleAbout}
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="newhome-footer__link"
                  onClick={handleContact}
                >
                  Contact Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="newhome-footer__link"
                  onClick={handleTerms}
                >
                  Terms &amp; Conditions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="newhome-footer__link"
                  onClick={handlePrivacy}
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <Link className="newhome-footer__link" to="/faqs-page">
                  FAQs
                </Link>
              </li>
            </ul>
          </div>
          <div className="newhome-footer__col">
            <div className="newhome-footer__pill">Tutoring</div>
            <ul>
              <li>
                <Link
                  className="newhome-footer__link"
                  to="/specialists"
                  onClick={handleGatedClick}
                >
                  Tutoring
                </Link>
              </li>
            </ul>
          </div>

          <div className="newhome-footer__col">
            <div className="newhome-footer__pill">Institutional</div>
            <ul>
              <li>
                <Link
                  className="newhome-footer__link"
                  to="/learn-institutional-license"
                >
                  Institutional Licensing
                </Link>
              </li>
            </ul>
          </div>

          <div className="newhome-footer__col newhome-footer__col--enquiries">
            <div className="newhome-footer__pill">For Enquiries</div>
            <ul className="FooterFlex">
              <li>
                <a
                  className="newhome-footer__link"
                  style={{ whiteSpace: "nowrap" }}
                  href="mailto:institutionalsupport@bmessentia.com"
                >
                  institutionalsupport@bmessentia.com
                </a>
                <a
                  className="newhome-footer__link"
                  style={{ whiteSpace: "nowrap" }}
                  href="mailto:specialistnetworksupport@bmessentia.com"
                >
                  specialistnetworksupport@bmessentia.com
                </a>
                <a
                  className="newhome-footer__link"
                  style={{ whiteSpace: "nowrap" }}
                  href="mailto:team@bmessentia.net"
                >
                  team@bmessentia.net
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="newhome-footer__meta">
          <div className="newHomeFooterParent">
            <div className="newhome-footer__bottom">
              <div>© 2026 BMEssentia LLC. All Rights Reserved.</div>
              <div>
                <button
                  type="button"
                  className="newhome-footer__bottom-link"
                  onClick={handlePrivacy}
                >
                  Privacy Policy
                </button>{" "}
                <span>.</span>{" "}
                <button
                  type="button"
                  className="newhome-footer__bottom-link"
                  onClick={handleTerms}
                >
                  Terms of Service
                </button>{" "}
                <span>.</span>{" "}
                <button
                  type="button"
                  className="newhome-footer__bottom-link"
                  onClick={handleContact}
                >
                  Contact Us
                </button>
              </div>
            </div>
          </div>
          <div className="newhome-footer__image">
            <img
              src={logo}
              alt="BMEssentia brain"
              width={801}
              height={876}
              decoding="async"
            />
            <div className="newhome-footer__stores">
              <img src={playstore} alt="Google Play" />
              <img src={apple} alt="Apple" />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
