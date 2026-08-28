// import { useState, useEffect } from "react";
// import "./signUpForm.css";
// import google from "../../../assets/google.svg";
// import arrow from "../../../assets/arrowDown.svg";
// import emailIcon from "../../../assets/email.svg";
// import passwordIcon from "../../../assets/password.svg";
// import eyeOpen from "../../../assets/eye.svg";
// import { useNavigate } from "react-router-dom";
// import upload from "../../../assets/upload.png";
// import PhoneInput from "react-phone-input-2";
// import "react-phone-input-2/lib/style.css";
// import LoaderMain from "../../../customComponents/loader/loader";
// import { createUserWithEmailAndPassword } from "firebase/auth";
// import { auth, firestore } from "../../../firebase";
// import {
//   doc,
//   setDoc,
//   collection,
//   addDoc,
//   query,
//   where,
//   getDocs,
//   deleteDoc,
//   updateDoc,
// } from "firebase/firestore";
// import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
// import { getFunctions, httpsCallable } from "firebase/functions";
// import unhide from "../../../assets/unhide.svg";
// import back from "../../../assets/back.svg";
// import logo from "../../../assets/MainLogo.png";

// export default function SignUpForm() {
//   const [selectedImage, setSelectedImage] = useState(null);
//   const [passwordVisible, setPasswordVisible] = useState(false);
//   const [firstName, setFirstName] = useState("");
//   const [lastName, setLastName] = useState("");
//   const [bio, setBio] = useState("");
//   const [phone, setPhone] = useState("");
//   const [region, setRegion] = useState("");
//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");
//   const [loading, setLoading] = useState(false);
//   const [showEmailOtpModal, setShowEmailOtpModal] = useState(false);
//   const [showPhoneOtpModal, setShowPhoneOtpModal] = useState(false);
//   const [emailOtp, setEmailOtp] = useState("");
//   const [phoneOtp, setPhoneOtp] = useState("");
//   const [generatedEmailOtp, setGeneratedEmailOtp] = useState("");
//   const [generatedPhoneOtp, setGeneratedPhoneOtp] = useState("");
//   const [userData, setUserData] = useState(null);
//   const [otpDocId, setOtpDocId] = useState(null);
//   const navigate = useNavigate();

//   const storage = getStorage();
//   const functions = getFunctions();

//   const handleImageChange = (event) => {
//     const file = event.target.files[0];
//     if (file) {
//       setSelectedImage(file);
//     }
//   };

//   const triggerFileInput = () => {
//     document.getElementById("imageUploadInput").click();
//   };

//   const handleLoginNavigate = () => {
//     navigate("/login");
//   };

//   const generateOtp = () => {
//     return Math.floor(100000 + Math.random() * 900000).toString();
//   };

//   const sendEmailOtp = async (email, otp) => {
//     try {
//       const sendOtpEmailFunction = httpsCallable(functions, "sendOtpEmail");
//       await sendOtpEmailFunction({ email, otp });
//     } catch (error) {
//       console.error("Error sending email OTP:", error);
//       alert("Failed to send email OTP: " + error.message);
//       setLoading(false);
//       throw error;
//     }
//   };

//   const sendPhoneOtp = async (phone, otp) => {
//     try {
//       const sendPhoneOtpFunction = httpsCallable(functions, "sendPhoneOtp");
//       await sendPhoneOtpFunction({ phone: `+${phone}`, otp });
//     } catch (error) {
//       console.error("Error sending phone OTP:", error);
//       alert("Failed to send phone OTP: " + error.message);
//       setLoading(false);
//       throw error;
//     }
//   };

//   const handleSignUp = async () => {
//     if (!phone) {
//       alert("Phone number is required for signup.");
//       setLoading(false);
//       return;
//     }
//     try {
//       setLoading(true);
//       const newEmailOtp = generateOtp();
//       setGeneratedEmailOtp(newEmailOtp);

//       const fullName = `${firstName} ${lastName}`.trim();
//       const tempUserData = {
//         firstName,
//         lastName,
//         fullName,
//         bio: bio || "",
//         phone: phone || "",
//         region: region || "",
//         email,
//         password,
//         created_at: Date.now(),
//         emailOtp: newEmailOtp,
//         imageName: selectedImage ? selectedImage.name : "",
//       };

