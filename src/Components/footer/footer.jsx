import "./footer.css";
import insta from "../../assets/instagram.svg";
import playStore from "../../assets/playstore.svg";
import appleStore from "../../assets/appleStore.svg";
import { useNavigate } from "react-router-dom";
import { getPrivacyPolicyPath } from "../../utils/privacyPolicyPath";

export default function Footer() {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();

  const handleFaqs = () => {
    navigate("/faq");
  };
  const handleCourseNavigate = () => {
    navigate("/courses");
  };
  const handleInstNavigate = () => {
    navigate("/learn-institutional-license");
  };
  const handlePrivacyNavigate = () => {
    navigate(getPrivacyPolicyPath());
  };
    const handleLearnNavigate = () => {
      navigate("/learn-stack-system");
    };

  return (
    <>
      <div className="footerMain">
        <div className="footer">
          <div className="footerEmail">
            <div className="footerEmailLeft">
              <div className="footerEmailHeading">
                <p>Don't Miss an Update</p>
              </div>
              <div className="footerEmailDesc">
                <p>
                  Stay connected with us to keep yourself updated. Subscribe to
                  our newsletter to get great offers and updates!
                </p>
              </div>
            </div>
            <div className="footerEmailRight">
              <div className="footerEmailInput">
                <input type="email" placeholder="Enter your Email" />
                <button>Subscribe</button>
              </div>
            </div>
          </div>

          <div className="FooterLinks">
            <div className="footerLink1">
              <div className="footerLinkHeading">
                <p>Follow Us On</p>
              </div>
              <div className="instagramButton">
                <img className="skipopen" src={insta} alt="" />
                <p>Instagram</p>
              </div>
            </div>
            <div className="footerLink2">
              <div className="footerLinkHeading">
                <p>Useful Links</p>
              </div>
              <div className="footerLinksP">
                <p onClick={handleInstNavigate}>Explore Institutional Access</p>
                <p onClick={handleCourseNavigate}>All Courses</p>
                <p>About Us</p>
                <p onClick={handleFaqs}>FAQ</p>
              </div>
            </div>
            <div className="footerLink2">
              <div className="footerLinkHeading">
                <p>Help & Support</p>
              </div>
              <div className="footerLinksP">
                <p>Contact Us</p>
                <p>Terms & Conditions</p>
                <p onClick={handlePrivacyNavigate}>Privacy Policy</p>
              </div>
            </div>
            <div className="footerLink1">
              <div className="footerLinkHeading">
                <p>Follow Us On</p>
              </div>
              <div className="FollowButton">
                <div className="playbuttonsContainer">
                  <div className="googlePlayButton">
                    <div className="googlePlayImg">
                      <img
                        className="skipopen"
                        src={playStore}
                        alt="Google Play"
                      />
                    </div>
                    <div className="googlePlayText">
                      <p>GET IT ON</p>
                      <p>Google Play</p>
                    </div>
                  </div>
                  <div className="appStoreButton">
                    <div className="appStoreImg">
                      <img
                        className="skipopen"
                        src={appleStore}
                        alt="App Store"
                      />
                    </div>
                    <div className="appStoreText">
                      <p>GET IT ON</p>
                      <p>App Store</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="copyRight">
            <span
            onClick={handleLearnNavigate}
            >
              Learn How the BMEssentia Stack System Works
            </span>
            <p>Copyright © {currentYear} BMEssentia L.L.C, All rights reserved.</p>
          </div>
        </div>
      </div>
    </>
  );
}
