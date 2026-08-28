import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove, collection, getDocs, query, where, addDoc, setDoc, serverTimestamp, runTransaction } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { firestore, storage } from "../../firebase";
import { useEffect, useState, useRef } from 'react';
import jsPDF from 'jspdf';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from '@mui/material';
import "./nextPage.css";
import ConfettiExplosion from "react-confetti-explosion";
import completedss from "../../assets/checked.png";
import gsap from "gsap";
import deviceCertificate from "../../assets/Certificatedevice.png";
import {
  getNextTasteDeviceTopic,
  isInTasteMode,
  isTasteDeviceTopicFree,
  requestTasteSoftThenNavigate,
} from "../../utils/tasteSystem";
import {
  getDeviceContentProgress,
  syncUserDeviceCompletion,
} from "../../utils/deviceCompletion";

// Device topics array for consistency (now 13 sections)
const deviceTopics = [
  { id: 1, title: "Overview", topic: "overview" },
  { id: 2, title: "Operations", topic: "operations" },
  { id: 3, title: "Importance", topic: "importance" },
  { id: 4, title: "physics", topic: "physics" },
  { id: 5, title: "Features", topic: "features" },
  { id: 6, title: "Applications", topic: "applications" },
  { id: 7, title: "Physiology", topic: "physiology" },
  { id: 8, title: "Safety", topic: "safety" },
  { id: 9, title: "Advancements", topic: "advancements" },
  { id: 10, title: "In Research", topic: "research" },
  { id: 11, title: "Logistics", topic: "logistics" },
  { id: 12, title: "Alternatives", topic: "alternative" },
  { id: 13, title: "Ethical", topic: "ethical" },
];

