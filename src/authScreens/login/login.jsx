import React, { useState, useEffect, useRef } from "react";
import "./login.css";
import logo from "../../assets/MainLogo.png";
import playstore from "../../assets/playstore.svg";
import apple from "../../assets/appleIcon.svg";
import back from "../../assets/back.svg";
import { Link, useNavigate, useLocation, useParams } from "react-router-dom";
import toast, { Toaster } from "react-hot-toast";
import { signInWithEmailAndPassword } from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  addDoc,
  query,
  where,
  deleteDoc,
  updateDoc,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  auth,
  firestore,
  getToken,
  functions,
  getMessagingIfSupported,
} from "../../firebase";
import {
  cacheProfessorSeatAccess,
  clearProfessorSeatAccessCache,
} from "../../hooks/useProfessorAssignedCourses";
import { markAccountDeletedGate } from "../../utils/accountDeletedGate";
import { isCompleteUserProfile } from "../../utils/isCompleteUserProfile";
import {
  mergeAllMaterialAssignments,
  hasMaterialAssignments,
  MATERIAL_TYPES,
} from "../../utils/professorCourseUtils";
import LoaderMain from "../../customComponents/loader/loader";
import { gsap } from "gsap";
import eyeOpen from "../../assets/eye.svg";
import unhide from "../../assets/unhide.svg";
import msg from "../../assets/msg.svg";
import right from "../../assets/right.svg";
import dot from "../../assets/samll.svg";
import tick from "../../assets/tick.svg";
import phone1 from "../../assets/phone.svg";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { getPrivacyPolicyPath } from "../../utils/privacyPolicyPath";
import {
  getSacredStackOnboardingEntryPath,
  markSacredStackClosedFlow,
  needsSacredStackOnboarding,
  purgeStackChooseArtifacts,
} from "../../utils/stackOnboarding";
import { markVisitorAuthenticated } from "../../utils/visitorTracking";
import TasteReturnFab from "../../Components/TasteReturnFab/TasteReturnFab";
import { markStackChooseSession } from "../../utils/stackOnboarding";

