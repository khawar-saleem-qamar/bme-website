import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../firebase";
import Footer from "../../Components/footer/footer";
import ConnectHome from "../../Components/home/connect/connect";
import ConnectPoints from "../../Components/home/connectPoints/connectpoints";
import CourseHome from "../../Components/home/coursesHome/coursesHomeMain";
import DeviceLibraryMain from "../../Components/home/deviceLibrary/deviceLibraryMain";
import HomeHead from "../../Components/home/HeadCompHome/homeHead";
import HomeHeaderAnimation from "../../Components/home/HeadCompHome/homeHeaderAnimation";
import ShippingTomorrow from "../../Components/home/homeSecondComponent/homeSecond";
import LearningParnter from "../../Components/home/learningPartner/learningPartner";
import LearningPartnerPoints from "../../Components/home/learningPartnerPoints/learningPartnerPoints";
import PhoneApp from "../../Components/home/Phone/phone";
import PlaceDeviceLibrary from "../../Components/home/place/place";
import PlaceCourses from "../../Components/home/placeCourses/placeCourse";
import StandOutCourses from "../../Components/home/StandOutCourses/standOutCourses";
import StandOutCoursesHead from "../../Components/home/StandOutCourses/standOutCoursesHead";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import Testimonial from "../../Components/Testimonial/testimonial";
import "./home.css";

// ... (all your existing imports remain the same)

export default function Home() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // Check subscription status and redirect if user has subscription (once on mount + on storage; no interval to avoid blinking)
  useEffect(() => {
    let isInitialRun = true;

    const checkSubscriptionAndRedirect = async () => {
      if (isInitialRun) {
        setIsChecking(true);
        isInitialRun = false;
      }

      const userId = localStorage.getItem("uid");
      setIsLoggedIn(!!userId);

      if (!userId) {
        setIsChecking(false);
        return;
      }

      const isInstitute =
        localStorage.getItem("institute") === "true" ||
        localStorage.getItem("isInstitute") === "true";
      const instituteLicenseType = localStorage.getItem("instituteLicenseType") || "";
      if (isInstitute && instituteLicenseType) {
        try {
          const probe = await getDoc(doc(firestore, "users", userId));
          if (probe.exists() && probe.data()?.subscriptionPlan?.plan === "free_trial") {
            setHasSubscription(true);
            navigate("/userDashboard");
            setIsChecking(false);
            return;
          }
        } catch {
          /* fall through to institute dashboard */
        }
        const isEnterprise = instituteLicenseType.toLowerCase().includes("enterprise");
        setHasSubscription(true);
        navigate(isEnterprise ? "/dashboard/enterprise" : "/dashboard/advanced");
        setIsChecking(false);
        return;
      }

      try {
        const userDocRef = doc(firestore, "users", userId);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
          const userData = userDoc.data();
          const subscription = userData.subscriptionPlan;
          const freeTrialExpired = userData.freeTrialExpired || false;

          let isActiveSubscription = false;
          let isFreeTrial = false;

          if (subscription?.expiryDate) {
            const expiryDate = subscription.expiryDate.toDate();
            const currentDate = new Date();
            if (expiryDate > currentDate) {
              isActiveSubscription = subscription.plan !== "free_trial";
              isFreeTrial = subscription.plan === "free_trial" && !freeTrialExpired;
            }
          }

          // If user has active subscription OR free trial, redirect to dashboard
          if (isActiveSubscription || isFreeTrial) {
            setHasSubscription(true);
            navigate("/userDashboard");
            return;
          }
        }
      } catch (error) {
        console.error("Error checking subscription:", error);
      } finally {
        setIsChecking(false);
      }
    };

    checkSubscriptionAndRedirect();

    const handleStorageChange = () => {
      checkSubscriptionAndRedirect();
    };
    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [navigate]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // ──────────────────────────────────────────────
  //  Different button variants
  // ──────────────────────────────────────────────
  const FreeTrialButton = ({ variant = "primary" }) => {
    if (isLoggedIn) return null;

    let text = "Access 7-Day Free Trial";
    let className = "freeTrialButton";

    if (variant === "hero") {
      text = "Access 7-Day Free Trial";
      className = "freeTrialButton freeTrial-hero";     // strongest
    } else if (variant === "courses") {
      text = "Start Your 7-Day Free Trial";
      className = "freeTrialButton freeTrial-courses";  // slightly softer
    } else if (variant === "device") {
      text = "Explore with a 7-Day Free Trial";
      className = "freeTrialButton freeTrial-device";   // secondary style
    } else if (variant === "final") {
      text = "Unlock Full Access – 7 Days Free";
      className = "freeTrialButton freeTrial-final";    // strong closing
    }

    return (
      <div className="freeTrialButtonContainer">
        <button
          className={className}
          onClick={() => navigate("/signup")}
        >
          {text}
        </button>
      </div>
    );
  };

  // Don't render home page if user has subscription (will redirect)
  if (isChecking || hasSubscription) {
    return null; // or a loading spinner
  }

  return (
    <div className="homePageMainImportant">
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

      <HomeHead />
      <HomeHeaderAnimation />

      {/* Hero / first strong CTA */}
      <FreeTrialButton variant="hero" />

      <ShippingTomorrow />
      <StandOutCoursesHead />
      <StandOutCourses />

      {/* After courses section */}
      <FreeTrialButton variant="courses" />

      <PlaceDeviceLibrary />

      {/* After device library */}
      <FreeTrialButton variant="device" />

      <PlaceCourses />

      {/* Final strong CTA after the fourth requested section */}
      <FreeTrialButton variant="final" />

      {/* Everything below stays without extra trial buttons */}
      <LearningParnter />
      <LearningPartnerPoints />
      <PhoneApp />
      <ConnectHome />
      <ConnectPoints />
      <Testimonial />
      <Footer />
    </div>
  );
}