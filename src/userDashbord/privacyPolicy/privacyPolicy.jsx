import "./privacyPolicy.css";
import logo from "../../assets/MainLogo.png";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import parse from "html-react-parser"; // For safely parsing HTML content
import { firestore } from "../../firebase";

export default function PrivacyPolicyDashboard() {
  const [privacyContent, setPrivacyContent] = useState("");

  // Fetch privacy policy from Firestore
  useEffect(() => {
    const fetchPrivacyPolicy = async () => {
      try {
        const docRef = doc(firestore, "privacy", "english");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          // Assuming the HTML content is stored in a field called 'content'
          setPrivacyContent(docSnap.data().content || "");
        } else {
          console.error("No such document!");
          setPrivacyContent("<p>Error: Privacy policy not found.</p>");
        }
      } catch (error) {
        console.error("Error fetching privacy policy:", error);
        setPrivacyContent("<p>Error: Could not load privacy policy.</p>");
      }
    };

    fetchPrivacyPolicy();
  }, []);

  return (
    <>
      <div className="privacyPolicyMain">
        <div className="privacyPolicyLogo">
          <img src={logo} alt="BMEssentia Logo" />
        </div>
        <div className="privacyPolicyHeading">Privacy Policy</div>
        <div
          style={{
            backgroundColor: "",
            color: "#fff",
            padding: "20px",
            fontFamily: "Arial, sans-serif",
          }}
        >
          {/* Render the HTML content from Firestore */}
          {parse(privacyContent)}
        </div>
      </div>
    </>
  );
}