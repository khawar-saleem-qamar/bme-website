import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./deviceRight.css";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import { firestore } from "../../../firebase";
import { useBulkUserAccess } from "../../../hooks/useBulkUserAccess";
import {
  FREE_TRIAL_ACCESSIBLE_DEVICES,
  isTitleInFreeTrialList,
} from "../../../utils/freeTrialContent";
import { openLockedItemUpsellIfNeeded } from "../../../utils/lockedItemUpsell";

// Devices accessible during free trial
const freeTrialAccessibleDevices = FREE_TRIAL_ACCESSIBLE_DEVICES;

// List of devices to display
const allowedDevices = [
  "MAGNETIC RESONANCE IMAGING",
  "Magnet Controlled Capsule Endoscopy (MCCE)",
  "Mechanical Ventilators",
  "ECMO machine ",
  "Transcranial Doppler Ultrasound (TCD)",
  "Vagus Nerve Stimulator (VNS)",
  "Hyperthermia Treatment System",
  "SURGICAL ROBOTS",
  "Cardiac Pacemaker ",
  "Hemodialysis Machine and Peritoneal Dialysis Machine"
];

export default function DeviceRight() {
  const [devices, setDevices] = useState([]);
  const [rows, setRows] = useState([]);
  const [itemsPerRow, setItemsPerRow] = useState(4);
  const [nextRowIndex, setNextRowIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [isAnimationPaused, setIsAnimationPaused] = useState(false);
  const cardRefs = useRef([]);
  const containerRef = useRef(null);
  const navigate = useNavigate();
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
  const [subscriptionPlan, setSubscriptionPlan] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const { checkDeviceAccess } = useBulkUserAccess();

  // Fetch devices from Firestore
  useEffect(() => {
    const fetchDevices = async () => {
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
        setSubscriptionPlan(subscription);

        const querySnapshot = await getDocs(collection(firestore, "products"));
        let fetchedDevices = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        // Filter out devices where isDeleted is true and not in allowedDevices
        fetchedDevices = fetchedDevices.filter(
          (device) => !device.isDeleted && allowedDevices.includes(device.productName)
        );

        // Duplicate devices if less than 22
        if (fetchedDevices.length < 22) {
          const additionalDevices = [];
          let index = 0;
          while (fetchedDevices.length + additionalDevices.length < 22) {
            additionalDevices.push({
              ...fetchedDevices[index % fetchedDevices.length],
              id: `${fetchedDevices[index % fetchedDevices.length].id}-${additionalDevices.length}`,
            });
            index++;
          }
          fetchedDevices = [...fetchedDevices, ...additionalDevices];
        }

        setDevices(fetchedDevices);
      } catch (error) {
        console.error("Error fetching devices:", error);
      }
    };

    fetchDevices();
  }, []);

  // Update rows based on itemsPerRow and screen width
  useEffect(() => {
    const updateRows = () => {
      const width = window.innerWidth;
      let totalRows = width > 900 ? 2 : width <= 900 ? 2 : 3;

      const newRows = [];
      for (let i = 0; i < totalRows; i++) {
        let row = devices.slice(i * itemsPerRow, (i + 1) * itemsPerRow);
        if (row.length < itemsPerRow) {
          row = [...row, ...devices.slice(0, itemsPerRow - row.length)];
        }
        newRows.push(row);
      }
      setRows(newRows);
      setNextRowIndex(totalRows * itemsPerRow);
    };

    if (devices.length > 0) {
      updateRows();
    }
  }, [itemsPerRow, devices]);

  // Handle window resize for responsive items per row
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width <= 430) setItemsPerRow(2);
      else if (width <= 580) setItemsPerRow(2);
      else if (width <= 720) setItemsPerRow(3);
      else if (width <= 900) setItemsPerRow(4);
      else if (width <= 1150) setItemsPerRow(3);
      else if (width <= 1300) setItemsPerRow(4);
      else setItemsPerRow(4);
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Intersection Observer for visibility
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { root: null, threshold: 0.5 }
    );

    if (containerRef.current) observer.observe(containerRef.current);
    return () => {
      if (containerRef.current) observer.unobserve(containerRef.current);
    };
  }, []);

  // Auto-scroll rows
  useEffect(() => {
    if (!isVisible || isAnimationPaused || devices.length === 0) return;

    const interval = setInterval(() => {
      setRows((prevRows) => {
        if (!Array.isArray(prevRows) || prevRows.length === 0) {
          console.error("prevRows is invalid:", prevRows);
          return [devices.slice(0, itemsPerRow)];
        }

        let newRow = devices.slice(nextRowIndex, nextRowIndex + itemsPerRow);
        if (newRow.length < itemsPerRow) {
          newRow = [
            ...newRow,
            ...devices.slice(0, itemsPerRow - newRow.length),
          ];
        }

        setNextRowIndex(
          (prevIndex) => (prevIndex + itemsPerRow) % devices.length
        );

        const width = window.innerWidth;
        let totalRows = width > 900 ? 2 : width <= 900 ? 2 : 3;
        return [...prevRows.slice(1, totalRows), newRow].slice(-totalRows);
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [isVisible, isAnimationPaused, itemsPerRow, nextRowIndex, devices]);

  const rowVariants = {
    initial: { opacity: 0, y: 100 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -100 },
  };

  const isDeviceAccessible = (deviceName, deviceId) => {
    let accessible = false;
    if (subscriptionStatus === "active") {
      accessible = true;
    } else if (isFreeTrialActive) {
      accessible = isTitleInFreeTrialList(
        deviceName,
        freeTrialAccessibleDevices,
      );
    }
    return checkDeviceAccess(accessible, { id: deviceId, name: deviceName });
  };

  const handleMouseEnter = (rowIndex, index) => {
    setIsAnimationPaused(true);
    const globalIndex = rowIndex * itemsPerRow + index;
    if (cardRefs.current[globalIndex]) {
      gsap.to(cardRefs.current[globalIndex], {
        scale: 1.1,
        duration: 0.5,
        ease: "power3.out",
        zIndex: 10,
      });
    }
  };

  const handleMouseLeave = (rowIndex, index) => {
    setIsAnimationPaused(false);
    const globalIndex = rowIndex * itemsPerRow + index;
    if (cardRefs.current[globalIndex]) {
      gsap.to(cardRefs.current[globalIndex], {
        scale: 1,
        duration: 0.5,
        ease: "power3.inOut",
        zIndex: 0,
      });
    }
  };

  const handleDeviceNavigate = (deviceId, deviceName) => {
    const userId = localStorage.getItem("uid");
    // If user is not logged in, show dialog
    if (!userId) {
      setShowDialog(true);
      return;
    }
    
    if (subscriptionStatus === "none") {
      setShowDialog(true);
      return;
    }

    if (!isDeviceAccessible(deviceName, deviceId)) {
      if (
        openLockedItemUpsellIfNeeded({
          isFreeTrialActive,
          subscriptionPlan,
        })
      ) {
        return;
      }
      setShowDialog(true);
      return;
    }

    navigate(`/device-introduction/${deviceId}`);
  };

  return (
    <div className="deviceRight" ref={containerRef}>
      <div className="rowsContainer">
        <AnimatePresence>
          {Array.isArray(rows) && rows.length > 0 ? (
            rows.map((row, rowIndex) => (
              <motion.div
                key={row.map((device) => device.id).join("-")}
                className="row"
                layout
                initial="initial"
                animate="animate"
                exit="exit"
                variants={rowVariants}
                transition={{ duration: 0.8 }}
              >
                {row.map((device, cardIndex) => {
                  const globalIndex = rowIndex * itemsPerRow + cardIndex;
                  return (
                    <motion.div
                      key={device.id}
                      className="deviceCards"
                      layout
                      ref={(el) => (cardRefs.current[globalIndex] = el)}
                      onMouseEnter={() => handleMouseEnter(rowIndex, cardIndex)}
                      onMouseLeave={() => handleMouseLeave(rowIndex, cardIndex)}
                      onClick={() => handleDeviceNavigate(device.id, device.productName)}
                    >
                      <div className="deviceCardCont">
                        <div className="deviceCardImg">
                          <img
                            className="skipopen"
                            src={device.thumbnail}
                            alt={device.productName}
                          />
                        </div>
                        <div className="deviceCardHeading">
                          <p>{device.productName}</p>
                        </div>
                        <div className="deviceButton">
                          <button>Explore Device</button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            ))
          ) : (
            <div></div>
          )}
        </AnimatePresence>
      </div>
      {showDialog && (
        <div className="customDialogOverlayHome" onClick={() => setShowDialog(false)}>
          <div className="customDialogHome" onClick={(e) => e.stopPropagation()}>
            <button
              className="congratsCrossIcon"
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
            <div className="congratsDilogHeading">
              <h2>Create an Account to Access</h2>
            </div>
            <div className="congratsDilogText">
              <p>Join us to access all devices and unlock your 7-day free trial!</p>
              <p>Create your account now and start learning with full access to our comprehensive device library.</p>
            </div>
            <div className="dilogBoxCongratsButtons">
              <button
                onClick={() => {
                  setShowDialog(false);
                  navigate("/signup");
                }}
                className="quizGalleryMcqsNextButton"
              >
                Sign Up for Free Trial
              </button>
              <button
                onClick={() => {
                  setShowDialog(false);
                  navigate("/login");
                }}
                className="quizGalleryMcqsQuitButton"
              >
                Login
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}