import "./aboutUs.css";
import logo from "../../assets/MainLogo.png";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import parse from "html-react-parser";
import { firestore } from "../../firebase";

const DEFAULT_TEXTS = [
  
];

const defaultAboutHtml = () =>
  ``;

export default function AboutUsDashboard() {
  const [aboutContent, setAboutContent] = useState("");

  useEffect(() => {
    const fetchAboutUs = async () => {
      try {
        const docRef = doc(firestore, "aboutUs", "english");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setAboutContent(docSnap.data().content || "");
        } else {
          // setAboutContent(defaultAboutHtml());
        }
      } catch (error) {
        console.error("Error fetching about us:", error);
        // setAboutContent(defaultAboutHtml());
      }
    };

    fetchAboutUs();
  }, []);

  return (
    <>
      <div className="privacyPolicyMain">
        <div className="privacyPolicyLogo">
          <img src={logo} alt="BMEssentia Logo" />
        </div>
        <div className="privacyPolicyHeading">About Us</div>
        <div
          style={{
            backgroundColor: "",
            color: "#fff",
            padding: "20px",
            fontFamily: "Arial, sans-serif",
          }}
        >
          {parse(aboutContent || defaultAboutHtml())}
        </div>
      </div>
    </>
  );
}