//       // Save to otp_verification collection
//       const docRef = await addDoc(
//         collection(firestore, "otp_verification"),
//         tempUserData
//       );
//       setOtpDocId(docRef.id);

//       // Send email OTP
//       await sendEmailOtp(email, newEmailOtp);

//       setUserData(tempUserData);
//       setShowEmailOtpModal(true);
//       setLoading(false);
//     } catch (error) {
//       console.error("Signup Error:", error);
//       alert("Signup failed: " + error.message);
//       setLoading(false);
//     }
//   };

//   const verifyEmailOtp = async () => {
//     try {
//       setLoading(true);

//       // Query otp_verification collection for matching email and OTP
//       const q = query(
//         collection(firestore, "otp_verification"),
//         where("email", "==", userData.email),
//         where("emailOtp", "==", emailOtp)
//       );
//       const querySnapshot = await getDocs(q);

//       if (querySnapshot.empty) {
//         alert("Invalid email OTP. Please try again.");
//         setLoading(false);
//         return;
//       }

//       // Get the matching document
//       const otpDoc = querySnapshot.docs[0];
//       const storedData = otpDoc.data();

//       // Verify OTP matches
//       if (emailOtp !== storedData.emailOtp) {
//         alert("Invalid email OTP. Please try again.");
//         setLoading(false);
//         return;
//       }

//       // Generate and send phone OTP
//       const newPhoneOtp = generateOtp();
//       setGeneratedPhoneOtp(newPhoneOtp);

//       // Update otp_verification with phone OTP
//       await updateDoc(doc(firestore, "otp_verification", otpDoc.id), {
//         phoneOtp: newPhoneOtp,
//       });

//       // Send phone OTP
//       await sendPhoneOtp(phone, newPhoneOtp);

//       setShowEmailOtpModal(false);
//       setShowPhoneOtpModal(true);
//       setLoading(false);
//     } catch (error) {
//       console.error("Email OTP Verification Error:", error);
//       alert("Email OTP verification failed: " + error.message);
//       setLoading(false);
//     }
//   };

//   const verifyPhoneOtp = async () => {
//     try {
//       setLoading(true);

//       // Query otp_verification collection for matching phone and OTP
//       const q = query(
//         collection(firestore, "otp_verification"),
//         where("phone", "==", userData.phone),
//         where("phoneOtp", "==", phoneOtp)
//       );
//       const querySnapshot = await getDocs(q);

//       if (querySnapshot.empty) {
//         alert("Invalid phone OTP. Please try again.");
//         setLoading(false);
//         return;
//       }

//       // Get the matching document
//       const otpDoc = querySnapshot.docs[0];
//       const storedData = otpDoc.data();

//       // Verify OTP matches
//       if (phoneOtp !== storedData.phoneOtp) {
//         alert("Invalid phone OTP. Please try again.");
//         setLoading(false);
//         return;
//       }

//       // Create user in Firebase Authentication
//       try {
//         const userCredentials = await createUserWithEmailAndPassword(
//           auth,
//           userData.email,
//           userData.password
//         );
//         const user = userCredentials.user;

//         let imageUrl = "";
//         if (selectedImage) {
//           const storageRef = ref(
//             storage,
//             `profile_pics/${user.uid}/${selectedImage.name}`
//           );
//           await uploadBytes(storageRef, selectedImage);
//           imageUrl = await getDownloadURL(storageRef);
//         }

//         const userDocRef = doc(firestore, "users", user.uid);

//         await setDoc(userDocRef, {
//           GainedPoints: [],
//           MessagesSeen: false,
//           all_notification_seen: false,
//           bio: userData.bio,
//           chapters: 0,
//           courses: [],
//           created_at: userData.created_at,
//           email: userData.email,
//           friends: [],
//           is_blocked: false,
//           is_deleted: false,
//           name: userData.fullName,
//           pfp: imageUrl,
//           quiz: 0,
//           quizzes: [],
//           saved_courses: [],
//           token: "",
//           uid: user.uid,
//           user_in_chat: false,
//           phone: userData.phone,
//           region: userData.region,
//           subscriptionPlan: {}, // Empty subscription plan
//         });

//         const subCollections = [
//           "awards",
//           "certificates",
//           "education",
//           "friend_requests",
//           "friend_requests_sent",
//           "messages",
//           "notifications",
//           "professional_experience",
//           "projects",
//           "skills_and_expertise",
//         ];

