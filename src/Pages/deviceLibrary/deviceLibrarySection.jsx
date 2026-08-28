import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import DeviceLibraryCards from "../../Components/deviceLibrarySection/deviceLibrarySectionCards/deviceLibraryCards";
import DeviceLibrarySectionHead from "../../Components/deviceLibrarySection/deviceLibrarySectionHead/deviceLibrarySectionHead";
import DeviceLibraryTabs from "../../Components/deviceLibrarySection/deviceLibraryTabs/deviceLibraryTabs";
import Footer from "../../Components/footer/footer";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import DontCareSection from "../../Components/NewHome/DontCareSection/DontCareSection";
import { doc, onSnapshot } from "firebase/firestore";
import { firestore, auth } from "../../firebase";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";
import BrandLoader from "../../Components/BrandLoader/BrandLoader";

export default function DeviceLibrarySectionMain() {
  const [searchParams] = useSearchParams();
  const fromStackChoose = searchParams.get("from") === "stack-choose";
  const stackId = searchParams.get("stackId");
  const [isScrolled, setIsScrolled] = useState(false);
  const [isFreeTrial, setIsFreeTrial] = useState(false);
  const [loading, setLoading] = useState(true);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, []);

  // Handle scroll for navbar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Listen for real-time changes to user subscription plan
  useEffect(() => {
    let unsubscribe = () => {}; // Initialize unsubscribe function

    const setupSubscriptionListener = async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          console.log("No user is signed in.");
          setIsFreeTrial(false);
          setLoading(false);
          return;
        }

        const userDocRef = doc(firestore, "users", user.uid);

        // Set up real-time listener with onSnapshot
        unsubscribe = onSnapshot(
          userDocRef,
          (doc) => {
            if (doc.exists()) {
              const userData = doc.data();
              const subscriptionPlan = userData.subscriptionPlan;
              // Check if subscriptionPlan exists and plan is "free_trial"
              setIsFreeTrial(
                subscriptionPlan && subscriptionPlan.plan === "free_trial"
              );
            } else {
              console.log("User document does not exist.");
              setIsFreeTrial(false);
            }
            setLoading(false);
          },
          (error) => {
            console.error("Error listening to subscription plan:", error);
            setIsFreeTrial(false);
            setLoading(false);
          }
        );
      } catch (error) {
        console.error("Error setting up subscription listener:", error);
        setIsFreeTrial(false);
        setLoading(false);
      }
    };

    setupSubscriptionListener();

    // Cleanup listener on unmount
    return () => unsubscribe();
  }, []);

  if (loading) {
    return <BrandLoader label="Loading device library" />;
  }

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
      <DeviceLibrarySectionHead />
      <DeviceLibraryCards fromStackChoose={fromStackChoose} stackId={stackId} />
      {isFreeTrial && <DontCareSection enableSlider />}
      <NewHomeFooter />
    </>
  );
}
