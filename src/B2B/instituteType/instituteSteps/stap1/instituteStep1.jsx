import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import "./instituteStep1.css";
import cap from "../../../assets/cap.png";
import second from "../../../assets/second.webp";
import third from "../../../assets/third.png";
import { firestore } from "../../../../firebase";

const DESIGN_WIDTH = 1750;

export default function InstituteStep1() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [selectedType, setSelectedType] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Use only uid (current user) so we never show another user's institute data
  const uid = localStorage.getItem("uid");

  // Scaling logic
  useEffect(() => {
    const updateScale = () => {
      if (window.innerWidth <= 800) {
        document.documentElement.style.removeProperty("--scale");
        return;
      }
      const scaleFactor = window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty(
        "--scale",
        String(scaleFactor),
      );
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  // Load saved institution type from institute collection only. If uid exists but no institute doc, do not use localStorage.
  useEffect(() => {
    const loadSavedType = async () => {
      if (uid) {
        try {
          const docRef = doc(firestore, "Institutional", uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            const saved =
              data?.institutionTypeNew ||
              data?.institutionType ||
              data?.organizationType;
            if (saved) {
              setSelectedType(saved);
            }
          }
          setLoading(false);
          return;
        } catch (err) {
          console.error("Failed to load saved institution type:", err);
        }
      }
      // Only use localStorage when there is no uid (draft before signup)
      const fromStorage = localStorage.getItem("InstitutionType");
      if (fromStorage) setSelectedType(fromStorage);
      setLoading(false);
    };

    loadSavedType();
  }, [uid]);

  const handleSelect = async (title) => {


    // If already selected something different → ask confirmation
    if (selectedType && selectedType !== title) {
      const confirmed = window.confirm(
        `Do you want to change institution type from "${selectedType}" to "${title}"?`,
      );
      if (!confirmed) return;
    }

    setSaving(true);
    localStorage.setItem("InstitutionType", title);
    console.log("id", localStorage.getItem("InstitutionType"));
    setSelectedType(title);
    navigate("/institute/2", { replace: true });

  };

  const stepCards = [
    {
      title: "Academic Institution",
      description:
        "Delivering structured biomedical engineering education and device understanding to students.",
      imgSrc: cap,
      descHeading: "Universities and Academic Programs.",
      imageListClasses: "first",
    },
    {
      title: "Healthcare Institution",
      description:
        "Training biomedical and technical staff on real medical devices and systems.",
      imgSrc: second,
      descHeading: "Hospitals and Clinical Organizations.",
      imageListClasses: "second",
    },
    {
      title: "Industry Organization",
      description: "Training sales, service, and engineering teams.",
      imgSrc: third,
      descHeading: "Medical Device Companies & Healthcare Technology Firms.",
      imageListClasses: "third",
    },
  ];

  return (
    <div className="instituteStep1Container">
      <div className="instParent">
        <div className="instStap1Heading">
          <h2>
            <span>Step 1:</span> Select your Institution Type
          </h2>
        </div>

        <div className="optionsContainer">
          {stepCards.map((card) => {
            const isSelected = selectedType === card.title;
            const isDisabled = saving && !isSelected;

            return (
              <div
                key={card.title}
                className={`instOptions ${isSelected ? "selected" : ""} ${isDisabled ? "disabled" : ""
                  }`}
                onClick={() => !saving && handleSelect(card.title)}
                style={{
                  cursor: saving ? "not-allowed" : "pointer",
                  opacity: isDisabled ? 0.5 : 1,
                  transition: "all 0.2s ease",
                }}
              >
                <div className="instOptionCard">
                  <img
                    className={card.imageListClasses}
                    src={card.imgSrc}
                    alt={card.title}
                  />
                  <p>{card.title}</p>
                </div>

                <div className="instCardDesc">
                  <h2>{card.descHeading}</h2>
                  <p>{card.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
