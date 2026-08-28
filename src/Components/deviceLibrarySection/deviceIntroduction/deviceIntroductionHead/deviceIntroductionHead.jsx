import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore";
import { FaHeart } from "react-icons/fa";
import "../../../home/HeadCompHome/homeHead.css";
import "./deviceIntroductionHead.css";
import cardImg from "../../../../assets/stethoscope.png";
import { useParams } from "react-router-dom";
import { firestore } from "../../../../firebase";
import toast, { Toaster } from "react-hot-toast";

export default function DeviceIntroductionSectionHead() {
    const textRef = useRef(null);
    const { deviceId } = useParams();
    const [isSaved, setIsSaved] = useState(false);
    const [deviceName, setDeviceName] = useState(""); // State for device name
    const uid = localStorage.getItem("uid");
    console.log(deviceName);

    // Fetch device name even for anonymous taste visitors; save-state needs uid
    useEffect(() => {
        const fetchDeviceData = async () => {
            if (!deviceId) return;

            try {
                const productDocRef = doc(firestore, "products", deviceId);
                const productDoc = await getDoc(productDocRef);
                if (productDoc.exists()) {
                    setDeviceName(productDoc.data().productName || "");
                }

                if (!uid) return;

                const userDocRef = doc(firestore, "users", uid);
                const userDoc = await getDoc(userDocRef);
                if (userDoc.exists()) {
                    const savedDevices = userDoc.data().saved_devices || [];
                    setIsSaved(savedDevices.includes(deviceId));
                }
            } catch (error) {
                console.error("Error fetching device data:", error);
            }
        };

        fetchDeviceData();
    }, [deviceId, uid]);

    // GSAP animation
    useEffect(() => {
        const textElement = textRef.current;

        gsap.set(textElement, {
            scale: 1,
            opacity: 1
        });

        const handleMouseEnter = () => {
            gsap.to(textElement, {
                scale: 1.05,
                opacity: 0.9,
                duration: 0.3,
                ease: "power2.out",
                textShadow: "0 4px 10px rgba(0, 0, 0, 0.5)"
            });
        };

        const handleMouseLeave = () => {
            gsap.to(textElement, {
                scale: 1,
                opacity: 1,
                duration: 0.3,
                ease: "power2.out",
                textShadow: "0 4px 10px rgba(0, 0, 0, 0.5)"
            });
        };

        textElement.addEventListener("mouseenter", handleMouseEnter);
        textElement.addEventListener("mouseleave", handleMouseLeave);

        return () => {
            textElement.removeEventListener("mouseenter", handleMouseEnter);
            textElement.removeEventListener("mouseleave", handleMouseLeave);
        };
    }, []);

    // Toggle save/unsave device
    const handleToggleSave = async () => {
        if (!uid || !deviceId) {
            console.error("User ID or Device ID missing");
            return;
        }

        try {
            const userDocRef = doc(firestore, "users", uid);
            if (isSaved) {
                // Remove deviceId from saved_devices
                await updateDoc(userDocRef, {
                    saved_devices: arrayRemove(deviceId)
                });
                setIsSaved(false);
                toast.success("Device removed from favorites");
            } else {
                // Add deviceId to saved_devices
                await updateDoc(userDocRef, {
                    saved_devices: arrayUnion(deviceId)
                });
                setIsSaved(true);
                toast.success("Device added to favorites");
            }
        } catch (error) {
            console.error("Error toggling save device:", error);
        }
    };

      // Check if the title is long enough to apply dynamic styling
  const lettersCount = deviceName.length; // Count all characters
  const wordCount = deviceName.trim().split(/\s+/).length;

  // Apply dynamic setting if title has more than 15 characters or 3 words
  const isDynamic = lettersCount > 40 || wordCount > 5;

    return (
        <div className={`homeHeadMain deviceIntroPageHead ${isDynamic ? "dynamic_setting" : ""}`}>
            <Toaster position="bottom-center" />
            <div className="homeHead" style={{ width: "100%" }}>
                <p
                    ref={textRef}
                    className="home_head_beamer"
                    style={{
                        color: "var(--heading)",
                        textShadow: "0 4px 10px rgba(0, 0, 0, 0.5)",
                        fontSize: "1.9rem"
                    }}
                >
                    {deviceName}<span>.</span>
                </p>

                <button
                    className="courseHeadrtButton"
                    onClick={handleToggleSave}
                    style={{ color: isSaved ? "var(--secondColor)" : "white", height: "60px", width: "60px", marginLeft: "20px", marginTop: "12px" }}
                >
                    <FaHeart />
                </button>
            </div>
        </div>
    );
}