//         for (const subCollection of subCollections) {
//           const subCollectionRef = collection(userDocRef, subCollection);
//         }

//         // Delete the OTP document from otp_verification
//         await deleteDoc(doc(firestore, "otp_verification", otpDoc.id));

//         setLoading(false);
//         setShowPhoneOtpModal(false);
//         navigate("/login");
//         console.log("User UID:", user.uid);
//       } catch (authError) {
//         if (authError.code === "auth/email-already-in-use") {
//           alert(
//             "An account with this email already exists. Please log in or reset your password."
//           );
//           // Delete the OTP document to prevent stale data
//           await deleteDoc(doc(firestore, "otp_verification", otpDoc.id));
//         } else {
//           throw authError;
//         }
//       }
//     } catch (error) {
//       console.error("Phone OTP Verification Error:", error);
//       alert("Phone OTP verification failed: " + error.message);
//       setLoading(false);
//     }
//   };

//   return (
//     <div className="signUpForm">
//       {loading && <LoaderMain />}
//       <div className="signupFormHeading">
//         <p>
//           What are you waiting for? Get started today<span>!</span>
//         </p>
//       </div>
//       <div className="signupFormImg">
//         <div className="signupFormImgCont" onClick={triggerFileInput}>
//           {selectedImage ? (
//             <img src={URL.createObjectURL(selectedImage)} alt="Selected" />
//           ) : (
//             <p>
//               <img src={upload} alt="" /> Upload your photo
//             </p>
//           )}
//         </div>
//         <div className="signupFormUploadImgButton">
//           <button onClick={triggerFileInput}>Upload Photo</button>
//           <input
//             type="file"
//             id="imageUploadInput"
//             accept="image/*"
//             onChange={handleImageChange}
//             style={{ display: "none" }}
//           />
//         </div>
//       </div>
//       <div className="signUpFormInputsGroups">
//         <div className="signUpFormInputGroup">
//           <p>First name</p>
//           <input
//             type="text"
//             placeholder="Enter your first name"
//             value={firstName}
//             onChange={(e) => setFirstName(e.target.value)}
//           />
//         </div>
//         <div className="signUpFormInputGroup">
//           <p>Last name</p>
//           <input
//             type="text"
//             placeholder="Enter your last name"
//             value={lastName}
//             onChange={(e) => setLastName(e.target.value)}
//           />
//         </div>
//       </div>
//       <div className="signUpFormInputGroup">
//         <PhoneInput
//           country={"us"}
//           value={phone}
//           onChange={(phone, country) => {
//             setPhone(phone);
//             const selectedRegion = country.name;
//             setRegion(selectedRegion);
//             console.log("Selected Region:", selectedRegion);
//           }}
//           placeholder="Enter your phone number"
//           excludeCountries={["il"]}
//         />
//       </div>
//       <div className="signUpFormInputGroup">
//         <textarea
//           rows={4}
//           placeholder="Add Bio"
//           value={bio}
//           onChange={(e) => setBio(e.target.value)}
//         />
//       </div>
//       <div className="signUpFormInputsGroups">
//         <div className="signUpFormInputGroup">
//           <p>Email address</p>
//           <div className="signUpFormInputIcons">
//             <img src={emailIcon} alt="" className="SignUpiconInput" />
//             <input
//               type="email"
//               placeholder="Enter your email"
//               value={email}
//               onChange={(e) => setEmail(e.target.value)}
//             />
//           </div>
//         </div>
//       </div>
//       <div className="signUpFormInputsGroups">
//         <div className="signUpFormInputGroup">
//           <p>Password</p>
//           <div className="signUpFormInputIcons">
//             <img src={passwordIcon} alt="" className="SignUpiconInput" />
//             <input
//               type={passwordVisible ? "text" : "password"}
//               placeholder="Enter your password"
//               value={password}
//               onChange={(e) => setPassword(e.target.value)}
//             />
//             <img
//               src={passwordVisible ? unhide : eyeOpen}
//               alt="Toggle Password Visibility"
//               className="passwordToggleIcon"
//               onClick={() => setPasswordVisible(!passwordVisible)}
//               style={{ cursor: "pointer" }}
//             />
//           </div>
//         </div>
//       </div>
//       <div className="signupMainButton">
//         <div className="signupFormUploadImgButton">
//           <button onClick={handleSignUp} disabled={loading}>
//             {loading ? "Signing up..." : "Sign up"}
//           </button>
//         </div>
//       </div>
//       <div className="signUpAlready">
//         <p>
//           Already have an account?{" "}
//           <span onClick={handleLoginNavigate}>Sign In</span>
//         </p>
//       </div>