// Dialog Component for Press Me
const DialogBox = ({ isOpen, onClose, content }) => {
  if (!isOpen) return null;

  return (
    <div className="customDialogOverlay">
      <div className="customDialog">
        <div className="dialog-content">
          {content ? (
            <p>{content}</p>
          ) : (
            <div className="spinner" style={{ borderTopColor: 'var(--secondColor)' }}></div>
          )}
        </div>
        <button className="dialog-close-btn" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
};

export default function NextPageComp({ pageContent, nextTopicId, topButton }) {
  const [isShaking, setIsShaking] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogContent, setDialogContent] = useState(null);
  const [justifyStyle, setJustifyStyle] = useState('center');
  const [isDeviceComplete, setIsDeviceComplete] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [isExploding, setIsExploding] = useState(false);
  const [hasCertificateApplication, setHasCertificateApplication] = useState(false);
  const [certificateImage, setCertificateImage] = useState(null);
  const [showCertificateDialog, setShowCertificateDialog] = useState(false);
  const [userName, setUserName] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [certificateError, setCertificateError] = useState(null);
  const [canCompleteCourse, setCanCompleteCourse] = useState(false);
  const [allQuizzesPassed, setAllQuizzesPassed] = useState(false);
  const [quizToTake, setQuizToTake] = useState(null);
  const [completed, setCompleted] = useState(false);

  const { device, deviceId, courseId, chapterId, lessonId, design, deviceTopic } = useParams();
  const navigate = useNavigate();
  const userId = localStorage.getItem("uid");
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const hasProcessedMilestone = useRef(new Set());

  // Determine if this is the last topic
  const currentTopicIndex = deviceTopics.findIndex(
    (topic) => topic.topic === deviceTopic
  );
  const isLastTopic = currentTopicIndex === deviceTopics.length - 1;

useEffect(() => {
  if (!device || !deviceId || !userId || !deviceTopics?.length) return;

  const milestoneKey = `device_${deviceId}`;

  // Prevent double execution in Strict Mode or rapid re-renders
  if (hasProcessedMilestone.current.has(milestoneKey)) return;
  hasProcessedMilestone.current.add(milestoneKey);

  (async () => {
    const pointsRef = doc(firestore, "EssentiaPoints", userId);

    try {
      await runTransaction(firestore, async (transaction) => {
        const pointsSnap = await transaction.get(pointsRef);
        if (!pointsSnap.exists()) {
          throw new Error("Points document does not exist");
        }

        const data = pointsSnap.data();

        const dailyEP = Number(data?.dailyEP) || 0;
        const totalEP = Number(data?.totalEP) || 0;
        const hiddenPoints = Number(data?.hiddenPoints) || 0;
        const tier = data?.tier || "bronze";

        const dailyActions = data?.dailyActions || {};
        const deviceMilestones = dailyActions.device_milestones || {};
        const thisDevice = deviceMilestones[deviceId] || {};

        // Fetch base points config
        const basePointsRef = doc(firestore, "EPPoints", userId);
        const basePointsSnap = await transaction.get(basePointsRef);
        const basePointsData = basePointsSnap.data() || {};

        const points25 = Number(basePointsData?.Device25) || 10;
        const points50 = Number(basePointsData?.Device50) || 20;
        const points100 = Number(basePointsData?.Device100) || 60;

        // Calculate current progress
        const deviceDocRef = doc(firestore, "products", deviceId);
        const deviceSnap = await transaction.get(deviceDocRef);
        if (!deviceSnap.exists()) return;

        const topicsRead = deviceSnap.data().topicsRead || [];
        const userTopicsRead = topicsRead
          .filter(item => item.userId === userId)
          .map(item => item.topic);

        const totalTopics = deviceTopics.length;
        const completedCount = userTopicsRead.length;
        const progressPercent = totalTopics > 0 ? (completedCount / totalTopics) * 100 : 0;

        const hasCertificate = hasCertificateApplication;

        // Determine which milestones are newly achieved
        let pointsToAdd = 0;
        const achievedMilestones = [];

        if (progressPercent >= 25 && !thisDevice.device25) {
          pointsToAdd += points25;
          achievedMilestones.push("25%");
        }

        if (progressPercent >= 50 && !thisDevice.device50) {
          pointsToAdd += points50;
          achievedMilestones.push("50%");
        }

        if (progressPercent >= 100 && hasCertificate && !thisDevice.devicecomplete) {
          pointsToAdd += points100;
          achievedMilestones.push("100% + Certificate");
        }

        // If no new milestones, exit early
        if (pointsToAdd === 0) {
          console.log("No new device milestones achieved.");
          return;
        }

        // Apply daily cap logic
        const capReached = dailyEP >= 200;
        const pointsToVisible = capReached ? 0 : Math.min(pointsToAdd, 200 - dailyEP);

        const newDailyEP = dailyEP + pointsToVisible;
        const newTotalEP = totalEP + pointsToVisible;
        const newHiddenPoints = hiddenPoints + pointsToAdd;

        let newTier = tier;
        if (newTotalEP >= 10000) newTier = "platinum";
        else if (newTotalEP >= 4000) newTier = "gold";
        else if (newTotalEP >= 1500) newTier = "silver";

        // Build new milestones object
        const newThisDevice = { ...thisDevice };

        if (progressPercent >= 25) newThisDevice.device25 = true;
        if (progressPercent >= 50) newThisDevice.device50 = true;
        if (progressPercent >= 100 && hasCertificate) newThisDevice.devicecomplete = true;

        // Prepare history entries (one per milestone type if multiple triggered at once)
        const historyEntries = [];
        if (achievedMilestones.includes("25%")) {
          historyEntries.push({
            ep: points25,
            subtitle: "25% of device mastered",
            title: "Device Progress Milestone",
            timestamp: new Date(),
            type: "ep_earned",
          });
        }
        if (achievedMilestones.includes("50%")) {
          historyEntries.push({
            ep: points50,
            subtitle: "50% of device mastered",
            title: "Device Progress Milestone",
            timestamp: new Date(),
            type: "ep_earned",
          });
        }
        if (achievedMilestones.includes("100% + Certificate")) {
          historyEntries.push({
            ep: points100,
            subtitle: "Fully mastered device & earned certificate",
            title: "Device Mastery Complete",
            timestamp: new Date(),
            type: "ep_earned",
          });
        }

        // Final update
        transaction.update(pointsRef, {
          dailyEP: newDailyEP,
          totalEP: newTotalEP,
          hiddenPoints: newHiddenPoints,
          tier: newTier,
          lastUpdated: serverTimestamp(),

          dailyActions: {
            ...dailyActions,
            device_milestones: {
              ...deviceMilestones,
              [deviceId]: newThisDevice,
            },
          },

          // Only add history if points were awarded
          streakHistory: arrayUnion(...historyEntries),
        });

        // Toast feedback (outside transaction)
        setTimeout(() => {
          if (pointsToVisible >= 60) {
            toast.success(`+${pointsToVisible} EP! Device fully mastered & certificate earned! 🎉`);
          } else if (pointsToVisible >= 20) {
            toast.success(`+${pointsToVisible} EP! Halfway mastery achieved! Keep going! 🚀`);
          } else if (pointsToVisible > 0) {
            toast.success(`+${pointsToVisible} EP! Great progress – 25% complete! 💪`);
          } else if (capReached && pointsToAdd > 0) {
            toast.success(`Milestone achieved! (Daily cap reached – points saved for tomorrow)`);
          }
        }, 500);

        console.log(
          `Device "${deviceId}": +${pointsToVisible} visible / +${pointsToAdd} total EP for milestones: ${achievedMilestones.join(", ")}`
        );
      });
    } catch (err) {
      console.error("Device milestone transaction failed:", err);
      // Allow retry on next trigger if failed
      hasProcessedMilestone.current.delete(milestoneKey);
    }
  })();
}, [
  device,
  deviceId,
  userId,
  hasCertificateApplication,
  deviceTopics?.length, // Re-run if topics list changes
]);
  // Fetch user and course/device details
  useEffect(() => {
    const fetchUserAndCourse = async () => {
      try {
        if (!userId) {
          setCertificateError('User ID missing');
          return;
        }

        // Fetch user name and completion status
        const userDocRef = doc(firestore, "users", userId);
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          const userData = userDoc.data();
          setUserName(userData.name || '');
          // Check completedDevices and completedDevicesQuizRequired
          const isCompleted = userData.completedDevices?.includes(deviceId);
          const isQuizRequired = userData.completedDevicesQuizRequired?.includes(deviceId);
          setCompleted(isCompleted || false);
        } else {
          setUserName('Unknown');
        }

        // Fetch course or device title
        if (device) {
          const productDocRef = doc(firestore, "products", deviceId);
          const productDoc = await getDoc(productDocRef);
          if (productDoc.exists()) {
            setCourseTitle(productDoc.data().productName || 'Unknown Device');
          } else {
            setCourseTitle('Unknown Device');
            setCertificateError('Device not found');
          }
        } else if (courseId) {
          const courseDocRef = doc(firestore, "courses", courseId);
          const courseDoc = await getDoc(courseDocRef);
          if (courseDoc.exists()) {
            setCourseTitle(courseDoc.data().title || 'Unknown Course');
          } else {
            setCourseTitle('Unknown Course');
            setCertificateError('Course not found');
          }
        } else {
          setCertificateError('No device or course ID provided');
        }
      } catch (error) {
        console.error('Error fetching user or course/device data:', error);
        setCertificateError('Failed to load user or course/device data');
      }
    };

    fetchUserAndCourse();
  }, [userId, device, deviceId, courseId]);

  // Shake effect for Press Me button
  useEffect(() => {
    const interval = setInterval(() => {
      setIsShaking(true);
      const timeout = setTimeout(() => setIsShaking(false), 500);
      return () => clearTimeout(timeout);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  // Set justification style
  useEffect(() => {
    if (device) {
      setJustifyStyle('');
    } else if (topButton === 'true') {
      setJustifyStyle('start');
    } else if (topButton === 'false') {
      setJustifyStyle(Math.random() > 0.5 ? 'center' : 'start');
    }
  }, [topButton, device]);

  // Check device progress
  useEffect(() => {
    if (!device || !deviceId || !userId) return;

    const checkDeviceProgress = async () => {
      try {
        const deviceDocRef = doc(firestore, "products", deviceId);
        const deviceDoc = await getDoc(deviceDocRef);
        if (deviceDoc.exists()) {
          const deviceData = deviceDoc.data();
          const topicsRead = deviceData.topicsRead || [];
          const contentProgress = getDeviceContentProgress(topicsRead, userId);
          const previousProgress = getDeviceContentProgress(
            topicsRead,
            userId,
            deviceTopics
              .map((topic) => topic.topic)
              .filter((topic) => !isLastTopic || topic !== deviceTopic),
          );
          setCanCompleteCourse(
            isLastTopic
              ? previousProgress.isContentComplete
              : contentProgress.isContentComplete,
          );
          setIsDeviceComplete(contentProgress.isContentComplete);
        }
      } catch (error) {
        console.error('Error checking device progress:', error);
      }
    };

    checkDeviceProgress();
  }, [device, deviceId, userId, deviceTopic, isLastTopic]);

  // Check certificateApplications collection
  useEffect(() => {
    if (!device || !deviceId || !userId) return;

    const checkCertificateApplication = async () => {
      try {
        const certificateApplicationsRef = collection(firestore, "certificateApplications");
        const q = query(
          certificateApplicationsRef,
          where("userId", "==", userId),
          where("courseId", "==", deviceId)
        );
        const querySnapshot = await getDocs(q);
        setHasCertificateApplication(!querySnapshot.empty);
      } catch (error) {
        console.error('Error checking certificate applications:', error);
      }
    };

    checkCertificateApplication();
  }, [device, deviceId, userId]);

  // When Complete dialog opens, re-check quizzes + whether a certificate already exists
  useEffect(() => {
    if (!device || !deviceId || !userId || !showCompleteDialog) return;

    const checkQuizProgress = async () => {
      try {
        const synced = await syncUserDeviceCompletion(
          firestore,
          userId,
          deviceId,
        );
        const fullyDone = synced.status === "completed";
        setAllQuizzesPassed(fullyDone);
        setCompleted(fullyDone);
        setIsDeviceComplete(fullyDone);
        const firstIncomplete =
          synced.quizzes?.mcq?.failed > 0
            ? "mcq"
            : synced.quizzes?.fib?.failed > 0
              ? "fib"
              : null;
        setQuizToTake(firstIncomplete);

        const certificateApplicationsRef = collection(
          firestore,
          "certificateApplications",
        );
        const q = query(
          certificateApplicationsRef,
          where("userId", "==", userId),
          where("courseId", "==", deviceId),
        );
        const querySnapshot = await getDocs(q);
        setHasCertificateApplication(!querySnapshot.empty);
      } catch (error) {
        console.error('Error checking quiz progress:', error);
        setAllQuizzesPassed(false);
        setQuizToTake(null);
      }
    };

    checkQuizProgress();
  }, [device, deviceId, userId, showCompleteDialog]);

  // GSAP animations for complete dialog
  useEffect(() => {
    if (showCompleteDialog) {
      setIsExploding(true);
      const overlay = overlayRef.current;
      const dialog = dialogRef.current;
      if (!overlay || !dialog) return;

      gsap.set(overlay, { opacity: 0 });
      gsap.set(dialog, { opacity: 0, scale: 0.8 });

      const tl = gsap.timeline();
      tl.to(overlay, { duration: 0.3, opacity: 1, ease: "power2.out" })
        .to(dialog, { duration: 0.3, opacity: 1, scale: 1, ease: "power2.out" }, 0);
    }
  }, [showCompleteDialog]);

  // Generate certificate image
  const generateCertificateImage = async () => {
    if (!userName || !courseTitle) {
      setCertificateError('User name or course title missing');
      return;
    }

    let enterpriseName = null;
    let enterpriseLogoUrl = null;
    const isStudent = localStorage.getItem("isStudent") === "true";
    const instituteId = localStorage.getItem("instituteId");
    // Only show institute logo/name when: student, Enterprise (not Advanced), and Branded certificates toggle ON
    if (isStudent && instituteId) {
      try {
        const instituteSnap = await getDoc(doc(firestore, "Institutional", instituteId));
        if (instituteSnap.exists()) {
          const data = instituteSnap.data();
          const licenseType = (data.LicenseType || data.licenseType || "").toString();
          const isAdvanced = !licenseType.includes("Enterprise");
          if (isAdvanced) {
            enterpriseName = null;
            enterpriseLogoUrl = null;
          } else {
            const featureToggles = data.featureToggles && typeof data.featureToggles === "object" ? data.featureToggles : {};
            if (featureToggles.brandedCertificates !== true) {
              enterpriseName = null;
              enterpriseLogoUrl = null;
            } else {
              const certConfig = data.certificateConfig && typeof data.certificateConfig === "object" ? data.certificateConfig : null;
              enterpriseName = (certConfig?.enabled && certConfig?.orgName) ? certConfig.orgName : (data.organizationName || "");
              enterpriseLogoUrl = (certConfig?.enabled && certConfig?.orgLogoURL) ? certConfig.orgLogoURL : (data.organizationLogo || "");
            }
          }
        }
      } catch (e) {
        console.error("Error fetching institute for certificate:", e);
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");
    ctx.scale(2, 2);

    const img = new Image();
    img.src = deviceCertificate;
    img.onload = () => {
      try {
        ctx.drawImage(img, 0, 0, 800, 600);

        // User Name
        ctx.font = "bold 60px Shrikhand, Arial, sans-serif";
        ctx.fillStyle = "#BEF5FF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const displayName = userName.length > 14 ? userName.substring(0, 14) : userName;
        ctx.fillText(displayName, 400, 600 / 2.3);

        // Course Title
        ctx.font = "bold 24px Poppins, Arial, sans-serif";
        ctx.fillStyle = "#DB5C00";
        ctx.fillText(courseTitle, 400, 600 - 230);

        // Current Date
        ctx.font = "bold 18px Poppins, Arial, sans-serif";
        ctx.fillStyle = "white";
        ctx.fillText(
          new Date().toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
          400,
          600 - 20
        );

        // Enterprise License: overlay organization logo and name on certificate
        const drawEnterpriseOverlay = () => {
          if (enterpriseLogoUrl) {
            const logoImg = new Image();
            logoImg.crossOrigin = "anonymous";
            logoImg.onload = () => {
              ctx.drawImage(logoImg, 360, 30, 80, 80);
              if (enterpriseName) {
                ctx.font = "bold 20px Poppins, Arial, sans-serif";
                ctx.fillStyle = "#333";
                ctx.fillText(enterpriseName, 400, 130);
              }
              setCertificateImage(canvas.toDataURL("image/png", 1.0));
              setCertificateError(null);
            };
            logoImg.onerror = () => {
              if (enterpriseName) {
                ctx.font = "bold 20px Poppins, Arial, sans-serif";
                ctx.fillStyle = "#333";
                ctx.fillText(enterpriseName, 400, 130);
              }
              setCertificateImage(canvas.toDataURL("image/png", 1.0));
              setCertificateError(null);
            };
            logoImg.src = enterpriseLogoUrl;
          } else if (enterpriseName) {
            ctx.font = "bold 20px Poppins, Arial, sans-serif";
            ctx.fillStyle = "#333";
            ctx.fillText(enterpriseName, 400, 130);
            setCertificateImage(canvas.toDataURL("image/png", 1.0));
            setCertificateError(null);
          } else {
            setCertificateImage(canvas.toDataURL("image/png", 1.0));
            setCertificateError(null);
          }
        };

        if (enterpriseName || enterpriseLogoUrl) {
          drawEnterpriseOverlay();
        } else {
          setCertificateImage(canvas.toDataURL("image/png", 1.0));
          setCertificateError(null);
        }
      } catch (error) {
        console.error('Error generating certificate image:', error);
        setCertificateError('Failed to generate certificate');
      }
    };
    img.onerror = () => {
      setCertificateError('Failed to load certificate template');
    };
  };

  // Handle Save and Download
  const handleSaveAndDownload = async () => {
    if (!certificateImage || !userId || (!deviceId && !courseId) || certificateError) return;

    try {
      // Generate PDF
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "px",
        format: [800, 600],
      });
      pdf.addImage(certificateImage, "PNG", 0, 0, 800, 600);
      const pdfBlob = pdf.output("blob");
      const fileName = `${userName.replace(/[^a-zA-Z0-9]/g, '_')}_certificate.pdf`;

      // Create certificate application in Firestore
      const certificateApplicationsRef = collection(firestore, "certificateApplications");
      const certDocRef = await addDoc(certificateApplicationsRef, {
        userId,
        courseId: deviceId || courseId,
        courseTitle,
        progress: 100,
        status: "pending",
        appliedAt: new Date().toISOString(),
        isDevice: !!device,
        deviceId: deviceId || null,
      });

      // Upload PDF to Firebase Storage
      const storageRef = ref(storage, `certificates/${certDocRef.id}/${fileName}`);
      await uploadBytes(storageRef, pdfBlob);
      const downloadUrl = await getDownloadURL(storageRef);

      // Update Firestore with approved status and certificate URL
      await updateDoc(doc(firestore, "certificateApplications", certDocRef.id), {
        status: "approved",
        certificateUrl: downloadUrl,
      });

      // Update local state
      setHasCertificateApplication(true);

      // Download the PDF
      pdf.save(fileName);

      // Close certificate dialog
      setShowCertificateDialog(false);
      setCertificateImage(null);
      setCertificateError(null);

      // Navigate to /device-library
      window.scrollTo({ top: 0, behavior: 'smooth' });
      navigate('/device-library');
    } catch (error) {
      console.error("Error during save and download:", error);
      setCertificateError('Failed to save or download certificate');
    }
  };

  // Fetch topic information for dialog
  const fetchTopicInfo = async () => {
    try {
      let content = '';
      if (device && deviceId) {
        // Device mode: fetch topicInformation from products collection
        const productDocRef = doc(firestore, "products", deviceId);
        const productDoc = await getDoc(productDocRef);
        if (productDoc.exists()) {
          const productData = productDoc.data();
          content = productData.topicInformation || 'No information available';
        } else {
          content = 'Device not found';
        }
      } else if (courseId && chapterId && lessonId) {
        // Course mode: fetch topicInfo from courses collection
        const topicDocRef = doc(
          firestore,
          `courses/${courseId}/chapters/${chapterId}/chapterTopics/${lessonId}`
        );
        const topicDoc = await getDoc(topicDocRef);
        if (topicDoc.exists()) {
          const topicData = topicDoc.data();
          content = topicData.topicInfo || 'No information available';
        } else {
          content = 'Topic not found';
        }
      } else {
        content = 'No content available';
      }
      setDialogContent(content);
    } catch (error) {
      console.error('Error fetching topic information:', error);
      setDialogContent('Error loading topic information');
    }
  };

  const handleButtonClick = async () => {
    setDialogContent(null); // Reset dialog content to show spinner
    await fetchTopicInfo(); // Fetch content before opening dialog
    setIsDialogOpen(true); // Open dialog after content is fetched
  };

const handleNextClick = async () => {
  const tasteMode =
    new URLSearchParams(window.location.search).get("taste") === "device" ||
    isInTasteMode("device");

  // Taste MRI: Soft first → Later opens next free section; last section → Hard
  if (device && deviceTopic && deviceId && tasteMode && !userId) {
    const next = getNextTasteDeviceTopic(deviceTopic);
    if (next.done) {
      window.dispatchEvent(
        new CustomEvent("bme-taste-unit", {
          detail: {
            depth: "device_applications_end",
            hard: true,
            variant: "device_last_section",
          },
        }),
      );
      return;
    }
    const target = next.topic || nextTopicId;
    if (!target || !isTasteDeviceTopicFree(target)) {
      window.dispatchEvent(new CustomEvent("bme-taste-locked-tap"));
      return;
    }
    requestTasteSoftThenNavigate(
      `/device-details/${design}/${deviceId}/${target}/device?taste=device`,
      {
        depth: `device_${target}`,
        variant: "device_section",
      },
    );
    return;
  }

  if (device && nextTopicId && deviceTopic && deviceId && userId) {
    try {
      const deviceDocRef = doc(firestore, "products", deviceId);
      const userDocRef = doc(firestore, "users", userId);
      const pointsRef = doc(firestore, "EssentiaPoints", userId);

      const deviceDoc = await getDoc(deviceDocRef);
      const deviceData = deviceDoc.data();
      const topicsRead = deviceData.topicsRead || [];

      // Check if current topic was already read by this user
      const wasAlreadyRead = topicsRead.some(
        (item) => item.topic === deviceTopic && item.userId === userId
      );

      // Mark current topic as read
      await updateDoc(deviceDocRef, {
        topicsRead: arrayUnion({
          topic: deviceTopic,
          userId,
          timestamp: new Date(),
        }),
      });

      // For devices, when going to the next topic, force the current topic's fake scroll progress to 100%
      try {
        const storageKey = `deviceScroll_${deviceId}_${deviceTopic}`;
        window.localStorage.setItem(storageKey, "100");
      } catch (e) {
        console.error("Error setting device scroll to 100% on Next:", e);
      }

      await updateDoc(userDocRef, {
        activeDevices: arrayUnion(deviceId),
      });

      // === Award +5 EP only if this section was NOT already read ===
   // === Award +5 EP only if this section was NOT already read ===
if (!wasAlreadyRead) {
  try {
    await runTransaction(firestore, async (transaction) => {
      const pointsRefTrans = doc(firestore, "EssentiaPoints", userId);
      const pointsSnap = await transaction.get(pointsRefTrans);

      if (!pointsSnap.exists()) {
        console.warn("Points document does not exist");
        return;
      }

      const data = pointsSnap.data();
      const dailyEP = Number(data?.dailyEP) || 0;
      const totalEP = Number(data?.totalEP) || 0;
      const hiddenPoints = Number(data?.hiddenPoints) || 0;
      const tier = data?.tier || "bronze";

      const dailyActions = data?.dailyActions || {};
      let count = Number(dailyActions.device_section_study_count) || 0;
      const isCapped = dailyActions.device_section_study === true;

      // Skip if already reached 2 sections today
      if (isCapped || count >= 2) {
        console.log("Device section reward skipped: daily limit (2) reached");
        return;
      }

      // Get base points for section study
      const basePointsRef = doc(firestore, "EPPoints", userId);
      const basePointsSnap = await transaction.get(basePointsRef);
      const basePointsData = basePointsSnap.data() || {};
      const basePoints = Number(basePointsData?.DeviceStudy) || 5;

      // Daily EP cap (200)
      const capReached = dailyEP >= 200;
      const pointsToVisible = capReached ? 0 : Math.min(basePoints, 200 - dailyEP);

      const newDailyEP = dailyEP + pointsToVisible;
      const newTotalEP = totalEP + pointsToVisible;
      const newHiddenPoints = hiddenPoints + basePoints;
      const newCount = count + 1;
      const newIsCapped = newCount >= 2;

      let newTier = tier;
      if (newTotalEP >= 10000) newTier = "platinum";
      else if (newTotalEP >= 4000) newTier = "gold";
      else if (newTotalEP >= 1500) newTier = "silver";

      // Perform the update
      transaction.update(pointsRefTrans, {
        dailyEP: newDailyEP,
        totalEP: newTotalEP,
        hiddenPoints: newHiddenPoints,
        tier: newTier,
        lastUpdated: serverTimestamp(),
        "dailyActions.device_section_study_count": newCount,
        "dailyActions.device_section_study": newIsCapped,
        streakHistory: arrayUnion({
          ep: basePoints,
          subtitle: "You completed a device section",
          timestamp: new Date(),
          title: "Completed a Device Section",
          type: "ep_earned",
        }),
      });

      // === LOGGING AND TOAST MUST BE INSIDE TRANSACTION TO USE pointsToVisible ===
      console.log(
        `+${pointsToVisible > 0 ? pointsToVisible : basePoints + " (hidden)"} EP awarded for device section (${newCount}/2)`
      );

      // Optional: trigger toast from outside using setTimeout (safe)
      setTimeout(() => {
        if (pointsToVisible > 0) {
          toast.success(`+${pointsToVisible} EP! Great job studying a device section 🚀`);
        } else if (capReached) {
          toast.info(`Device section completed! (Daily EP cap reached – points saved for tomorrow)`);
        }
      }, 500);
    });
  } catch (rewardError) {
    console.error("Error awarding device section points:", rewardError);
  }
}

      // Track device section completion for deviceSlides reward
      try {
        const pointsRefForSlides = doc(firestore, "EssentiaPoints", userId);
        const pointsSnapForSlides = await getDoc(pointsRefForSlides);

        if (pointsSnapForSlides.exists()) {
          const pointsData = pointsSnapForSlides.data();
          const dailyActions = pointsData?.dailyActions || {};
          const todayDeviceSections = dailyActions.todayDeviceSections || [];
          const deviceSlidesCount = dailyActions.deviceSlidesCount || 0;
          const deviceSlidesRewarded = dailyActions.deviceSlidesRewarded || [];
          const deviceSlides = dailyActions.deviceSlides || false;

          // Create unique section identifier: deviceId_topic
          const sectionIdentifier = `${deviceId}_${deviceTopic}`;

          // Check if this section is already tracked
          if (!todayDeviceSections.includes(sectionIdentifier)) {
            // Add this section to today's device sections
            const updatedTodayDeviceSections = [...todayDeviceSections, sectionIdentifier];

            // Count unique sections for this device
            const deviceSections = updatedTodayDeviceSections.filter(section =>
              section.startsWith(`${deviceId}_`)
            );
            const uniqueDeviceSections = [...new Set(deviceSections)];
            const deviceSectionCount = uniqueDeviceSections.length;

            // Update EssentiaPoints document
            const updateData = {
              "dailyActions.todayDeviceSections": updatedTodayDeviceSections,
              lastUpdated: serverTimestamp(),
            };

            // Check if this device just reached 10 sections
            const justReached10 = deviceSectionCount === 10;
            const isDeviceRewarded = deviceSlidesRewarded.includes(deviceId);

            if (justReached10) {
              // Increment deviceSlidesCount
              const newDeviceSlidesCount = deviceSlidesCount + 1;
              updateData["dailyActions.deviceSlidesCount"] = newDeviceSlidesCount;

              // If deviceSlides is not true and this device hasn't been rewarded, give points
              if (!deviceSlides && !isDeviceRewarded) {
                const dailyEP = Number(pointsData?.dailyEP) || 0;
                const totalEP = Number(pointsData?.totalEP) || 0;
                const hiddenPoints = Number(pointsData?.hiddenPoints) || 0;
                const tier = pointsData?.tier || "bronze";

                const basePointsRef = doc(firestore, "EPPoints", userId);
                const basePointsSnap = await getDoc(basePointsRef);
                const basePointsData = basePointsSnap.data();
                const basePoints = Number(basePointsData?.deviceSlide) || 10;

                const capReached = dailyEP >= 200;

                let pointsToVisible = 0;
                if (!capReached) {
                  pointsToVisible = Math.min(basePoints, 200 - dailyEP);
                }

                const newDailyEP = dailyEP + pointsToVisible;
                const newTotalEP = totalEP + pointsToVisible;
                const newHiddenPoints = hiddenPoints + basePoints;

                // Update tier
                let newTier = tier;
                if (newTotalEP >= 10000) newTier = "platinum";
                else if (newTotalEP >= 4000) newTier = "gold";
                else if (newTotalEP >= 1500) newTier = "silver";

                updateData.dailyEP = newDailyEP;
                updateData.totalEP = newTotalEP;
                updateData.hiddenPoints = newHiddenPoints;
                updateData.tier = newTier;
                updateData.streakHistory = arrayUnion({
                  ep: basePoints,
                  subtitle: "You completed 10 sections of a device",
                  timestamp: new Date(),
                  title: "Completed 10 Device Sections",
                  type: "ep_earned"
                });

                // Mark this device as rewarded
                updateData["dailyActions.deviceSlidesRewarded"] = [...deviceSlidesRewarded, deviceId];

                if (capReached) {
                  console.log(`+${basePoints} EP earned (hidden only - cap reached) for completing 10 sections of device: ${deviceId}`);
                } else {
                  console.log(`+${pointsToVisible} EP awarded for completing 10 sections of device: ${deviceId}`);
                  // toast.success(`+${pointsToVisible} EP! Completed 10 device sections!`);
                }
              }

              // If count reaches 2, set deviceSlides: true
              if (newDeviceSlidesCount >= 2 && !deviceSlides) {
                updateData["dailyActions.deviceSlides"] = true;
                console.log(`Device slides unlocked! Completed 10 sections in ${newDeviceSlidesCount} devices`);
              }

              console.log(`Device ${deviceId} reached 10 sections. Total devices with 10 sections: ${newDeviceSlidesCount}`);
            }

            await updateDoc(pointsRefForSlides, updateData);
            console.log(`Device section tracked: ${sectionIdentifier}. Device sections count: ${deviceSectionCount}`);
          }
        }
      } catch (error) {
        console.error("Error tracking device section completion for deviceSlides:", error);
        // Don't block the main flow if this fails
      }

      // Check if all topics are now read
      const updatedDeviceDoc = await getDoc(deviceDocRef);
      const updatedDeviceData = updatedDeviceDoc.data();
      const updatedTopicsRead = updatedDeviceData.topicsRead || [];
      const contentProgress = getDeviceContentProgress(updatedTopicsRead, userId);
      if (contentProgress.isContentComplete) {
        const synced = await syncUserDeviceCompletion(firestore, userId, deviceId);
        setIsDeviceComplete(synced.status === "completed");
        setHasCertificateApplication((prev) => prev);
        if (synced.status === "certificate_pending") {
          setAllQuizzesPassed(false);
        }
        if (synced.status === "completed") {
          setAllQuizzesPassed(true);
        }

        // === SAFE: Award +30 EP Device Milestone ONLY ONCE ===
       try {
  await runTransaction(firestore, async (transaction) => {
    const pointsRefTrans = doc(firestore, "EssentiaPoints", userId);

    const pointsSnap = await transaction.get(pointsRefTrans);
    if (!pointsSnap.exists()) {
      console.warn("Points document missing during milestone award.");
      return;
    }

    const data = pointsSnap.data();

    // Daily tracking fields
    const dailyEP = Number(data?.dailyEP) || 0;
    const totalEP = Number(data?.totalEP) || 0;
    const hiddenPoints = Number(data?.hiddenPoints) || 0;
    const tier = data?.tier || "bronze";

    // New field to track last device milestone claim date (store as string 'YYYY-MM-DD' in UTC)
    const lastDeviceMilestoneDate = data?.lastDeviceMilestoneDate || null;

    // Get today's date in UTC (YYYY-MM-DD format)
    const todayUTC = new Date().toISOString().slice(0, 10); // e.g., "2025-12-23"

    // Check if already claimed today
    if (lastDeviceMilestoneDate === todayUTC) {
      console.log("Device milestone already claimed today. Skipping +30 EP.");
      return;
    }

    // Award points only once per day
    const basePointsRef = doc(firestore, "EPPoints", userId);
    const basePointsSnap = await transaction.get(basePointsRef);
    const basePointsData = basePointsSnap.data() || {};
    const milestonePoints = Number(basePointsData?.DeviceStudy) || 30;

    const capReached = dailyEP >= 200;
    const pointsToVisible = capReached ? 0 : Math.min(milestonePoints, 200 - dailyEP);

    const newDailyEP = dailyEP + pointsToVisible;
    const newTotalEP = totalEP + pointsToVisible;
    const newHiddenPoints = hiddenPoints + milestonePoints;

    let newTier = tier;
    if (newTotalEP >= 10000) newTier = "platinum";
    else if (newTotalEP >= 4000) newTier = "gold";
    else if (newTotalEP >= 1500) newTier = "silver";

    // Update points document
    transaction.update(pointsRefTrans, {
      dailyEP: newDailyEP,
      totalEP: newTotalEP,
      hiddenPoints: newHiddenPoints,
      tier: newTier,
      lastUpdated: serverTimestamp(),
      lastDeviceMilestoneDate: todayUTC, // Mark today as claimed

      // Only add to streakHistory once per day
      streakHistory: arrayUnion({
        ep: milestonePoints,
        subtitle: "You completed a device milestone",
        timestamp: new Date(),
        title: "Completed a Device Milestone",
        type: "ep_earned",
      }),
    });

    console.log(
      `+${pointsToVisible > 0 ? pointsToVisible : milestonePoints + " (hidden)"} EP awarded for daily device milestone!`
    );
  });
} catch (milestoneError) {
  console.error("Error awarding daily device milestone:", milestoneError);
}
      }

      // Navigate to next topic
      window.scrollTo({ top: 0, behavior: 'smooth' });
      navigate(`/device-details/${design}/${deviceId}/${nextTopicId}/device`);
    } catch (error) {
      console.error("Error in handleNextClick:", error);
      // Still navigate even if error
      window.scrollTo({ top: 0, behavior: 'smooth' });
      navigate(`/device-details/${design}/${deviceId}/${nextTopicId}/device`);
    }
  }
};

  const handleCompleteCourse = async () => {
    if (device && deviceTopic && deviceId && userId && canCompleteCourse) {
      try {
        const deviceDocRef = doc(firestore, "products", deviceId);
        const userDocRef = doc(firestore, "users", userId);
        const deviceDoc = await getDoc(deviceDocRef);
        const deviceData = deviceDoc.data();
        const topicsRead = deviceData.topicsRead || [];

        // Check if the current topic is already in topicsRead
        const isTopicRead = topicsRead.some(
          (item) => item.topic === deviceTopic && item.userId === userId
        );

        // Add current topic to topicsRead if not already present
        if (!isTopicRead) {
          await updateDoc(deviceDocRef, {
            topicsRead: arrayUnion({
              topic: deviceTopic,
              userId,
              timestamp: new Date(),
            }),
          });
          await updateDoc(userDocRef, {
            activeDevices: arrayUnion(deviceId),
          });
        }

        const updatedDeviceDoc = await getDoc(deviceDocRef);
        const updatedDeviceData = updatedDeviceDoc.data();
        const updatedTopicsRead = updatedDeviceData.topicsRead || [];
        const contentProgress = getDeviceContentProgress(
          updatedTopicsRead,
          userId,
        );
        if (!contentProgress.isContentComplete) {
          setCanCompleteCourse(false);
          return;
        }

        const synced = await syncUserDeviceCompletion(
          firestore,
          userId,
          deviceId,
        );
        setIsDeviceComplete(synced.status === "completed");
        setAllQuizzesPassed(synced.status === "completed");
        setCompleted(synced.status === "completed");

        // Show completion dialog
        setShowCompleteDialog(true);
      } catch (error) {
        console.error("Error in handleCompleteCourse:", error);
        setShowCompleteDialog(true); // Show dialog even if there's an error
      }
    }
  };

  const handleUnlockCertificate = async () => {
    if (!userId) {
      setCertificateError('User not logged in');
      return;
    }

    try {
      const synced = await syncUserDeviceCompletion(
        firestore,
        userId,
        deviceId,
      );
      if (synced.status !== "completed") {
        setAllQuizzesPassed(false);
        setCertificateError(
          "Finish every section and score at least 70% on both quizzes first.",
        );
        return;
      }
      setShowCompleteDialog(false);
      setIsExploding(false);
      setShowCertificateDialog(true);
      generateCertificateImage();
    } catch (error) {
      console.error('Error marking device as completed:', error);
      setCertificateError('Failed to unlock certificate');
    }
  };

  const handleTakeQuiz = async () => {
    if (!courseTitle) return;

    try {
      const courseName = encodeURIComponent(courseTitle.replace(/\s+/g, "-").toLowerCase());
      navigate(`/quiz/${deviceId}/${courseName}/device`);
    } catch (error) {
      console.error('Error navigating to quiz:', error);
    }
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setDialogContent(null);
  };

  const handleCloseCertificateDialog = () => {
    setShowCertificateDialog(false);
    setCertificateImage(null);
    setCertificateError(null);
  };

  const handleReturnDashboard = () => {
    navigate('/userDashboard');
  };

  const handleCloseDialogBox = () => {
    setShowCompleteDialog(false);
  };

  const handleCloseCompleteDialog = () => {
    const overlay = overlayRef.current;
    const dialog = dialogRef.current;
    if (!overlay || !dialog) return;

    const tl = gsap.timeline();
    tl.to(dialog, { duration: 0.3, scale: 0.8, opacity: 0, ease: "power2.in" })
      .to(overlay, { duration: 0.3, opacity: 0, ease: "power2.in" }, 0)
      .eventCallback("onComplete", () => {
        navigate("/device-library");
        setShowCompleteDialog(false);
        setIsExploding(false);
      });
  };

  return (
    <div className={`nextPageCompMain ${justifyStyle}`}>
      <button
        className={`paginationClickMe ${isShaking ? 'shake' : ''}`}
        onClick={handleButtonClick}
      >
        Did you Know <span>?</span>
      </button>
      {device && isLastTopic && canCompleteCourse ? (
        <button
          className="paginationClickMe"
          onClick={handleCompleteCourse}
          style={{ marginRight: '70px' }}
        >
          Complete Device
        </button>
      ) : device && nextTopicId ? (
        <button
          className="paginationClickMe"
          onClick={handleNextClick}
          style={{ marginRight: '70px' }}
        >
          Next
        </button>
      ) : null}
      <DialogBox
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        content={dialogContent}
      />
      {showCompleteDialog && (
        <div className="customDialogOverlay" ref={overlayRef}>
          {isExploding && <ConfettiExplosion />}
          <div className="customDialog" ref={dialogRef}>
            <div className="congratsCrossIcon" onClick={handleCloseDialogBox}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="red"
              >
                <path d="M18.36 5.64a1 1 0 0 0-1.41 0L12 10.59 7.05 5.64a1 1 0 0 0-1.41 1.41L10.59 12l-4.95 4.95a1 1 0 1 0 1.41 1.41L12 13.41l4.95 4.95a1 1 0 1 0 1.41-1.41L13.41 12l4.95-4.95a1 1 0 0 0 0-1.41z" />
              </svg>
            </div>
            <img src={completedss} alt="Completed" />
            <div className="congratsDilogHeading">
              <h2>
                One Device Down. Limitless Mastery Ahead<span>!</span>
              </h2>
            </div>
            <div className="congratsDilogText">
              <p style={{ textAlign: 'left' }}>
                You've just mastered one of the most advanced medical technologies in the world. This doesn't just set you apart, it places you among the top biomedical professionals who go beyond operation to truly understand how these devices work, why they matter, and where they're headed.
              </p>
              <p style={{ textAlign: "left" }}>
                This is more than a milestone, it's another sharpened edge in the toolkit that will define your career.
              </p>
              {!allQuizzesPassed && (
                <p style={{ textAlign: "left", fontWeight: 'bolder', color: '#DB5C00', fontSize: '18px' }}>
                  Final step! Complete the quizzes to earn your official BMEssentia certificate.
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: '25px' }}>
              <button
                onClick={handleReturnDashboard}
                className="congratsContinueButton"
              >
                Return to Dashboard
              </button>
              <button
                onClick={handleCloseCompleteDialog}
                className="congratsContinueButton"
              >
                Explore More Devices
              </button>
              {hasCertificateApplication ? (
                <p>Certificate already generated</p>
              ) : allQuizzesPassed ? (
                <button
                  onClick={handleUnlockCertificate}
                  className="congratsContinueButton"
                >
                  Unlock My Certificate
                </button>
              ) : (
                <button
                  onClick={handleTakeQuiz}
                  className="congratsContinueButton"
                >
                  Start Quizzes
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <Dialog
        open={showCertificateDialog}
        onClose={handleCloseCertificateDialog}
        maxWidth="md"
        fullWidth
        PaperProps={{
          style: {
            borderRadius: '12px',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)',
            backgroundColor: '#f9fafb',
          },
        }}
      >
        <DialogTitle
          style={{
            backgroundColor: '#FFFFFF',
            color: 'black',
            fontWeight: '600',
            padding: '16px 24px',
            borderTopLeftRadius: '12px',
            borderTopRightRadius: '12px',
            fontFamily: 'Poppins, Arial, sans-serif',
            borderBottom: '1px solid #e5e7eb',
          }}
        >
          Certificate Preview
        </DialogTitle>
        <DialogContent
          style={{
            padding: '24px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          {certificateError ? (
            <p style={{ fontFamily: 'Poppins, Arial, sans-serif', color: '#dc3545', fontSize: '16px' }}>
              {certificateError}
            </p>
          ) : certificateImage ? (
            <img
              src={certificateImage}
              alt="Certificate Preview"
              style={{
                maxWidth: '100%',
                height: '70vh',
                maxHeight: '500px',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
              }}
            />
          ) : (
            <p style={{ fontFamily: 'Poppins, Arial, sans-serif', color: '#666', fontSize: '16px' }}>
              Generating certificate...
            </p>
          )}
        </DialogContent>
        <DialogActions
          style={{
            padding: '16px 24px',
            borderTop: '1px solid #e5e7eb',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <Button
            onClick={handleCloseCertificateDialog}
            style={{
              backgroundColor: 'red',
              color: 'white',
              padding: '8px 16px',
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: '500',
              fontFamily: 'Poppins, Arial, sans-serif',
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSaveAndDownload}
            disabled={!certificateImage || !!certificateError}
            style={{
              backgroundColor: certificateImage && !certificateError ? '#28a745' : '#cccccc',
              color: 'white',
              padding: '8px 16px',
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: '500',
              fontFamily: 'Poppins, Arial, sans-serif',
            }}
          >
            Save & Download
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}