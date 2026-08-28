import "../privacyPolicy/privacyPolicy.css";
import logo from "../../assets/MainLogo.png";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import parse from "html-react-parser"; // For safely parsing HTML content
import { firestore } from "../../firebase";

export default function TermsConditionsDashboard() {
  const [termsContent, setTermsContent] = useState("");

  // Fetch terms & conditions from Firestore
  useEffect(() => {
    const fetchTerms = async () => {
      try {
        const docRef = doc(firestore, "terms", "english");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setTermsContent(docSnap.data().content || "");
        } else {
          console.error("No such document!");
          setTermsContent("<p>Error: Terms & Conditions not found.</p>");
        }
      } catch (error) {
        console.error("Error fetching terms & conditions:", error);
        setTermsContent("<p>Error: Could not load terms & conditions.</p>");
      }
    };

    fetchTerms();
  }, []);

  return (
    <>
      <div className="privacyPolicyMain">
        <div className="privacyPolicyLogo">
          <img src={logo} alt="BMEssentia Logo" />
        </div>
        <div className="privacyPolicyHeading">Terms &amp; Conditions</div>
        <div
          style={{
            backgroundColor: "",
            color: "#fff",
            padding: "20px",
            fontFamily: "Arial, sans-serif",
          }}
        >
          {/* Render the HTML content from Firestore */}
          {parse(termsContent)}
        </div>
      </div>
    </>
  );
}