export default function LoginMain() {
  const [isChecked, setIsChecked] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(false);
  const [isConfirmationModalOpen, setIsConfirmationModalOpen] = useState(false);
  const [isResetOtpModalOpen, setIsResetOtpModalOpen] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [showInstituteBlockedModal, setShowInstituteBlockedModal] = useState(false);
  const [showDeletedAccountModal, setShowDeletedAccountModal] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { userid, value, id } = useParams();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [inputValues, setInputValues] = useState(Array(5).fill(""));
  const [otp, setOtp] = useState("12345");
  const [isOtpCorrect, setIsOtpCorrect] = useState(null);
  const inputRefs = useRef([]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [strength, setStrength] = useState(0);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [actionCode, setActionCode] = useState("");
  const [resetOtpValue, setResetOtpValue] = useState("");
  const currentYear = new Date().getFullYear();

  // Handle FCM token generation and storage
  const handleFcmToken = async (user) => {
    try {
      const messaging = await getMessagingIfSupported();
      if (
        !messaging ||
        !("Notification" in window) ||
        !("serviceWorker" in navigator)
      ) {
        return;
      }

      // Request notification permission
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        console.log("Notification permission denied.");
        toast.error(
          "Notification permission denied. Enable it in browser settings."
        );
        return;
      }

      // Register the service worker
      const registration = await navigator.serviceWorker.register(
        "/firebase-messaging-sw.js"
      );
      console.log("Service worker registered:", registration);

      // Wait for the service worker to be active
      await navigator.serviceWorker.ready;
      console.log("Service worker is active:", registration.active);

      // Get FCM token
      const fcmToken = await getToken(messaging, {
        vapidKey:
          "BIgFw6w3epOjMlTQCBoPxZ7j5fxdh8HXkU78D0G5Naq7yrZcYGbVIAkQInfWQtOaEQlOOXRtBjl6GTDB9MBJ2xo",
        serviceWorkerRegistration: registration,
      });

      if (fcmToken) {
        // Only update an existing profile — never recreate a deleted user via merge.
        const userRef = doc(firestore, "users", user.uid);
        const existing = await getDoc(userRef);
        if (!existing.exists()) {
          console.log("Skip FCM save: users/%s missing (deleted account)", user.uid);
          return;
        }
        await setDoc(
          userRef,
          {
            fcmToken: fcmToken,
            email: user.email,
            lastUpdated: new Date(),
          },
          { merge: true }
        );
        console.log("FCM token saved to Firestore:", fcmToken);
      } else {
        console.log("No FCM token available.");
        toast.error("No FCM token generated. Check Firebase setup.");
      }
    } catch (error) {
      console.error("Error generating FCM token:", error);
      toast.error("Failed to generate FCM token. Please try again.");
    }
  };

  // Monitor auth state and handle FCM token
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        handleFcmToken(user);
      }
    });

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, []);

  const handlePasswordChange = (e) => {
    const newPassword = e.target.value;
    setPassword(newPassword);
    calculateStrength(newPassword);
  };

  const handleConfirmPasswordChange = (e) => {
    setConfirmPassword(e.target.value);
  };

  const togglePasswordVisibility = () => {
    setPasswordVisible(!passwordVisible);
  };

  const toggleConfirmPasswordVisibility = () => {
    setConfirmPasswordVisible(!confirmPasswordVisible);
  };

  const calculateStrength = (password) => {
    let strength = 0;
    if (password.length >= 8) strength += 1;
    if (/[0-9]|[!@#$%^&*(),.?":{}|<>]/.test(password)) strength += 1;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength += 1;
    setStrength(strength);
  };

  const getTickOrDot = (condition) => ({
    src: condition ? tick : dot,
    className: condition ? "tick-oro" : "dot-classname",
  });

  const passwordsMatch = password === confirmPassword && password !== "";
  const allCriteriaMet = strength === 3;

  const saveExternalDiscountForUser = async (userId) => {
    if (!value || !id || !userId) return;
    try {
      const userRef = doc(firestore, "users", userId);
      const existing = await getDoc(userRef);
      if (!existing.exists()) return;
      const numericValue = parseFloat(value);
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
        { merge: true }
      );
    } catch (e) {
      console.error("Failed to save external user discount:", e);
    }
  };

  const createRefArray = (length) => {
    inputRefs.current = Array(length)
      .fill()
      .map((_, index) => inputRefs.current[index] || React.createRef());
  };

  const focusNextInput = (index) => {
    if (inputRefs.current[index + 1]) {
      inputRefs.current[index + 1].current.focus();
    }
  };

  const focusPreviousInput = (index) => {
    if (inputRefs.current[index - 1]) {
      inputRefs.current[index - 1].current.focus();
    }
  };

  if (inputRefs.current.length !== inputValues.length) {
    createRefArray(inputValues.length);
  }

  const handleInputChange = (e, index) => {
    let newValue = e.target.value;
    if (e.type === "paste") {
      e.preventDefault();
      const pastedData = e.clipboardData.getData("Text").trim();
      if (pastedData.length === 5 && /^\d+$/.test(pastedData)) {
        const newInputValues = pastedData.split("").slice(0, 5);
        setInputValues(newInputValues);
        const enteredOtp = newInputValues.join("");
        if (enteredOtp === otp) {
          setIsOtpCorrect(true);
        } else {
          setIsOtpCorrect(false);
        }
        return;
      }
    } else {
      if (/^\d$/.test(newValue) || newValue === "") {
        const newInputValues = [...inputValues];
        newInputValues[index] = newValue;
        setInputValues(newInputValues);
        const enteredOtp = newInputValues.join("");
        if (enteredOtp.length === 5) {
          if (enteredOtp === otp) {
            setIsOtpCorrect(true);
          } else {
            setIsOtpCorrect(false);
          }
        } else {
          setIsOtpCorrect(null);
        }
        if (newValue !== "") {
          focusNextInput(index);
        } else {
          focusPreviousInput(index);
        }
      }
    }
  };

  const allInputsFilled = inputValues.every((value) => value !== "");
  const isOtpMatch = inputValues.join("") === otp;

  const handleHomeNavigate = () => {
    navigate("/");
  };
  const signupPath = value && id ? `/signup/${value}/${id}` : "/auth";
  const handleSignupNavigate = () => {
    navigate(signupPath);
  };

  const handlePrivacyPolicyNavigate = () => {
    navigate(getPrivacyPolicyPath());
  };

  const handleLoginUser = async () => {
    if (!email || !password) {
      toast.error("Please enter both Email and Password");
      return;
    }
    setLoading(true);
    // Clear any stale bulk-user flag from a previous session before a fresh login
    localStorage.removeItem("bulkUser");
    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;
      localStorage.setItem("uid", user.uid);
      localStorage.setItem("userId", user.uid);
      localStorage.setItem("email", (user.email || email || "").toLowerCase());
      // A real Firebase Auth login (regular user, tutor, or org admin) is never a
      // Firestore-only seat student. Clear any stale seat-student flags/cache left
      // over from a previous seat-student session on this browser so course cards,
      // devices, etc. aren't wrongly locked for this account.
      localStorage.removeItem("isStudent");
      localStorage.removeItem("institutionalSeatUser");
      clearProfessorSeatAccessCache();
      window.dispatchEvent(new CustomEvent("authChange"));
      markVisitorAuthenticated(user.uid);

      // Fast path: kick off the three direct-doc lookups in parallel.
      // Auth UID is the document id for users/{uid} and tutorAccounts/{uid},
      // so these are O(1) point reads — much faster than scanning collections.
      const userRef = doc(firestore, "users", user.uid);
      const tutorRef = doc(firestore, "tutorAccounts", user.uid);
      const [userDoc, tutorDoc] = await Promise.all([
        getDoc(userRef),
        getDoc(tutorRef),
        saveExternalDiscountForUser(user.uid),
      ]);

      // 1) Institutional login (unchanged): users collection has iszute === true and licenseType (or LicenseType)
      if (userDoc.exists()) {
        const userData = userDoc.data();
        if (
          userData.isInstitute === true &&
          userData.subscriptionPlan?.plan !== "free_trial"
        ) {
          toast.success("Login Successful!");
          setLoading(false);
          const licenseType =
            userData.licenseType || userData.LicenseType || "";
          const isEnterprise =
            licenseType.toLowerCase().includes("enterprise");
          localStorage.setItem("institute", "true");
          localStorage.setItem("isInstitute", "true");
          localStorage.setItem("instituteId", user.uid);
          localStorage.setItem("instituteLicenseType", licenseType);
          localStorage.setItem("licenseType", licenseType);
          navigate(
            isEnterprise ? "/dashboard/enterprise" : "/dashboard/advanced",
          );
          return;
        }

      }

      // 1.5) Tutor login (additive): tutorAccounts/{uid} exists → log in as tutor.
      // Direct doc lookup already happened above in parallel with users/{uid}.
      if (tutorDoc.exists()) {
        toast.success("Login Successful!");
        setLoading(false);
        localStorage.setItem("tutorUid", user.uid);
        localStorage.removeItem("institute");
        localStorage.removeItem("isInstitute");
        localStorage.removeItem("instituteId");
        localStorage.removeItem("instituteLicenseType");
        localStorage.removeItem("licenseType");
        window.dispatchEvent(new CustomEvent("authChange"));
        navigate("/tutor-dashboard?section=my-profile");
        return;
      }

      // 2) Org admin (additive only): if not handled above, check if uid is org owner or in any org's admins array → redirect to that org dashboard. All previous checks and flows unchanged.
      const userEmailLower = (userDoc.exists() ? userDoc.data()?.email : email || "").toLowerCase();
      const instSnap = await getDocs(collection(firestore, "Institutional"));
      for (const d of instSnap.docs) {
        const data = d.data();
        const isOwner = d.id === user.uid;
        const admins = data?.admins || [];
        // Match by uid first; fall back to email for admins invited before they had
        // an account (their entry.uid may still be null/stale at this point).
        const matchedByUid = admins.find(
          (a) => typeof a === "object" && a?.uid === user.uid
        );
        const matchedByEmail =
          !matchedByUid && userEmailLower
            ? admins.find((a) => {
                const aEmail = typeof a === "object" && a ? a.email : typeof a === "string" ? a : null;
                return aEmail && aEmail.toLowerCase() === userEmailLower;
              })
            : null;
        const isInAdmins = !!matchedByUid || !!matchedByEmail;
        if (isOwner || isInAdmins) {
          const licenseType = data.LicenseType || data.licenseType || "";
          const isEnterprise = licenseType.toLowerCase().includes("enterprise");
          toast.success("Login Successful!");
          setLoading(false);
          localStorage.setItem("institute", "true");
          localStorage.setItem("isInstitute", "true");
          localStorage.setItem("instituteId", d.id);
          localStorage.setItem("instituteLicenseType", licenseType);
          localStorage.setItem("licenseType", licenseType);
          if (matchedByEmail && matchedByEmail.uid !== user.uid) {
            const nextAdmins = admins.map((a) => {
              const aEmail = typeof a === "object" && a ? a.email : typeof a === "string" ? a : null;
              if (aEmail && aEmail.toLowerCase() === userEmailLower) {
                return typeof a === "object" && a
                  ? { ...a, uid: user.uid }
                  : { email: a, uid: user.uid, role: "sub" };
              }
              return a;
            });
            updateDoc(doc(firestore, "Institutional", d.id), { admins: nextAdmins }).catch(() => {});
          }
          navigate(
            isEnterprise ? "/dashboard/enterprise" : "/dashboard/advanced",
          );
          return;
        }
      }

      // Logged in via Auth but users/{uid} missing or only a zombie stub
      // (recreated by FCM/merge after admin delete) → hard account-deleted modal.
      if (!userDoc.exists() || !isCompleteUserProfile(userDoc.data())) {
        markAccountDeletedGate(user.uid);
        window.dispatchEvent(new CustomEvent("authChange"));
        setLoading(false);
        navigate("/", { replace: true });
        return;
      }

      // 3) Simple user (including tutoring enrollees): clear institute/tutor flags and continue with normal user flow
      localStorage.removeItem("institute");
      localStorage.removeItem("isInstitute");
      localStorage.removeItem("instituteId");
      localStorage.removeItem("instituteLicenseType");
      localStorage.removeItem("licenseType");
      localStorage.removeItem("tutoring");
      localStorage.removeItem("tutorUid");

      // Check and create userTutorials / EssentiaPoints / EPPoints in parallel.
      // All three are point reads on the same uid — no need to await sequentially.
      const userTutorialsRef = doc(firestore, "userTutorials", user.uid);
      const essentiaPointsRef = doc(firestore, "EssentiaPoints", user.uid);
      const epPPointsRef = doc(firestore, "EPPoints", user.uid);
      const [userTutorialsDoc, essentiaPointsDoc, epPointsDoc] = await Promise.all([
        getDoc(userTutorialsRef),
        getDoc(essentiaPointsRef),
        getDoc(epPPointsRef),
      ]);

      const pendingWrites = [];

      if (!userTutorialsDoc.exists()) {
        // userTutorials document does not exist, create it with default values (all tutorial keys used across the app)
        const tutorialProgress = {
          Dashboard: false,
          DashboardSidebar: false,
          CoursePage: false,
          CourseIntro: false,
          CourseStudyPage: false,
          CourseStudyPageDesignB: false,
          DeviceLibrary: false,
          DeviceStudyPage: false,
          QuizGallery: false,
          quizCourse: false,
          Community: false,
          PersonalProfile: false,
          friendProfile: false,
          MyStack: false,
          GlobalChatbot: false,
          createdAt: new Date(),
        };
        pendingWrites.push(setDoc(userTutorialsRef, tutorialProgress));
      }

      if (!essentiaPointsDoc.exists() || !epPointsDoc.exists()) {
        const defaultEssentiaPoints = {
          dailyActions: {
            add_friend: false,
            add_friend_accum: 0,
            audio: false,
            audio_accum: 0,
            chapter_complete_count: 0,
            comment_accum: 0,
            comment_count: 0,
            course_25: false,
            course_50: false,
            course_complete: false,
            course_note_saved: false,
            course_slide_interaction: 0,
            create_post: false,
            create_post_accum: 0,
            daily_login: false,           // first login → true
            daily_login_accum: 0,
            device_25: false,
            device_50: false,
            device_5min_count: 0,
            device_complete: false,
            device_image_saved_count: 0,
            device_note_saved: false,
            device_section_study_count: 0,
            device_slide_interaction: 0,
            fib_done_quizzes: [],
            fib_quiz_count: 0,
            mcq_done_quizzes: [],
            mcq_quiz_count: 0,
            notepad: false,
            notepad_accum: 0,
            open_course_count: 0,
            react_count: 0,
            read_news: false,
            read_news_accum: 0,
            reply_comment: false,
            reply_comment_accum: 0,
            search: false,
            search_accum: 0,
          },
          dailyEP: 0,
          streak: 0,
          tier: "bronze",
          totalEP: 0,
          lastCycleStart: new Date(),
          streakFreeze: 0,
        };
        const dailyEP = {
          AddNewFriend: 10,
          AiVoice: 5,
          ChapterComplete: 15,
          CommentOnCommunityPost: 5,
          Course100: 150,
          Course25: 20,
          Course50: 40,
          CreateCommunityPost: 20,
          DailyLogin: 10,
          DailyNews: 10,
          DailySearch: 5,
          Device100: 60,
          Device25: 10,
          Device50: 20,
          DeviceImageSaved: 5,
          DeviceOfTheDay: 15,
          DeviceSlideInteraction: 5,
          DeviceStudy: 5,
          DigitalNotePad: 5,
          FillInTheeBlanksQuiz: 20,
          MCQS: 15,
          ReactOnCommunityPost: 1,
          ReplyOnComment: 5,
          SaveCourseNotePad: 10,
          SaveDeviceNotePad: 10,
          audio: 5,
          courseSlides:10,
          deviceSlide:20,
          saveDeviceImages:3, 
          startDevice:5,
          openCourse: 5,
          isGoldBoost: false,
          isPlatinumBoost: false,
        };

        pendingWrites.push(setDoc(essentiaPointsRef, defaultEssentiaPoints));
        pendingWrites.push(setDoc(epPPointsRef, dailyEP));
      }

      if (pendingWrites.length) {
        await Promise.all(pendingWrites);
      }

      toast.success("Login Successful!");
      setLoading(false);
      const query = new URLSearchParams(location.search);
      const redirectTo = query.get("redirect");
      const loggedInUserData = userDoc.exists() ? userDoc.data() : {};
      if (needsSacredStackOnboarding(loggedInUserData)) {
        markSacredStackClosedFlow();
        navigate(getSacredStackOnboardingEntryPath());
      } else if (redirectTo && redirectTo.startsWith("/")) {
        purgeStackChooseArtifacts();
        navigate(redirectTo);
      } else {
        purgeStackChooseArtifacts();
        navigate(
          userid ? `/userDashboard/my-subscriptions/${userid}` : "/userDashboard"
        );
      }
    } catch (error) {
      // If Firebase Auth fails, try institutional student login (Institutional/{instituteId}/allUsers/{studentId})
      // Keep loader visible until Institutional collection check and all login paths are done
      const isAuthCredentialError =
        error.code === "auth/user-not-found" ||
        error.code === "auth/invalid-email" ||
        error.code === "auth/wrong-password" ||
        error.code === "auth/invalid-credential";

      if (isAuthCredentialError) {
        try {
          const trimmedEmail = email.trim().toLowerCase();

          // Bulk user login: user is not in Firebase Auth. Match email + password
          // against the users collection (bulkUser === true) and log in using the
          // Firestore document id as the uid.
          try {
            const bulkSnap = await getDocs(
              query(
                collection(firestore, "users"),
                where("email", "==", trimmedEmail)
              )
            );
            const bulkDoc = bulkSnap.docs.find(
              (d) =>
                d.data()?.bulkUser === true && d.data()?.password === password
            );

            if (bulkDoc) {
              const data = bulkDoc.data();
              const userId = bulkDoc.id;

              if (data.is_blocked === true) {
                setLoading(false);
                toast.error(
                  "Your account has been blocked. Please contact support."
                );
                return;
              }

              // Log in as a simple platform user using the doc id as uid
              localStorage.setItem("uid", userId);
              localStorage.setItem("userId", userId);
              localStorage.setItem("bulkUser", "true");
              localStorage.removeItem("institute");
              markVisitorAuthenticated(userId);
              localStorage.removeItem("isInstitute");
              localStorage.removeItem("instituteId");
              localStorage.removeItem("instituteLicenseType");
              localStorage.removeItem("licenseType");
              localStorage.removeItem("isStudent");
              localStorage.removeItem("tutoring");

              window.dispatchEvent(new CustomEvent("authChange"));

              // Determine whether the free month has expired
              const sub = data.subscriptionPlan || {};
              const expiryMs = sub.expiryDate?.toDate
                ? sub.expiryDate.toDate().getTime()
                : sub.expiryDate
                ? new Date(sub.expiryDate).getTime()
                : null;
              const expired = expiryMs != null && expiryMs < Date.now();

              toast.success("Login Successful!");
              setLoading(false);
              if (needsSacredStackOnboarding(data)) {
                markSacredStackClosedFlow();
                navigate(getSacredStackOnboardingEntryPath());
              } else {
                purgeStackChooseArtifacts();
                navigate(expired ? "/bme-preview" : "/userDashboard");
              }
              return;
            }
          } catch (bulkErr) {
            console.log("Bulk user login check failed:", bulkErr);
          }

          const institutionalRef = collection(firestore, "Institutional");
          const institutesSnap = await getDocs(institutionalRef);
          for (const instituteDoc of institutesSnap.docs) {
            const instituteId = instituteDoc.id;
            const allUsersRef = collection(
              firestore,
              "Institutional",
              instituteId,
              "allUsers"
            );
            const usersSnap = await getDocs(allUsersRef);
            for (const userDoc of usersSnap.docs) {
              const data = userDoc.data();
              const docEmail = (data.email || "").toString().trim().toLowerCase();
              const docPassword = (data.password ?? "").toString();
              const enteredPassword = (password ?? "").toString();
              if (docEmail === trimmedEmail && docPassword === enteredPassword) {
                if (data.isLogout === true) {
                  setLoading(false);
                  setShowInstituteBlockedModal(true);
                  return;
                }
                const userId = userDoc.id;
                const userEmail = (data.email || "").toString().trim().toLowerCase();
                const effectiveSeatRole =
                  data.professorCourseLock === true &&
                  data.assignedRole === "course_focused" &&
                  !data.roleAssignedAt
                    ? "no_access"
                    : data.assignedRole || "no_access";
                if (effectiveSeatRole !== data.assignedRole) {
                  await setDoc(
                    userDoc.ref,
                    { assignedRole: effectiveSeatRole },
                    { merge: true }
                  );
                }

                // Point 3: keep seat access bound to org license end (sync on login).
                let licenseStartAt = data.institutionalLicenseStartAt || null;
                let licenseEndAt =
                  data.institutionalLicenseEndAt ||
                  data.subscriptionPlan?.expiryDate ||
                  null;
                let institutionalPlan =
                  data.subscriptionPlan?.source ===
                  "institutional_full_platform"
                    ? data.subscriptionPlan
                    : null;
                if (effectiveSeatRole !== "full_platform") {
                  // Focused / other roles must not keep leftover full-platform plan.
                  institutionalPlan = null;
                }
                if (
                  effectiveSeatRole === "full_platform" &&
                  !licenseEndAt
                ) {
                  try {
                    const orgSnap = await getDoc(
                      doc(firestore, "Institutional", instituteId)
                    );
                    if (orgSnap.exists()) {
                      const org = orgSnap.data() || {};
                      const rawEnd =
                        org.licenseEndDate ||
                        org.contractEndTimestamp ||
                        null;
                      const rawStart =
                        org.licenseStartDate ||
                        org.contractStartTimestamp ||
                        null;
                      const toIso = (v, endOfDay) => {
                        if (v == null || v === "") return null;
                        if (typeof v?.toDate === "function")
                          return v.toDate().toISOString();
                        if (typeof v?.toMillis === "function")
                          return new Date(v.toMillis()).toISOString();
                        if (typeof v === "number")
                          return new Date(v).toISOString();
                        const s = String(v).trim();
                        if (s.includes("T") || s.endsWith("Z"))
                          return new Date(s).toISOString();
                        return new Date(
                          endOfDay
                            ? `${s}T23:59:59.999Z`
                            : `${s}T00:00:00.000Z`
                        ).toISOString();
                      };
                      licenseEndAt = toIso(rawEnd, true);
                      if (!licenseStartAt) licenseStartAt = toIso(rawStart, false);
                    }
                  } catch {
                    /* keep seat values */
                  }
                }
                if (
                  effectiveSeatRole === "full_platform" &&
                  licenseEndAt
                ) {
                  institutionalPlan = {
                    status: "active",
                    plan: "institutional",
                    expiryDate: licenseEndAt,
                    source: "institutional_full_platform",
                  };
                }
                const licenseSync = {
                  assignedRole: effectiveSeatRole,
                  ...(licenseStartAt
                    ? { institutionalLicenseStartAt: licenseStartAt }
                    : {}),
                  ...(licenseEndAt
                    ? { institutionalLicenseEndAt: licenseEndAt }
                    : {}),
                  ...(effectiveSeatRole === "full_platform" && institutionalPlan
                    ? { subscriptionPlan: institutionalPlan }
                    : effectiveSeatRole !== "full_platform" &&
                        data.subscriptionPlan?.source ===
                          "institutional_full_platform"
                      ? { subscriptionPlan: null }
                      : {}),
                };
                if (
                  licenseEndAt ||
                  licenseStartAt ||
                  institutionalPlan ||
                  effectiveSeatRole
                ) {
                  await setDoc(userDoc.ref, licenseSync, { merge: true });
                }

                // Seat students (CSV / manual) are Firestore credentials only — same pattern as bulk users.
                // Do not require Firebase Auth; Auth uid would not match the seat doc id.
                const usersDocRef = doc(firestore, "users", userId);
                const existingUser = await getDoc(usersDocRef);
                if (!existingUser.exists()) {
                  await setDoc(usersDocRef, {
                    GainedPoints: [],
                    MessagesSeen: false,
                    all_notification_seen: false,
                    bio: "",
                    chapters: 0,
                    courses: [],
                    created_at: new Date(),
                    email: userEmail,
                    friends: [],
                    is_blocked: false,
                    is_deleted: false,
                    licenseType: null,
                    name: "",
                    pfp: "",
                    quiz: 0,
                    quizzes: [],
                    saved_courses: [],
                    token: "",
                    uid: userId,
                    user_in_chat: false,
                    phone: "",
                    region: "",
                    isInstitute: false,
                    isStudent: true,
                    instituteId: instituteId,
                    institutionalOrgId: instituteId,
                    institutionalSeatUser: true,
                    ...licenseSync,
                  });
                } else {
                  await setDoc(
                    usersDocRef,
                    {
                      instituteId: instituteId,
                      institutionalOrgId: instituteId,
                      isStudent: true,
                      institutionalSeatUser: true,
                      email: userEmail || existingUser.data()?.email || "",
                      ...licenseSync,
                    },
                    { merge: true }
                  );
                }

                await saveExternalDiscountForUser(userId);

                localStorage.setItem("uid", userId);
                localStorage.setItem("userId", userId);
                localStorage.setItem("isStudent", "true");
                localStorage.setItem("instituteId", instituteId);
                localStorage.setItem("institutionalSeatUser", "true");
                localStorage.removeItem("bulkUser");
                localStorage.removeItem("institute");
                localStorage.removeItem("isInstitute");
                localStorage.removeItem("tutorUid");
                localStorage.removeItem("tutoring");
                // Cache course lock so platform locks work even without Firebase Auth
                cacheProfessorSeatAccess({
                  professorAssignedCourses: data.professorAssignedCourses || {},
                  professorAssignedDevices: data.professorAssignedDevices || {},
                  professorAssignedBmessentials:
                    data.professorAssignedBmessentials || {},
                  professorCourseLock:
                    effectiveSeatRole === "full_platform" ||
                    effectiveSeatRole === "course_focused" ||
                    effectiveSeatRole === "device_focused" ||
                    effectiveSeatRole === "bmessentials_focused" ||
                    effectiveSeatRole === "prebuilt_stacks" ||
                    effectiveSeatRole === "scratch_stacks"
                      ? false
                      : data.professorCourseLock === true,
                  assignedRole: effectiveSeatRole,
                });
                window.dispatchEvent(new CustomEvent("authChange"));
                markVisitorAuthenticated(userId);
                toast.success("Login Successful!");
                setLoading(false);

                const userRole = effectiveSeatRole;
                if (userRole === "prebuilt_stacks") {
                  if (data.prebuiltOption === "admin_assign" || data.userStackChosen === true) {
                    navigate("/userDashboard");
                  } else {
                    navigate("/stack/prebuild-stack");
                  }
                } else if (userRole === "scratch_stacks") {
                  if (data.userStackChosen === true) {
                    navigate("/userDashboard");
                  } else {
                    markStackChooseSession();
                    navigate("/stack/prebuild-stack?tab=choose");
                  }
                } else if (userRole === "device_focused") {
                  navigate("/device-library");
                } else if (userRole === "course_focused") {
                  navigate("/courses");
                } else if (userRole === "bmessentials_focused") {
                  navigate("/bmessentials-series");
                } else {
                  const mergedAssignments = mergeAllMaterialAssignments(data);
                  if (hasMaterialAssignments(mergedAssignments, MATERIAL_TYPES.COURSE)) {
                    navigate("/courses");
                  } else if (
                    hasMaterialAssignments(mergedAssignments, MATERIAL_TYPES.DEVICE)
                  ) {
                    navigate("/device-library");
                  } else if (
                    hasMaterialAssignments(mergedAssignments, MATERIAL_TYPES.BMESSENCE)
                  ) {
                    navigate("/bmessence-series");
                  } else {
                    navigate("/userDashboard");
                  }
                }
                return;
              }
            }
          }
        } catch (institutionalErr) {
          console.log("Institutional login check failed:", institutionalErr);
          setLoading(false);
        }

        // Mass-deleted / never-existed accounts: no users/{email} match after Auth fail
        try {
          const trimmedEmail = email.trim().toLowerCase();
          const emailSnap = await getDocs(
            query(
              collection(firestore, "users"),
              where("email", "==", trimmedEmail)
            )
          );
          if (emailSnap.empty) {
            setLoading(false);
            setShowDeletedAccountModal(true);
            return;
          }
        } catch (emailLookupErr) {
          console.log("Deleted-account email lookup failed:", emailLookupErr);
        }

        setLoading(false);
        toast.error("Email or Password are incorrect");
      } else {
        setLoading(false);
        toast.error(error.message || "Login Failed, Please Try again");
      }
      console.log(error);
    }
  };

  const handleForgotPassword = () => {
    setIsModalOpen(true);
  };

  const handleResetMethod = (method) => {
    setIsModalOpen(false);
    if (method === "email") {
      setIsEmailModalOpen(true);
    } else if (method === "phone") {
      setIsPhoneModalOpen(true);
    }
  };

  const handleEmailModalSubmit = async (e) => {
    e.preventDefault();
    if (!email) {
      toast.error("Please enter your email address");
      return;
    }
    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const checkUserFn = httpsCallable(
        functions,
        "checkUserExistsForPasswordReset",
      );
      const checkResult = await checkUserFn({ email: normalizedEmail });
      if (!checkResult.data?.exists) {
        setLoading(false);
        toast.error("No user found with this email");
        return;
      }

      setEmail(normalizedEmail);

      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      const sendOtpEmailFn = httpsCallable(functions, "sendOtpEmail");
      await sendOtpEmailFn({
        email: normalizedEmail,
        otp: otpCode,
        otpType: "password_reset",
      });

      const otpDocRef = await addDoc(collection(firestore, "otp_verification"), {
        email: normalizedEmail,
        emailOtp: otpCode,
        purpose: "password_reset",
        created_at: Date.now(),
      });
      if (!otpDocRef?.id) {
        throw new Error("Failed to store reset OTP");
      }
      setResetOtpValue("");
      setLoading(false);
      setIsEmailModalOpen(false);
      setIsResetOtpModalOpen(true);
    } catch (error) {
      setLoading(false);
      if (error.code === "auth/invalid-email") {
        toast.error("Invalid email address");
      } else {
        toast.error(error.message || "Failed to send reset OTP");
      }
      console.log(error);
    }
  };

  const handlePhoneModalSubmit = async (e) => {
    e.preventDefault();
    if (!phone) {
      toast.error("Please enter your phone number");
      return;
    }
    setLoading(true);
    try {
      // Placeholder for phone-based reset (not implemented in Firebase)
      setLoading(false);
      setIsPhoneModalOpen(false);
      setIsConfirmationModalOpen(true);
      setPhone("");
    } catch (error) {
      setLoading(false);
      toast.error("Phone reset failed (Demo)");
      console.log(error);
    }
  };

  const handleConfirmationModalClose = () => {
    setIsConfirmationModalOpen(false);
  };

  const handleNewModalClose = async () => {
    if (!passwordsMatch || !allCriteriaMet) {
      toast.error("Please ensure passwords match and meet all criteria");
      return;
    }
    if (!email || !resetOtpValue) {
      toast.error("Invalid or missing reset OTP");
      return;
    }
    setLoading(true);
    try {
      const resetPasswordWithOtpFn = httpsCallable(functions, "resetPasswordWithOtp");
      await resetPasswordWithOtpFn({
        email,
        otp: resetOtpValue,
        newPassword: password,
      });
      toast.success("Password reset successfully!");
      setLoading(false);
      setIsNewModalOpen(false);
      setPassword("");
      setConfirmPassword("");
      setStrength(0);
      setActionCode("");
      setResetOtpValue("");
      navigate(userid ? `/login/${userid}` : "/login");
    } catch (error) {
      setLoading(false);
      toast.error(error.message || "Failed to reset password");
      console.log(error);
    }
  };

  const handleVerifyResetOtp = async () => {
    if (!email || !resetOtpValue) {
      toast.error("Please enter the OTP");
      return;
    }
    setLoading(true);
    try {
      const q = query(
        collection(firestore, "otp_verification"),
        where("email", "==", email),
        where("emailOtp", "==", resetOtpValue),
        where("purpose", "==", "password_reset"),
      );
      const querySnapshot = await getDocs(q);
      if (querySnapshot.empty) {
        setLoading(false);
        toast.error("Invalid reset OTP");
        return;
      }

      const otpDoc = querySnapshot.docs[0];
      const otpData = otpDoc.data() || {};
      const createdAt = Number(otpData.created_at || 0);
      if (!createdAt || Date.now() - createdAt > 10 * 60 * 1000) {
        await deleteDoc(doc(firestore, "otp_verification", otpDoc.id));
        setLoading(false);
        toast.error("Reset OTP expired");
        return;
      }

      setActionCode("otp_verified");
      setLoading(false);
      setIsResetOtpModalOpen(false);
      setIsNewModalOpen(true);
    } catch (error) {
      setLoading(false);
      toast.error(error.message || "Failed to verify reset OTP");
    }
  };

  useEffect(() => {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.fromTo(
      ".loginLogo img",
      { opacity: 0, y: -50 },
      { opacity: 1, y: 0, duration: 0.7 }
    );
    tl.fromTo(
      ".loginHeading p",
      { opacity: 0, scale: 0.8 },
      { opacity: 1, scale: 1, duration: 0.5 },
      "-=0.3"
    );
    tl.fromTo(
      ".socialLogin img",
      { opacity: 0, rotation: -45 },
      { opacity: 1, rotation: 0, duration: 0.4, stagger: 0.15 },
      "-=0.3"
    );
    tl.fromTo(
      ".loginFormHeading p",
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.5 },
      "-=0.3"
    );
    tl.fromTo(
      ".signUpFormInputGroup",
      { opacity: 0, x: -30 },
      { opacity: 1, x: 0, duration: 0.5, stagger: 0.15 },
      "-=0.3"
    );
    tl.fromTo(
      ".loginRemeberPassword",
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.4 },
      "-=0.2"
    );
    tl.fromTo(
      ".loginMainButton button",
      { opacity: 0, y: 50 },
      { opacity: 1, y: 0, duration: 0.6, ease: "bounce.out" },
      "-=0.2"
    );
    tl.fromTo(
      ".signUpAlready p",
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.4 },
      "-=0.2"
    );
    tl.fromTo(
      ".authFooterMain",
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: 0.5 },
      "-=0.2"
    );
    return () => {
      tl.kill();
    };
  }, []);

  return (
    <>
      {loading && <LoaderMain />}
      <Toaster position="bottom-center" reverseOrder={true} />
      <div className="loginMainComp">
        <div className="loginMain">
          <div className="loginNavbar">
            <div className="socialLogin">
              <img
                className="skipopen playIcn"
                src={playstore}
                alt="Playstore"
              />
              <img className="skipopen playIcn" src={apple} alt="Apple Store" />
            </div>
          </div>
          <div className="loginLogo">
            <img
              className="skipopen"
              onClick={handleHomeNavigate}
              src={logo}
              alt="BMEssentia"
              width={1300}
              height={1464}
              decoding="async"
            />
          </div>
          <div className="loginHeading">
            <p>
              Welcome Back<span>!</span>
            </p>
          </div>
          <div className="loginMainForm">
            <div className="loginForm">
              <div className="loginFormHeading">
                <p>Log In</p>
              </div>
              <div className="signUpFormInputGroups LoginFormInputsGroups">
                <div className="signUpFormInputGroup">
                  <p>Email address</p>
                  <input
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoFocus
                  />
                </div>
              </div>
              <div className="signUpFormInputsGroups LoginFormInputsGroups">
                <div className="signUpFormInputGroup">
                  <p>Password</p>
                  <div className="signUpFormInputIcons1">
                    <input
                      type={passwordVisible ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && email.trim() && password.trim()) {
                          e.preventDefault(); // prevent double trigger in some browsers
                          handleLoginUser();
                        }
                      }}
                    />
                    <img
                      src={passwordVisible ? unhide : eyeOpen}
                      alt="Toggle Password Visibility"
                      className="passwordToggleIcon"
                      onClick={() => setPasswordVisible(!passwordVisible)}
                      style={{ cursor: "pointer" }}
                    />
                  </div>
                </div>
              </div>
              <div className="loginRemeberPassword">
                <div className="loginRemeber">
                  <label className="container">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => setIsChecked(!isChecked)}
                    />
                    <div className="checkmark"></div>
                  </label>
                  <p>Remember Password</p>
                </div>
                <div className="loginForget">
                  <p
                    onClick={handleForgotPassword}
                    style={{ cursor: "pointer" }}
                  >
                    Forgot Password?
                  </p>
                </div>
              </div>
              <div className="loginMainButton">
                <button
                  onClick={handleLoginUser}
                  type="submit"
                >Sign In</button>
              </div>
              <div className="signUpAlready">
                <p>
                  Don’t have an account?{" "}
                  <span onClick={handleSignupNavigate}>Sign Up</span>
                </p>
              </div>
              <div className="authFooterMain">
                <div className="authFooter authFooter2">
                  <div className="authFooterLinks authFooterLinks2">
                    <p>Cookie Policy</p>
                    <p
                      style={{ cursor: "pointer" }}
                      onClick={handlePrivacyPolicyNavigate}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handlePrivacyPolicyNavigate();
                        }
                      }}
                    >
                      Privacy policy
                    </p>
                    <p>Terms & conditions</p>
                  </div>
                  <div className="authFooterCopy authFooterLinks22">
                    <p>
                      Copyright © {currentYear} BMEssentia L.L.C, All rights reserved.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="forgetModal">
          <div className="forgetContent">
            <div className="forget_backed">
              <div className="forget_back">
                <img src={back} alt="" onClick={() => setIsModalOpen(false)} />
              </div>{" "}
              <div className="forget_image">
                <img src={logo} alt="" />
              </div>
            </div>
            <div className="forget_password">
              <h2>
                Forgot Password<span className="namour">?</span>
              </h2>
            </div>{" "}
            <div className="forget_para">
              <p>Please Choose a method to request a password reset.</p>
            </div>{" "}
            <div className="forget_oracle">
              <div
                className="forget_msged_mained"
                onClick={() => handleResetMethod("email")}
                style={{ cursor: "pointer" }}
              >
                <div className="forget_msged_main">
                  <div className="forget_msged">
                    <div className="forget_msg">
                      <img src={msg} alt="" />
                    </div>
                  </div>{" "}
                  <div className="forget_email_main">
                    <div className="forget_email">
                      <h2>Your email</h2>
                    </div>{" "}
                    <div className="forget_creeem">
                      <h2>Enter Your email</h2>
                    </div>
                  </div>
                </div>
                <div className="forget_right">
                  <img src={right} alt="" />
                </div>
              </div>{" "}
              {/* <div
                className="forget_msged_mained"
                onClick={() => handleResetMethod("phone")}
                style={{ cursor: "pointer" }}
              >
                <div className="forget_msged_main">
                  <div className="forget_msged">
                    <div className="forget_msg">
                      <img src={phone1} alt="" />
                    </div>
                  </div>{" "}
                  <div className="forget_email_main">
                    <div className="forget_email">
                      <h2>Phone number</h2>
                    </div>{" "}
                    <div className="forget_creeem">
                      <h2>Enter Your phone number</h2>
                    </div>
                  </div>
                </div>
                <div className="forget_right">
                  <img src={right} alt="" />
                </div>
              </div> */}
              <div className="omni_seat">
                <h2>
                  Don’t have an account?{" "}
                  <span>
                    {" "}
                    <Link to={signupPath} className="namour">
                      {" "}
                      Sign up
                    </Link>
                  </span>
                </h2>
              </div>
            </div>
          </div>
        </div>
      )}
      {isEmailModalOpen && (
        <div className="forgetModal">
          <div className="forgetContent">
            <div className="forget_backed">
              <div className="forget_back">
                <img
                  src={back}
                  alt=""
                  onClick={() => setIsEmailModalOpen(false)}
                />
              </div>{" "}
              <div className="forget_image">
                <img src={logo} alt="" />
              </div>
            </div>
            <div className="forget_password">
              <h2>Enter your Email</h2>
            </div>{" "}
            <div className="forget_para">
              <p>Please enter a email address to request a password reset.</p>
            </div>{" "}
            <div className="signUpFormInputGroups LoginFormInputsGroups">
              <div className="signUpFormInputGroup">
                <input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            <div className="loginMainButton aura_seat">
              <button onClick={handleEmailModalSubmit}>Send</button>
            </div>
            <div className="omni_seat">
              <h2>
                Don’t have an account?{" "}
                <span>
                  {" "}
                  <Link to={signupPath} className="namour">
                    {" "}
                    Sign up
                  </Link>
                </span>
              </h2>
            </div>
          </div>
        </div>
      )}
      {isResetOtpModalOpen && (
        <div className="forgetModal">
          <div className="forgetContent">
            <div className="forget_backed">
              <div className="forget_back">
                <img
                  src={back}
                  alt=""
                  onClick={() => setIsResetOtpModalOpen(false)}
                />
              </div>
              <div className="forget_image">
                <img src={logo} alt="" />
              </div>
            </div>
            <div className="forget_password">
              <h2>Enter Reset OTP</h2>
            </div>
            <div className="forget_para">
              <p>
                We sent a reset OTP to your email. Enter it below to continue.
              </p>
            </div>
            <div className="signUpFormInputGroups LoginFormInputsGroups">
              <div className="signUpFormInputGroup">
                <input
                  type="text"
                  placeholder="Enter 6-digit OTP"
                  value={resetOtpValue}
                  onChange={(e) => setResetOtpValue(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>
            </div>
            <div className="loginMainButton aura_seat">
              <button onClick={handleVerifyResetOtp}>Verify OTP</button>
            </div>
            <div className="omni_seat">
              <h2>
                Don’t have an account?{" "}
                <span>
                  <Link to={signupPath} className="namour">
                    Sign up
                  </Link>
                </span>
              </h2>
            </div>
          </div>
        </div>
      )}
      {isPhoneModalOpen && (
        <div className="forgetModal">
          <div className="forgetContent">
            <div className="forget_backed">
              <div className="forget_back">
                <img
                  src={back}
                  alt=""
                  onClick={() => setIsPhoneModalOpen(false)}
                />
              </div>{" "}
              <div className="forget_image">
                <img src={logo} alt="" />
              </div>
            </div>
            <div className="forget_password">
              <h2>Enter your phone number</h2>
            </div>{" "}
            <div className="forget_para">
              <p>Please enter a phone number to request a password reset.</p>
            </div>{" "}
            <div className="signUpFormInputGroup">
              <PhoneInput
                country={"us"}
                value={phone}
                onChange={setPhone}
                placeholder="Enter your phone number"
              />
            </div>
            <div className="loginMainButton aura_seat">
              <button onClick={handlePhoneModalSubmit}>Send</button>
            </div>{" "}
            <div className="omni_seat">
              <h2>
                Don’t have an account?{" "}
                <span>
                  {" "}
                  <Link to={signupPath} className="namour">
                    {" "}
                    Sign up
                  </Link>
                </span>
              </h2>
            </div>
          </div>
        </div>
      )}
      {isConfirmationModalOpen && (
        <div className="forgetModal">
          <div className="forgetContent">
            <div className="forget_backed">
              <div className="forget_back">
                <img src={back} alt="" onClick={handleConfirmationModalClose} />
              </div>{" "}
              <div className="forget_image">
                <img src={logo} alt="" />
              </div>
            </div>
            <div className="forget_password">
              <h2>Check Your Email</h2>
            </div>{" "}
            <div className="forget_para">
              <p>
                We have sent a password reset link to your email. Please check
                your inbox and follow the link to reset your password.
              </p>
            </div>
            <div className="loginMainButton aura_seat">
              <button onClick={handleConfirmationModalClose}>Continue</button>
            </div>
            <div className="omni_seat">
              <h2>
                Don’t have an account?{" "}
                <span>
                  {" "}
                  <Link to={signupPath} className="namour">
                    {" "}
                    Sign up
                  </Link>
                </span>
              </h2>
            </div>
          </div>
        </div>
      )}
      {isNewModalOpen && (
        <div className="forgetModal">
          <div className="forgetContent">
            <div className="forget_backed">
              <div className="forget_back">
                <img src={back} alt="" onClick={handleNewModalClose} />
              </div>
              <div className="forget_image">
                <img src={logo} alt="" />
              </div>
            </div>
            <div className="forget_password forget_mina">
              <h2>Reset Password</h2>
            </div>
            <div className="create-password">
              <div className="create-password-mountained">
                <div className="create-password-container">
                  <div className="pass-container-double">
                    <div className="pass-container-create">
                      <div className="input-container-create-password">
                        <div className="input-container-details-create">
                          <div className="signUpFormInputsGroups">
                            <div className="signUpFormInputGroup">
                              <p>New Password</p>
                              <div className="signUpFormInputIcons1">
                                <input
                                  type={passwordVisible ? "text" : "password"}
                                  placeholder="Your Password"
                                  value={password}
                                  onChange={handlePasswordChange}
                                />
                                <img
                                  src={passwordVisible ? unhide : eyeOpen}
                                  alt="Toggle Password Visibility"
                                  className="passwordToggleIcon"
                                  onClick={togglePasswordVisibility}
                                  style={{ cursor: "pointer" }}
                                />
                              </div>
                            </div>
                          </div>
                          <div className="strength-meter">
                            <div
                              className={`strength-bar ${allCriteriaMet ? "strnegrh-bar-green" : ""
                                }`}
                              style={{ width: `${(strength / 3) * 100}%` }}
                            ></div>
                          </div>
                          <div className="samll-dot-container-create">
                            <div className="samll-dot-container">
                              <img
                                src={getTickOrDot(password.length >= 8).src}
                                alt="dot"
                                className={
                                  getTickOrDot(password.length >= 8).className
                                }
                              />
                              <div
                                className={`least-eight ${password.length >= 8 ? "least-according" : ""
                                  }`}
                              >
                                At least 8 characters
                              </div>
                            </div>
                            <div className="samll-dot-container">
                              <img
                                src={
                                  getTickOrDot(
                                    /[0-9]|[!@#$%^&*(),.?":{}|<>]/.test(
                                      password
                                    )
                                  ).src
                                }
                                alt="dot"
                                className={
                                  getTickOrDot(
                                    /[0-9]|[!@#$%^&*(),.?":{}|<>]/.test(
                                      password
                                    )
                                  ).className
                                }
                              />
                              <div
                                className={`least-eight ${/[0-9]|[!@#$%^&*(),.?":{}|<>]/.test(password)
                                  ? "least-according"
                                  : ""
                                  }`}
                              >
                                At least one number (0-9) or symbol
                              </div>
                            </div>
                            <div className="samll-dot-container">
                              <img
                                src={
                                  getTickOrDot(
                                    /[a-z]/.test(password) &&
                                    /[A-Z]/.test(password)
                                  ).src
                                }
                                alt="dot"
                                className={
                                  getTickOrDot(
                                    /[a-z]/.test(password) &&
                                    /[A-Z]/.test(password)
                                  ).className
                                }
                              />
                              <div
                                className={`least-eight ${/[a-z]/.test(password) &&
                                  /[A-Z]/.test(password)
                                  ? "least-according"
                                  : ""
                                  }`}
                              >
                                Lowercase (a-z) and uppercase (A-Z)
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="input-container-create-password">
                        <div className="input-container-details-create">
                          <div className="signUpFormInputsGroups">
                            <div className="signUpFormInputGroup">
                              <p>Confirm Password</p>
                              <div className="signUpFormInputIcons1">
                                <input
                                  type={
                                    confirmPasswordVisible ? "text" : "password"
                                  }
                                  placeholder="Confirm Password"
                                  value={confirmPassword}
                                  onChange={handleConfirmPasswordChange}
                                />
                                <img
                                  src={
                                    confirmPasswordVisible ? unhide : eyeOpen
                                  }
                                  alt="Toggle Confirm Password Visibility"
                                  className="passwordToggleIcon"
                                  onClick={toggleConfirmPasswordVisibility}
                                  style={{ cursor: "pointer" }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="loginMainButton aura_seat">
              <button onClick={handleNewModalClose}>Reset Password</button>
            </div>
            <div className="omni_seat">
              <h2>
                Don’t have an account?{" "}
                <span>
                  {" "}
                  <Link to={signupPath} className="namour">
                    {" "}
                    Sign up
                  </Link>
                </span>
              </h2>
            </div>
          </div>
        </div>
      )}

      {showInstituteBlockedModal && (
        <div className="forgetModal">
          <div className="forgetContent">
            <div className="forget_backed">
              <div className="forget_back">
                <img src={logo} alt="" />
              </div>
              <div className="forget_image">
                <img src={logo} alt="" />
              </div>
            </div>
            <div className="forget_password">
              <h2>Cannot sign in</h2>
            </div>
            <div className="forget_para">
              <p>
                You cannot login. Please contact your institute.
              </p>
            </div>
            <div className="loginMainButton aura_seat">
              <button type="button" onClick={() => setShowInstituteBlockedModal(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeletedAccountModal && (
        <div className="forgetModal">
          <div className="forgetContent">
            <div className="forget_backed">
              <div className="forget_back">
                <img
                  src={back}
                  alt=""
                  onClick={() => setShowDeletedAccountModal(false)}
                />
              </div>
              <div className="forget_image">
                <img src={logo} alt="BMEssentia" />
              </div>
            </div>
            <div className="forget_password">
              <h2>Your session has expired</h2>
            </div>
            <div className="forget_para">
              <p>
                Your session is going to expire — your session has expired.
                Please log in again.
              </p>
              <p>
                This account has been deleted, or there is no such account. You
                can create your 7-day free trial below.
              </p>
            </div>
            <div className="deletedAccountActions">
              <button
                type="button"
                className="deletedAccountBtn deletedAccountBtn--primary"
                onClick={() => {
                  setShowDeletedAccountModal(false);
                  navigate("/signup");
                }}
              >
                Create your 7-day free trial
              </button>
              <button
                type="button"
                className="deletedAccountBtn deletedAccountBtn--secondary"
                onClick={() => setShowDeletedAccountModal(false)}
              >
                Log in again
              </button>
            </div>
          </div>
        </div>
      )}
      <TasteReturnFab />
    </>
  );
}

// mawosa2615@googxs.com
// jifamo1943@brixozu.com