//       {showEmailOtpModal && (
//         <div className="forgetModal">
//           <div className="forgetContent">
//             <div className="forget_backed">
//               <div className="forget_back">
//                 <img
//                   src={back}
//                   alt="Back"
//                   onClick={() => setShowEmailOtpModal(false)}
//                 />
//               </div>
//               <div className="forget_image">
//                 <img src={logo} alt="Logo" />
//               </div>
//             </div>
//             <h2 className="enter_h22">Enter Email OTP</h2>
//             <p className="enter_h22">An OTP has been sent to {email}</p>
//             <input
//               type="text"
//               placeholder="Enter 6-digit OTP"
//               value={emailOtp}
//               onChange={(e) => setEmailOtp(e.target.value)}
//               maxLength={6}
//             />
//             <div className="otpModalButtons">
//               <button onClick={verifyEmailOtp} disabled={loading}>
//                 {loading ? "Verifying..." : "Verify Email OTP"}
//               </button>
//               <button onClick={() => setShowEmailOtpModal(false)}>
//                 Cancel
//               </button>
//             </div>
//           </div>
//         </div>
//       )}

//       {showPhoneOtpModal && (
//         <div className="forgetModal">
//           <div className="forgetContent">
//             <div className="forget_backed">
//               <div className="forget_back">
//                 <img
//                   src={back}
//                   alt="Back"
//                   onClick={() => setShowPhoneOtpModal(false)}
//                 />
//               </div>
//               <div className="forget_image">
//                 <img src={logo} alt="Logo" />
//               </div>
//             </div>
//             <h2 className="enter_h22">Enter Phone OTP</h2>
//             <p className="enter_h22">An OTP has been sent to +{phone}</p>
//             <input
//               type="text"
//               placeholder="Enter 6-digit OTP"
//               value={phoneOtp}
//               onChange={(e) => setPhoneOtp(e.target.value)}
//               maxLength={6}
//             />
//             <div className="otpModalButtons">
//               <button onClick={verifyPhoneOtp} disabled={loading}>
//                 {loading ? "Verifying..." : "Verify Phone OTP"}
//               </button>
//               <button onClick={() => setShowPhoneOtpModal(false)}>
//                 Cancel
//               </button>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }
import { useState, useEffect, useCallback } from "react";
import "./signUpForm.css";
// import google from "../../../assets/google.svg";
// import arrow from "../../../assets/arrowDown.svg";
// import emailIcon from "../../../assets/email.svg";
// import passwordIcon from "../../../assets/password.svg";
import eyeOpen from "../../../assets/eye.svg";
import { useNavigate, useParams, useLocation, Link } from "react-router-dom";
// import upload from "../../../assets/upload.png";
// import PhoneInput from "react-phone-input-2";
// import "react-phone-input-2/lib/style.css";
import LoaderMain from "../../../customComponents/loader/loader";
import {
  createUserWithEmailAndPassword,
  fetchSignInMethodsForEmail,
} from "firebase/auth";
import {
  doc,
  setDoc,
  collection,
  addDoc,
  query,
  where,
  getDocs,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { getFunctions, httpsCallable } from "firebase/functions";
import unhide from "../../../assets/unhide.svg";
import back from "../../../assets/back.svg";
import logo from "../../../assets/MainLogo.png";
import { auth, firestore } from "../../../firebase";
import { markVisitorAuthenticated } from "../../../utils/visitorTracking";
import { trackTasteAccountCreated } from "../../../utils/tasteSystem";
import { getStoredAcquisition } from "../../../utils/acquisitionChannels";
import { getPrivacyPolicyPath } from "../../../utils/privacyPolicyPath";
import {
  activateFreeTrial,
} from "../../../utils/activateFreeTrial";
import { clearInstitutionalSessionFlags } from "../../../utils/sessionLogout";
import {
  buildReferralLink,
  captureReferralFromUrl,
  clearStoredReferrerId,
  getStoredReferrerId,
  isValidReferrerUid,
  parseReferrerIdFromLink,
  processReferralSignup,
} from "../../../utils/referralSystem";
import AuthFooter from "../../authFooter/authFooter";
import {
  TEMP_MAIL_BLOCK_MESSAGE,
  getSignupHost,
  shouldBlockSignupEmail,
} from "../../../utils/tempmailBlock";

export default function SignUpForm() {
  const [selectedImage, setSelectedImage] = useState(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [region, setRegion] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showEmailOtpModal, setShowEmailOtpModal] = useState(false);
  const [emailOtp, setEmailOtp] = useState("");
  const [generatedEmailOtp, setGeneratedEmailOtp] = useState("");
  const [userData, setUserData] = useState(null);
  const [otpDocId, setOtpDocId] = useState(null);
  const [usernameError, setUsernameError] = useState("");
  const [individualType, setIndividualType] = useState("");
  const [referralLink, setReferralLink] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const { value, id } = useParams();

  const storage = getStorage();
  const functions = getFunctions();

  // Debounce function to limit Firestore queries
  const debounce = (func, delay) => {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func(...args), delay);
    };
  };

  // Check if username exists in Firestore
  const checkUsername = useCallback(
    debounce(async (fullName) => {
      if (!fullName.trim()) {
        setUsernameError("");
        return;
      }
      try {
        const q = query(
          collection(firestore, "users"),
          where("name", "==", fullName),
        );
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
          setUsernameError(
            "This username already exists. Please try a different one.",
          );
        } else {
          setUsernameError("");
        }
      } catch (error) {
        console.error("Error checking username:", error);
        setUsernameError("Error checking username. Please try again.");
      }
    }, 500),
    [],
  );

  useEffect(() => {
    // Only honor tutoring/stack signup when user came from tutor auth this session.
    // Stale localStorage.individualType must not send normal /signup users to /specialists.
    const signupIntent = sessionStorage.getItem("signupIndividualType");
    if (signupIntent === "tutoring" || signupIntent === "stackAndTutor") {
      setIndividualType(signupIntent);
      localStorage.setItem("individualType", signupIntent);
    } else {
      localStorage.removeItem("individualType");
      setIndividualType("");
    }
  }, []);

  useEffect(() => {
    captureReferralFromUrl(location.search);
    const storedReferrerId = getStoredReferrerId();
    if (storedReferrerId) {
      setReferralLink((prev) => prev || buildReferralLink(storedReferrerId));
    }
  }, [location.search]);

  // Trigger username check when firstName or lastName changes
  useEffect(() => {
    const fullName = `${firstName} ${lastName}`.trim();
    checkUsername(fullName);
  }, [firstName, lastName, checkUsername]);

  const handleImageChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedImage(file);
    }
  };

  // Photo upload helpers — restore with photo UI
  // const triggerFileInput = () => {
  //   document.getElementById("imageUploadInput").click();
  // };

  const saveExternalDiscountForUser = async (userId) => {
    if (!value || !id) return;
    try {
      const numericValue = parseFloat(value);
      const userRef = doc(firestore, "users", userId);
      await setDoc(
        userRef,
        {
          externaluserdisocunt: {
            value: isNaN(numericValue) ? value : numericValue,
            type: "percentage",
            discountId: id,
            assignedAt: new Date(),
          },
        },
        { merge: true },
      );
    } catch (error) {
      console.error("Failed to save external user discount:", error);
    }
  };

  const handleLoginNavigate = () => {
    navigate(value && id ? `/login/${value}/${id}` : "/login");
  };

  const generateOtp = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  const sendEmailOtp = async (email, otp) => {
    try {
      const sendOtpEmailFunction = httpsCallable(functions, "sendOtpEmail");
      await sendOtpEmailFunction({ email, otp, otpType: "signup_verification" });
    } catch (error) {
      console.error("Error sending email OTP:", error);
      alert("Failed to send email OTP: " + error.message);
      setLoading(false);
      throw error;
    }
  };

  const handleSignUp = async () => {
    // Phone required when phone field is restored:
    // if (!phone) {
    //   alert("Phone number is required for signup.");
    //   setLoading(false);
    //   return;
    // }
    // if (usernameError) {
    //   alert("Please resolve the username issue before signing up.");
    //   setLoading(false);
    //   return;
    // }
    if (!email) {
      alert("Email is required for signup.");
      setLoading(false);
      return;
    }
    if (shouldBlockSignupEmail(email, getSignupHost())) {
      alert(TEMP_MAIL_BLOCK_MESSAGE);
      setLoading(false);
      return;
    }
    if (!password) {
      alert("Password is required for signup.");
      setLoading(false);
      return;
    }
    if (password.length < 6) {
      alert("Password must be at least 6 characters.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      // Check if email is already registered
      const signInMethods = await fetchSignInMethodsForEmail(auth, email);
      if (signInMethods.length > 0) {
        alert(
          "An account with this email already exists. Please log in or reset your password.",
        );
        setLoading(false);
        return;
      }

      // Proceed with OTP generation and signup if email is not registered
      const newEmailOtp = generateOtp();
      setGeneratedEmailOtp(newEmailOtp);

      const emailLocal = (email.split("@")[0] || "Member").trim();
      const fullName =
        `${firstName} ${lastName}`.trim() || emailLocal;

      const tempUserData = {
        firstName: firstName || emailLocal,
        lastName: lastName || "",
        fullName,
        bio: bio || "",
        phone: phone || "",
        region: region || "",
        isInstitute: false,
        email,
        password,
        created_at: Date.now(),
        emailOtp: newEmailOtp,
        imageName: selectedImage ? selectedImage.name : "",
      };

      // Save to otp_verification collection
      const docRef = await addDoc(
        collection(firestore, "otp_verification"),
        tempUserData,
      );
      setOtpDocId(docRef.id);

      // Send email OTP
      await sendEmailOtp(email, newEmailOtp);

      setUserData(tempUserData);
      setShowEmailOtpModal(true);
      setLoading(false);
    } catch (error) {
      console.error("Signup Error:", error);
      alert("Signup failed: " + error.message);
      setLoading(false);
    }
  };

  const verifyEmailOtp = async () => {
    try {
      setLoading(true);

      // Query otp_verification collection for matching email and OTP
      const q = query(
        collection(firestore, "otp_verification"),
        where("email", "==", userData.email),
        where("emailOtp", "==", emailOtp),
      );
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        alert("Invalid email OTP. Please try again.");
        setLoading(false);
        return;
      }

      // Get the matching document
      const otpDoc = querySnapshot.docs[0];
      const storedData = otpDoc.data();

      // Verify OTP matches
      if (emailOtp !== storedData.emailOtp) {
        alert("Invalid email OTP. Please try again.");
        setLoading(false);
        return;
      }

      // Create user in Firebase Authentication
      try {
        // Profile write in progress — skip account-deleted gate until signup finishes
        sessionStorage.setItem("bme_fresh_signup", "1");

        const userCredentials = await createUserWithEmailAndPassword(
          auth,
          userData.email,
          userData.password,
        );
        const user = userCredentials.user;

        let imageUrl = "";
        if (selectedImage) {
          const storageRef = ref(
            storage,
            `profile_pics/${user.uid}/${selectedImage.name}`,
          );
          await uploadBytes(storageRef, selectedImage);
          imageUrl = await getDownloadURL(storageRef);
        }

        const userDocRef = doc(firestore, "users", user.uid);

        const storedAcquisition = getStoredAcquisition();
        const referrerUid =
          parseReferrerIdFromLink(referralLink) || getStoredReferrerId();
        const hasValidReferrer = isValidReferrerUid(referrerUid, user.uid);

        await setDoc(userDocRef, {
          GainedPoints: [],
          MessagesSeen: false,
          all_notification_seen: false,
          bio: userData.bio,
          chapters: 0,
          courses: [],
          created_at: userData.created_at,
          // Signup auto-logs the user in — set lastVisit so admin stats
          // do not treat them as "signed up but never logged in" (ghost).
          lastVisit: serverTimestamp(),
          email: userData.email,
          friends: [],
          is_blocked: false,
          is_deleted: false,
          isInstitute: false,
          name: userData.fullName,
          pfp: imageUrl,
          quiz: 0,
          quizzes: [],
          saved_courses: [],
          token: "",
          uid: user.uid,
          user_in_chat: false,
          phone: userData.phone,
          region: userData.region,
          subscriptionPlan: {},
          tutoring: individualType === "tutoring",
          stackAndTutor: individualType === "stackAndTutor",
          referralSpinsAvailable: 0,
          referralSpinsUsed: 0,
          referralSignupCount: 0,
          referredBy: hasValidReferrer ? referrerUid : null,
          ...(storedAcquisition.channel
            ? {
                acquisitionChannel: storedAcquisition.channel,
                acquisitionParam: storedAcquisition.param || null,
                acquisition_source: storedAcquisition.channel,
              }
            : {}),
        });
        await saveExternalDiscountForUser(user.uid);

        // Activate 7-day free trial in Firestore — no Stripe / checkout
        if (individualType !== "tutoring") {
          await activateFreeTrial(user.uid, { email: userData.email });
        }

        // Taste-first: link visitor → account for funnel analytics
        try {
          const params = new URLSearchParams(window.location.search);
          if (params.get("from") === "taste" || localStorage.getItem("bme_taste_menu_done") === "true") {
            await trackTasteAccountCreated(user.uid);
          }
        } catch (tasteErr) {
          console.error("taste account track:", tasteErr);
        }

        if (hasValidReferrer) {
          await processReferralSignup(user.uid, referrerUid);
          clearStoredReferrerId();
        }

        const subCollections = [
          "awards",
          "certificates",
          "education",
          "friend_requests",
          "friend_requests_sent",
          "messages",
          "notifications",
          "professional_experience",
          "projects",
          "skills_and_expertise",
        ];

        for (const subCollection of subCollections) {
          const subCollectionRef = collection(userDocRef, subCollection);
        }

        // Delete the OTP document from otp_verification
        await deleteDoc(doc(firestore, "otp_verification", otpDoc.id));

        const signupIntent = sessionStorage.getItem("signupIndividualType");
        sessionStorage.removeItem("signupIndividualType");
        if (signupIntent !== "stackAndTutor") {
          localStorage.removeItem("individualType");
        }

        setLoading(false);
        setShowEmailOtpModal(false);
        clearInstitutionalSessionFlags();

        if (signupIntent === "tutoring") {
          navigate("/specialists", { replace: true });
        } else {
          navigate("/success?plan_type=free-trial", { replace: true });
        }

        localStorage.setItem("uid", user.uid);
        markVisitorAuthenticated(user.uid);
        window.dispatchEvent(new CustomEvent("authChange"));

        console.log("User UID:", user.uid);
      } catch (authError) {
        sessionStorage.removeItem("bme_fresh_signup");
        if (authError.code === "auth/email-already-in-use") {
          alert(
            "An account with this email already exists. Please log in or reset your password.",
          );
          // Delete the OTP document to prevent stale data
          await deleteDoc(doc(firestore, "otp_verification", otpDoc.id));
          setLoading(false);
        } else {
          throw authError;
        }
      }
    } catch (error) {
      sessionStorage.removeItem("bme_fresh_signup");
      console.error("Email OTP Verification Error:", error);
      alert("Email OTP verification failed: " + error.message);
      setLoading(false);
    }
  };

  return (
    <div className="signUpForm claimSignup">
      {loading && <LoaderMain />}

      <div className="claimSignup__badge">7 Days Free · No Card</div>

      <h1 className="claimSignup__title">
        Claim your <span>7 Days Free</span>
      </h1>
      <p className="claimSignup__sub">
        Full access to devices, courses, private lectures, and all AI tools.
        Cancel anytime.
      </p>

      {/* ===== Previous fields (kept for restore) =====
      <div className="signupFormHeading">
        <p>
          What are you waiting for? Get started today<span>!</span>
        </p>
      </div>
      <div className="signupFormImg">
        <div className="signupFormImgCont" onClick={triggerFileInput}>
          {selectedImage ? (
            <img src={URL.createObjectURL(selectedImage)} alt="Selected" />
          ) : (
            <p>
              <img src={upload} alt="" /> Upload your photo
            </p>
          )}
        </div>
        <div className="signupFormUploadImgButton">
          <button onClick={triggerFileInput}>Upload Photo</button>
          <input
            type="file"
            id="imageUploadInput"
            accept="image/*"
            onChange={handleImageChange}
            style={{ display: "none" }}
          />
        </div>
      </div>
      <div className="signUpFormInputsGroups">
        <div className="signUpFormInputGroup">
          <p>First name</p>
          <input
            type="text"
            placeholder="Enter your first name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </div>
        <div className="signUpFormInputGroup">
          <p>Last name</p>
          <input
            type="text"
            placeholder="Enter your last name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>
      </div>
      {usernameError && (
        <p
          style={{
            color: "red",
            fontSize: "14px",
            textAlign: "center",
            marginTop: "8px",
          }}
        >
          {usernameError}
        </p>
      )}
      <div className="signUpFormInputGroup">
        <PhoneInput
          country={"us"}
          value={phone}
          onChange={(phone, country) => {
            setPhone(phone);
            const selectedRegion = country.name;
            setRegion(selectedRegion);
            console.log("Selected Region:", selectedRegion);
          }}
          placeholder="Enter your phone number"
          excludeCountries={["il"]}
        />
      </div>
      <div className="signUpFormInputGroup">
        <textarea
          rows={4}
          placeholder="Add Bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
      </div>
      ===== end previous fields ===== */}

      {/* Hidden file input kept so restore of photo upload still works */}
      <input
        type="file"
        id="imageUploadInput"
        accept="image/*"
        onChange={handleImageChange}
        style={{ display: "none" }}
      />

      <div className="claimSignup__field">
        <label htmlFor="claim-email">Email</label>
        <input
          id="claim-email"
          type="email"
          placeholder="name@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </div>

      <div className="claimSignup__field">
        <label htmlFor="claim-password">Password</label>
        <div className="claimSignup__passwordWrap">
          <input
            id="claim-password"
            type={passwordVisible ? "text" : "password"}
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
          <button
            type="button"
            className="claimSignup__eye"
            onClick={() => setPasswordVisible(!passwordVisible)}
            aria-label="Toggle password visibility"
          >
            <img
              src={passwordVisible ? unhide : eyeOpen}
              alt=""
            />
          </button>
        </div>
      </div>

      {/* Referral link (optional) — kept for restore
      <div className="signUpFormInputGroup">
        <p>Referral link (optional)</p>
        <input
          type="text"
          placeholder="Paste your friend's unique referral link here"
          value={referralLink}
          onChange={(e) => setReferralLink(e.target.value)}
        />
      </div>
      */}

      <button
        type="button"
        className="claimSignup__cta"
        onClick={handleSignUp}
        disabled={loading}
      >
        {loading ? "Sending…" : "Start my 7 days free"}
      </button>
      <p className="claimSignup__nocard">No credit card required</p>

      <p className="claimSignup__login">
        Already have an account?{" "}
        <span onClick={handleLoginNavigate} role="button" tabIndex={0}>
          Log in
        </span>
      </p>
      <AuthFooter/>

      <div className="claimSignup__legal">
        <span>Cookie Policy</span>
        <Link to={getPrivacyPolicyPath()}>Privacy Policy</Link>
        <Link to="/userDashboard/terms-&-conditions">Terms &amp; Conditions</Link>
      </div>
      <p className="claimSignup__copy">
        Copyright © {new Date().getFullYear()} BMEssentia LLC-FZ. All rights
        reserved.
      </p>

      {showEmailOtpModal && (
        <div className="forgetModal claimOtpModal">
          <div className="forgetContent">
            <div className="forget_backed">
              <div className="forget_back">
                <img
                  src={back}
                  alt="Back"
                  onClick={() => setShowEmailOtpModal(false)}
                />
              </div>
              <div className="forget_image">
                <img src={logo} alt="Logo" />
              </div>
            </div>
            <h2 className="enter_h22">Verify your email</h2>
            <p className="enter_h22">
              Enter the code we sent to {email}. After verification your 7-day
              free trial starts.
            </p>
            <input
              type="text"
              placeholder="Enter 6-digit OTP"
              value={emailOtp}
              onChange={(e) => setEmailOtp(e.target.value)}
              maxLength={6}
            />
            <div className="otpModalButtons">
              <button onClick={verifyEmailOtp} disabled={loading}>
                {loading ? "Verifying..." : "Verify & start free trial"}
              </button>
              <button onClick={() => setShowEmailOtpModal(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
