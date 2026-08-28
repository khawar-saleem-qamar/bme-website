import React, { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./placesRight.css";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, doc, getDoc, query, where } from "firebase/firestore";
import { firestore } from "../../../firebase";

gsap.registerPlugin(ScrollTrigger);

export default function PlacesRight() {
  const cardsRef = useRef([]);
  const linesRef = useRef([]);
  const scrollTriggers = useRef([]);
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
  const [showDialog, setShowDialog] = useState(false);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        let subscription = null;
        let freeTrialExpired = false;

        const userId = localStorage.getItem("uid");
        if (userId) {
          const userDocRef = doc(firestore, "users", userId);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            subscription = userData.subscriptionPlan;
            freeTrialExpired = userData.freeTrialExpired || false;
          }
        }

        // Determine subscription status
        let isActiveSubscription = false;
        let isFreeTrial = false;

        if (subscription && subscription.status === "active" && subscription.expiryDate) {
          const expiryDate = subscription.expiryDate.toDate();
          const currentDate = new Date();
          if (expiryDate > currentDate) {
            isActiveSubscription = subscription.plan !== "free_trial";
            isFreeTrial = subscription.plan === "free_trial" && !freeTrialExpired;
          }
        }

        setSubscriptionStatus(isActiveSubscription ? "active" : isFreeTrial ? "free_trial" : "none");
        setIsFreeTrialActive(isFreeTrial);

        // Define the specific device titles to fetch
        const deviceTitles = [
          "COMPUTED TOMOGRAPHY",
          "Extracorporeal Shock Wave Lithotripter ",
          "INFANT INCUBATOR",
          "THE ANESTHESIA MACHINE ",
          "Dual Energy X-ray Absorptiometry (DEXA) Scanner",
        ];

        // Query Firestore for products with specific titles
        const productsQuery = query(
          collection(firestore, "products"),
          where("productName", "in", deviceTitles)
        );
        const querySnapshot = await getDocs(productsQuery);
        let fetchedProducts = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        // Sort products to match the order of deviceTitles
        fetchedProducts = deviceTitles
          .map((title) => fetchedProducts.find((product) => product.productName === title))
          .filter((product) => product !== undefined);

        // Ensure exactly 5 products (should match since we queried exactly 5 titles)
        if (fetchedProducts.length !== 5) {
          console.warn("Not all specified devices were found in Firestore.");
        }

        setProducts(fetchedProducts.slice(0, 5)); // Set the products (should be exactly 5)
      } catch (error) {
        console.error("Error fetching products:", error);
      }
    };

    fetchProducts();
  }, []);

  useEffect(() => {
    scrollTriggers.current.forEach((trigger) => trigger.kill());
    scrollTriggers.current = [];

    cardsRef.current.forEach((card, index) => {
      if (card) {
        const trigger = gsap.fromTo(
          card,
          { opacity: 0, y: 50 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            delay: index * 0.2,
            ease: "power3.out",
            scrollTrigger: {
              trigger: card,
              start: "top 70%",
              toggleActions: "play none none reset",
            },
          }
        );
        scrollTriggers.current.push(trigger.scrollTrigger);
      }
    });

    linesRef.current.forEach((line, index) => {
      if (line) {
        const trigger = gsap.fromTo(
          line,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 1,
            delay: index * 0.3,
            transformOrigin: "left",
            ease: "power3.out",
            scrollTrigger: {
              trigger: line,
              start: "top 70%",
              toggleActions: "play none none reset",
            },
          }
        );
        scrollTriggers.current.push(trigger.scrollTrigger);
      }
    });

    return () => {
      scrollTriggers.current.forEach((trigger) => trigger.kill());
    };
  }, [products]);

  const handleMouseEnter = (index) => {
    const animations = [
      { scale: 1.1, rotate: 0 },
      { scale: 1.1, rotate: 0 },
      { scale: 1.1, rotate: 0 },
      { scale: 1.1, rotate: 0 },
      { scale: 1.1, rotate: 0 },
    ];

    gsap.to(cardsRef.current[index], {
      ...animations[index],
      duration: 0.5,
      ease: "power3.out",
    });
  };

  const handleMouseLeave = (index) => {
    gsap.to(cardsRef.current[index], {
      scale: 1,
      rotate: 0,
      boxShadow: "none",
      duration: 0.5,
      ease: "power3.inOut",
    });
  };

  const isProductAccessible = () => {
    return subscriptionStatus === "active";
  };

  const handleDeviceNavigate = (deviceId) => {
    const userId = localStorage.getItem("uid");
    if (!userId) {
      // User not logged in - show signup/login popup
      setShowDialog(true);
      return;
    }
    
    // Check if user has active subscription or free trial
    if (subscriptionStatus === "none") {
      // User logged in but no subscription - show signup/login popup
      setShowDialog(true);
      return;
    }
    
    navigate(`/device-introduction/${deviceId}`);
  };

  function truncateText(text) {
    const maxLength = 40;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
  function truncateName(text) {
    const maxLength = 15;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }

  return (
    <>
      <div className="placesRightMain">
        <div className="placesRight">
          <div className="placesRightTopCards">
            {products.length > 0 ? (
              <>
                <div
                  className="placesTopCards"
                  ref={(el) => (cardsRef.current[0] = el)}
                  onMouseEnter={() => handleMouseEnter(0)}
                  onMouseLeave={() => handleMouseLeave(0)}
                  onClick={() => handleDeviceNavigate(products[0].id)}
                >
                  <div className="placesCardsTopCont">
                    <div className="placesTopCardsImg">
                      <img
                        className="skipopen"
                        src={products[0].thumbnail}
                        // alt={products[0].productName}
                      />
                    </div>
                    <div className="placesTopCardsheading">
                      <p>{truncateName(products[0].productName)}</p>
                    </div>
                    <div className="placesTopCardsDesc">
                      <p>{truncateText(products[0].description)}</p>
                    </div>
                  </div>
                  <div className="PlcesTopCardsButton">
                    <button>Explore Device</button>
                  </div>
                </div>
                <div
                  className="placesCardsSLinesMain"
                  ref={(el) => (linesRef.current[0] = el)}
                >
                  <div className="placesCardsSLines"></div>
                </div>
                <div
                  className="placesTopCards"
                  ref={(el) => (cardsRef.current[1] = el)}
                  onMouseEnter={() => handleMouseEnter(1)}
                  onMouseLeave={() => handleMouseLeave(1)}
                  onClick={() => handleDeviceNavigate(products[1].id)}
                >
                  <div className="placesCardsTopCont">
                    <div className="placesTopCardsImg">
                      <img
                        className="skipopen"
                        src={products[1].thumbnail}
                        // alt={products[1].productName}
                      />
                    </div>
                    <div className="placesTopCardsheading">
                      <p>{truncateName(products[1].productName)}</p>
                    </div>
                    <div className="placesTopCardsDesc">
                      <p>{truncateText(products[1].description)}</p>
                    </div>
                  </div>
                  <div className="PlcesTopCardsButton">
                    <button>Explore Device</button>
                  </div>
                </div>
              </>
            ) : (
              <div></div>
            )}
          </div>
          <div className="placesRightcenterLines">
            <div className="placeCardsCenterlines">
              <div className="centerLine"></div>
              <div className="centerLine1"></div>
            </div>
            <div className="emptyLineSepration"></div>
            <div className="placeCardsCenterlines">
              <div className="centerLine"></div>
              <div className="centerLine1"></div>
            </div>
          </div>
          <div className="placesRightTopCards">
            {products.length > 0 ? (
              <>
                <div
                  className="placesTopCards"
                  ref={(el) => (cardsRef.current[2] = el)}
                  onMouseEnter={() => handleMouseEnter(2)}
                  onMouseLeave={() => handleMouseLeave(2)}
                  onClick={() => handleDeviceNavigate(products[2].id)}
                >
                  <div className="placesCardsTopCont">
                    <div className="placesTopCardsImg">
                      <img
                        className="skipopen"
                        src={products[2].thumbnail}
                        // alt={products[2].productName}
                      />
                    </div>
                    <div className="placesTopCardsheading">
                      <p>{truncateName(products[2].productName)}</p>
                    </div>
                    <div className="placesTopCardsDesc">
                      <p>{truncateText(products[2].description)}</p>
                    </div>
                  </div>
                  <div className="PlcesTopCardsButton">
                    <button>Explore Device</button>
                  </div>
                </div>
                <div
                  className="placesCardsSLinesMain"
                  ref={(el) => (linesRef.current[1] = el)}
                >
                  <div className="placesCardsSLines"></div>
                </div>
                <div
                  className="placesTopCards"
                  ref={(el) => (cardsRef.current[3] = el)}
                  onMouseEnter={() => handleMouseEnter(3)}
                  onMouseLeave={() => handleMouseLeave(3)}
                  onClick={() => handleDeviceNavigate(products[3].id)}
                >
                  <div className="placesCardsTopCont">
                    <div className="placesTopCardsImg">
                      <img
                        className="skipopen"
                        src={products[3].thumbnail}
                        // alt={products[3].productName}
                      />
                    </div>
                    <div className="placesTopCardsheading">
                      <p>{truncateName(products[3].productName)}</p>
                    </div>
                    <div className="placesTopCardsDesc">
                      <p>{truncateText(products[3].description)}</p>
                    </div>
                  </div>
                  <div className="PlcesTopCardsButton">
                    <button>Explore Device</button>
                  </div>
                </div>
                <div
                  className="placesCardsSLinesMain"
                  ref={(el) => (linesRef.current[2] = el)}
                >
                  <div className="placesCardsSLines"></div>
                </div>
                <div
                  className="placesTopCards"
                  ref={(el) => (cardsRef.current[4] = el)}
                  onMouseEnter={() => handleMouseEnter(4)}
                  onMouseLeave={() => handleMouseLeave(4)}
                  onClick={() => handleDeviceNavigate(products[4].id)}
                >
                  <div className="placesCardsTopCont">
                    <div className="placesTopCardsImg">
                      <img
                        className="skipopen"
                        src={products[4].thumbnail}
                        // alt={products[4].productName}
                      />
                    </div>
                    <div className="placesTopCardsheading">
                      <p>{truncateName(products[4].productName)}</p>
                    </div>
                    <div className="placesTopCardsDesc">
                      <p>{truncateText(products[4].description)}</p>
                    </div>
                  </div>
                  <div className="PlcesTopCardsButton">
                    <button>Explore Device</button>
                  </div>
                </div>
              </>
            ) : (
              <div></div>
            )}
          </div>
        </div>
      </div>
      {showDialog && (
        <div className="places-customDialogOverlay">
          <div className="places-customDialog">
            <button
              className="places-congratsCrossIcon"
              onClick={() => setShowDialog(false)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
              </svg>
            </button>
            <div className="places-congratsDilogHeading">
              <h2>Create an Account to Access</h2>
            </div>
            <div className="places-congratsDilogText">
              <p>Join us to access all devices and unlock your 7-day free trial!</p>
              <p>Create your account now and start learning with full access to our comprehensive device library.</p>
            </div>
            <div className="places-dilogBoxCongratsButtons">
              <button
                onClick={() => {
                  setShowDialog(false);
                  navigate("/signup");
                }}
                className="places-quizGalleryMcqsNextButton"
              >
                Sign Up for Free Trial
              </button>
              <button
                onClick={() => {
                  setShowDialog(false);
                  navigate("/login");
                }}
                className="places-quizGalleryMcqsQuitButton"
              >
                Login
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}