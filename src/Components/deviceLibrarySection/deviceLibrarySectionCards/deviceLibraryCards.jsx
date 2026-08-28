import "./deviceLibraryCards.css";
import "../../StackChooseModal/stackChooseModal.css";
import DraggableStackChooseModal from "../../StackChooseModal/DraggableStackChooseModal";
import { useEffect, useRef, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  query,
  where,
} from "firebase/firestore";
import DeviceLibraryTabs from "../deviceLibraryTabs/deviceLibraryTabs";
import SearchBar from "../../CourseSectionPage/courseSearchComp/courseSearchBar";
import { useNavigate } from "react-router-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { firestore, storage } from "../../../firebase";
import ProductTour from "../../../customComponents/ProductTour/ProductTour";
import BlurUpImage from "../../../customComponents/BlurUpImage/BlurUpImage";
import { useUserPrebuildStack } from "../../../hooks/useUserPrebuildStack";
import { useFreeTrialStackConfig } from "../../../hooks/useFreeTrialStackConfig";
import { useApprovedInstitutional } from "../../../hooks/useApprovedInstitutional";
import { useInstitutionalAccessOption } from "../../../hooks/useInstitutionalAccessOption";
import { useBulkUserAccess } from "../../../hooks/useBulkUserAccess";
import { useSeatStudentContentLock } from "../../../hooks/useSeatStudentContentLock";
import { useTutorEnrolledSubjects } from "../../../hooks/useTutorEnrolledSubjects";
import { prioritizeBulkDevices, resolveContentSubscriptionStatus } from "../../../utils/bulkAccessUtils";
import { shouldBlockContentOpenForTrialUpsell } from "../../../utils/freeTrialUpsell";
import { getTasteEntryPath } from "../../../utils/tasteSystem";
import { repairUserDeviceCompletionFlags } from "../../../utils/deviceCompletion";
import { unlockAndSaveDeviceCertificate, downloadCertificatePdf } from "../../../utils/unlockDeviceCertificate";
import TruncatedHoverText from "../../../customComponents/TruncatedHoverText/TruncatedHoverText";
import {
  exitStackOnboarding,
  getStackChooseNavigateOpts,
  isSacredStackOnboardingPlan,
  loadStackChooseSelections,
  saveStackChooseSelections,
  setStackChooseWizardStep,
} from "../../../utils/stackOnboarding";
import { openLockedItemUpsellIfNeeded } from "../../../utils/lockedItemUpsell";
import {
  FREE_TRIAL_ACCESSIBLE_DEVICES,
  isTitleInFreeTrialList,
} from "../../../utils/freeTrialContent";
import {
  CATALOG_PAGE_SIZE,
  fetchCatalogAllPaged,
  readCatalogCache,
  writeCatalogCache,
  useCatalogVisibleWindow,
} from "../../../utils/catalogInfiniteScroll";
import "../../../utils/catalogInfiniteScroll.css";
import pin from "../../../assets/pin.webp";

gsap.registerPlugin(ScrollTrigger);

// Devices accessible during free trial (canonical shared allowlist)
const freeTrialAccessibleDevices = FREE_TRIAL_ACCESSIBLE_DEVICES;

// Map common device name variations to deviceOrder names
const deviceNameMapping = {
  ct: "COMPUTED TOMOGRAPHY",
  "ct scanner": "COMPUTED TOMOGRAPHY",
  "computed tomography (ct)": "COMPUTED TOMOGRAPHY",
  mri: "MAGNETIC RESONANCE IMAGING",
  "mri scanner": "MAGNETIC RESONANCE IMAGING",
  "magnetic resonance imaging (mri)": "MAGNETIC RESONANCE IMAGING",
  pet: "PET SCANNER",
  "pet scan": "PET SCANNER",
  spect: "SPECT SCANNER",
  "spect scan": "SPECT SCANNER",
  pem: "POSITRON EMISSION MAMMOGRAPHY (PEM) SCANNER",
  "pem scanner": "POSITRON EMISSION MAMMOGRAPHY (PEM) SCANNER",
  ecmo: "ECMO MACHINE",
  "extracorporeal membrane oxygenation": "ECMO MACHINE",
  iabp: "INTRA AORTIC BALLOON PUMP (IABP)",
  "intra-aortic balloon pump": "INTRA AORTIC BALLOON PUMP (IABP)",
  tee: "TRANSESOPHAGEAL ECHOCARDIOGRAPHY (TEE) PROBE",
  "tee probe": "TRANSESOPHAGEAL ECHOCARDIOGRAPHY (TEE) PROBE",
  ivus: "INTRAVASCULAR ULTRASOUND (IVUS) SYSTEM",
  ionm: "INTRAOPERATIVE NEUROPHYSIOLOGICAL MONITORING (IONM) SYSTEM",
  pcnl: "PERCUTANEOUS NEPHROLITHOTOMY (PCNL) SYSTEM",
  vns: "VAGUS NERVE STIMULATOR (VNS)",
  "csf shunt": "CEREBROSPINAL FLUID (CSF) SHUNT SYSTEM",
  "csf shunt system": "CEREBROSPINAL FLUID (CSF) SHUNT SYSTEM",
  dexa: "DUAL-ENERGY X-RAY ABSORPTIOMETRY (DEXA) SCANNER",
  "dexa scanner": "DUAL-ENERGY X-RAY ABSORPTIOMETRY (DEXA) SCANNER",
  "x-ray": "CONVENTIONAL X-RAY",
  "conventional xray": "CONVENTIONAL X-RAY",
  ekg: "ECG",
  electrocardiogram: "ECG",
  eeg: "EEG",
  electroencephalogram: "EEG",
  emg: "EMG",
  electromyography: "EMG",
  "tens unit": "TENS",
  "transcutaneous electrical nerve stimulation": "TENS",
  "surgical robot": "SURGICAL ROBOTS",
  "cardiopulmonary bypass": "CARDIOPULMONARY BYPASS MACHINE",
  ventilator: "MECHANICAL VENTILATORS",
  anesthesia: "ANESTHESIA MACHINE",
  defibrillator: "DEFIBRILLATORS AND THEIR VARIOUS TYPES",
  pacemaker: "CARDIAC PACEMAKER",
  "cochlear implant": "COCHLEAR IMPLANTS",
  "insulin pump device": "INSULIN PUMP",
  "orthopedic implant": "ORTHOPEDIC IMPLANTS",
  "prosthetic limb": "PROSTHETIC LIMBS",
  "cranial drill": "CRANIAL DRILL SYSTEM",
  vitrectomy: "VITRECTOMY MACHINE",
  endoscope: "ENDOSCOPES",
  colonoscopy: "COLONOSCOPE",
  "ultrasound machine": "ULTRASOUND",
  "cardiac monitoring": "CARDIAC MONITOR",
  holter: "HOLTER MONITOR",
  "fetal monitoring": "FETAL MONITOR",
  incubator: "INFANT INCUBATOR",
  "pulse oximetry": "PULSE OXIMETER",
  spirometry: "SPIROMETER",
  "blood pressure": "BLOOD PRESSURE MONITOR",
  "glucose meter": "GLUCOMETER",
  "infusion pump": "INFUSION PUMPS",
  phototherapy: "PHOTOTHERAPY UNIT",
  nebluizer: "NEBULIZER",
  laryngoscopy: "LARYNGOSCOPE",
  ophthalmoscopy: "OPHTHALMOSCOPE",
  otoscopy: "OTOSCOPE",
  dermatoscopy: "DERMATOSCOPE",
  stethoscopy: "STETHOSCOPE",
  thermometry: "THERMOMETER",
  centrifugation: "CENTRIFUGE",
  "hearing aid": "AUDITORY AMPLIFIERS",
  "transcutaneous electrical nerve stimulator (tens)": "TENS",
  "electrocardiogram (ecg or ekg) machine": "ECG",
  "ultrasound (sonar) machine": "ULTRASOUND",
  "conventional xray machines and technology": "CONVENTIONAL X-RAY",
  nebłuizer: "NEBULIZER",
  sthethoscopes: "STETHOSCOPE",
  "dermato scope": "DERMATOSCOPE",
  "magnet controlled capsule endoscopy (mcce)":
    "MAGNET CONTROLLED CAPSULE ENDOSCOPY (MCCE)",
  "ecmo machine": "ECMO MACHINE",
  "defibrillators and their various types":
    "DEFIBRILLATORS AND THEIR VARIOUS TYPES",
  "dual energy x-ray absorptiometry (dexa) scanner":
    "DUAL-ENERGY X-RAY ABSORPTIOMETRY (DEXA) SCANNER",
  "bone densitomer": "BONE DENSITOMETER",
  "eeg (electroencephalogram) machine": "EEG",
  "the anesthesia machine": "ANESTHESIA MACHINE",
  "hemodialysis machine and peritoneal dialysis machine": "HEMODIALYSIS",
  "transcranial doppler ultrasound (tcd)": "TRANSCRANIAL DOPPLER ULTRASOUND",
  "emg (electromyography) machine": "EMG",
};

/** Normalize any device name (from stack or product) to canonical form for matching and sorting. */
function getCanonicalDeviceName(name) {
  if (!name || typeof name !== "string") return "";
  const key = name.toLowerCase().trim();
  return deviceNameMapping[key] || name.trim().toUpperCase();
}

/** True when device is on the free-trial starter allowlist (loose / canonical match). */
function isFreeTrialAccessibleDeviceName(deviceName) {
  if (!deviceName) return false;
  const canonical = getCanonicalDeviceName(deviceName);
  return freeTrialAccessibleDevices.some((d) => {
    const allowCanonical = getCanonicalDeviceName(d);
    return (
      allowCanonical === canonical || isTitleInFreeTrialList(deviceName, [d])
    );
  });
}

export default function DeviceLibraryCards({
  fromStackChoose = false,
  stackId: stackIdProp = null,
}) {
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [completedDevices, setCompletedDevices] = useState([]);
  const [completedDevicesQuizRequired, setCompletedDevicesQuizRequired] =
    useState([]);
  const [activeDevices, setActiveDevices] = useState([]);
  const [showQuizDialog, setShowQuizDialog] = useState(false);
  const [showCertificateUnlockDialog, setShowCertificateUnlockDialog] =
    useState(false);
  const [certificateUnlockLoading, setCertificateUnlockLoading] =
    useState(false);
  const [certificatePreview, setCertificatePreview] = useState(null);
  const [devicesMissingCertificate, setDevicesMissingCertificate] = useState(
    [],
  );
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [activeFilterTab, setActiveFilterTab] = useState("All");
  const [selectedStackDevices, setSelectedStackDevices] = useState([]);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [isFreeTrialActive, setIsFreeTrialActive] = useState(false);
  const [dialogType, setDialogType] = useState(""); // Added for dialog handling
  const [showDialog, setShowDialog] = useState(false); // Added for dialog handling
  const [isLoading, setIsLoading] = useState(true);
  const [showTour, setShowTour] = useState(false);
  const cardRefs = useRef([]);
  const navigate = useNavigate();
  const userId = localStorage.getItem("uid");
  const { stackData, subscriptionPlan, isCustomStack } = useUserPrebuildStack();
  useFreeTrialStackConfig();
  const isYearlyStackChoose = fromStackChoose && subscriptionPlan === "yearly";
  const { isApprovedInstitutional } = useApprovedInstitutional();
  const { isInstitutionalUser, accessOption } = useInstitutionalAccessOption();
  const { checkDeviceAccess, hasLimitedAccess, bulkAccessConfig } =
    useBulkUserAccess();
  const {
    applySeatCatalogItemLock,
    isDeviceAllowed: isSeatDeviceAllowed,
  } = useSeatStudentContentLock();
  const { isTutorSubjectByName, isTutorSubjectById } = useTutorEnrolledSubjects();
  const effectiveSubscriptionStatus = applySeatCatalogItemLock
    ? "none"
    : isApprovedInstitutional
      ? "active"
      : subscriptionStatus;
  // Stack-based lock: institutional = prebuild/scratch only; individual = any stack except yearly custom (yearly custom = arrange only, no lock).
  const useStackBasedLock =
    stackData &&
    stackData.devices?.length > 0 &&
    (isInstitutionalUser
      ? accessOption !== "full_platform" &&
        accessOption !== "device_focused" &&
        accessOption !== "course_focused" &&
        accessOption !== "bmessentials_focused"
      : subscriptionPlan !== "yearly" || !isCustomStack);
  const canShowYearlyFocusBadge =
    !fromStackChoose &&
    subscriptionPlan === "yearly" &&
    effectiveSubscriptionStatus === "active" &&
    !useStackBasedLock;

  const tourSteps = [
    {
      // selector: '.deviceSearchBar',
      title:
        "Here’s the Device Library — your encyclopedia of biomedical technology.",
      description: "",
      completePage: true,
      scrollPrecentage: 0,
    },
    {
      selector: ".deviceLibraryTabsNEWWWWW",
      title: "",
      description:
        "Use the filters to explore devices by priority of necessity, complexity, or specialty areas like radiology, orthopedics, cardiology, and much more…",
      position: "bottom",
    },
    {
      selector: ".deviceSearchBar .searchBar",
      title:
        "The search bar lets you jump straight to a device, like ‘Pacemaker’ or ‘CT Scanner’.",
      description: "",
      position: "top",
    },
    {
      selector: ".deviceSecCardMain:first-child",
      title: "",
      description:
        "Click on any Device card to open a detailed 13 section page from which you can choose any area of the device to explore, such as Features, operations and so on…",
      position: "top",
    },
  ];

  // Function to mark the device library tour as completed in Firestore
  const markTourCompleted = async () => {
    if (!userId) {
      console.error("No user ID found when marking tour completed");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userId);
      await setDoc(
        userTutorialDocRef,
        { DeviceLibrary: true },
        { merge: true },
      );
      console.log("DeviceLibrary tour marked as completed in userTutorials");
      setShowTour(false);
    } catch (error) {
      console.error("Error marking device library tour as completed:", error);
    }
  };

  // Function to set DeviceLibrary to true when tour starts
  const markTourStarted = async () => {
    if (!userId) {
      console.error("No user ID found when marking tour started");
      return;
    }

    try {
      const userTutorialDocRef = doc(firestore, "userTutorials", userId);
      await setDoc(
        userTutorialDocRef,
        { DeviceLibrary: true },
        { merge: true },
      );
      console.log("DeviceLibrary field set to true when tour started");
    } catch (error) {
      console.error("Error setting DeviceLibrary to true:", error);
    }
  };

  // Check tour status from userTutorials collection
  useEffect(() => {
    console.log("Checking tour status for user:", userId);
    const checkTourStatus = async () => {
      if (!userId) {
        console.warn("No user ID found, disabling tour");
        setShowTour(false);
        return;
      }

      try {
        const userTutorialDocRef = doc(firestore, "userTutorials", userId);
        const userTutorialDocSnap = await getDoc(userTutorialDocRef);

        if (userTutorialDocSnap.exists()) {
          const tutorialData = userTutorialDocSnap.data();
          console.log("userTutorials document data:", tutorialData);
          setShowTour(!tutorialData.DeviceLibrary);
          console.log("Show tour set to:", !tutorialData.DeviceLibrary);
        } else {
          console.warn("userTutorials document not found for user:", userId);
          setShowTour(true);
          console.log("Show tour set to true (no document found)");
        }
      } catch (error) {
        console.error("Error checking tour status:", error);
        setShowTour(true);
        console.log("Show tour set to true due to error");
      }
    };

    checkTourStatus();
  }, [userId]);

  // Handle tour start
  useEffect(() => {
    if (showTour) {
      console.log("Tour is starting for user:", userId);
      markTourStarted();
    } else {
      console.log("Tour is not shown for user:", userId);
    }
  }, [showTour, userId]);

  // Fetch user device status and subscription status
  useEffect(() => {
    const fetchUserDevices = async () => {
      if (!userId) {
        console.error("User ID not found in localStorage");
        setCompletedDevices([]);
        setCompletedDevicesQuizRequired([]);
        setActiveDevices([]);
        setDevicesMissingCertificate([]);
        setSubscriptionStatus("none");
        setIsFreeTrialActive(false);
        return;
      }
      try {
        const userDocRef = doc(firestore, "users", userId);
        await repairUserDeviceCompletionFlags(firestore, userId);
        const userDocSnap = await getDoc(userDocRef);
        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          setCompletedDevices(
            Array.isArray(userData.completedDevices)
              ? userData.completedDevices
              : [],
          );
          setCompletedDevicesQuizRequired(
            Array.isArray(userData.completedDevicesQuizRequired)
              ? userData.completedDevicesQuizRequired
              : [],
          );
          setActiveDevices(
            Array.isArray(userData.activeDevices) ? userData.activeDevices : [],
          );

          const completedIds = Array.isArray(userData.completedDevices)
            ? userData.completedDevices
            : [];
          if (completedIds.length > 0) {
            try {
              const certSnap = await getDocs(
                query(
                  collection(firestore, "certificateApplications"),
                  where("userId", "==", userId),
                ),
              );
              const certifiedIds = new Set(
                certSnap.docs
                  .map((d) => d.data())
                  .map((d) => d.deviceId || d.courseId)
                  .filter(Boolean),
              );
              setDevicesMissingCertificate(
                completedIds.filter((id) => !certifiedIds.has(id)),
              );
            } catch (certErr) {
              console.error("Error checking device certificates:", certErr);
              setDevicesMissingCertificate(completedIds);
            }
          } else {
            setDevicesMissingCertificate([]);
          }

          // Check subscription status
          const subscription = userData.subscriptionPlan;
          const freeTrialExpired = userData.freeTrialExpired || false;
          const status = resolveContentSubscriptionStatus(
            subscription,
            freeTrialExpired,
          );
          const isFreeTrial = status === "free_trial";

          setSubscriptionStatus(status);
          setIsFreeTrialActive(isFreeTrial);
        } else {
          console.error("User document not found");
          setCompletedDevices([]);
          setCompletedDevicesQuizRequired([]);
          setActiveDevices([]);
          setDevicesMissingCertificate([]);
          setSubscriptionStatus("none");
          setIsFreeTrialActive(false);
        }
      } catch (error) {
        console.error("Error fetching user devices or subscription:", error);
        setCompletedDevices([]);
        setCompletedDevicesQuizRequired([]);
        setActiveDevices([]);
        setDevicesMissingCertificate([]);
        setSubscriptionStatus("none");
        setIsFreeTrialActive(false);
      }
    };

    fetchUserDevices();
  }, [userId]);

  useEffect(() => {
    const fetchProducts = async () => {
      setIsLoading(true);
      try {
        const cacheKey = `devices_hub_v1_${isFreeTrialActive ? "trial" : "full"}`;
        const cached = readCatalogCache(cacheKey);
        if (cached?.productsData) {
          setProducts(cached.productsData);
          setFilteredProducts(cached.productsData);
          window.scrollTo({ top: 70, behavior: "smooth" });
          return;
        }

        const productDocs = await fetchCatalogAllPaged({
          firestore,
          collectionName: "products",
        });
        let productsData = productDocs
          .map((docSnap) => ({
            id: docSnap.id,
            productName: docSnap.data().productName || "Unknown",
            description: docSnap.data().description || "",
            thumbnail: docSnap.data().thumbnail || "default-thumbnail-url",
            productType: Array.isArray(docSnap.data().productType)
              ? docSnap.data().productType
              : [],
            isDeleted: docSnap.data().isDeleted || false,
          }))
          .filter((product) => !product.isDeleted); // Exclude soft-deleted devices

        // Log fetched devices and their productType for debugging
        const fetchedDeviceData = productsData.map((product) => ({
          name: product.productName,
          productType: product.productType,
        }));
        console.log("Fetched devices with productType:");
        fetchedDeviceData.forEach((device) => {
          console.log(
            `Device: ${device.name}, ProductType: ${device.productType}`,
          );
        });

        // Exact 1–70 order (uppercase, as provided)
        const deviceOrder = [
          "SURGICAL ROBOTS",
          "MAGNETIC RESONANCE IMAGING",
          "PET SCANNER",
          "COMPUTED TOMOGRAPHY",
          "SPECT SCANNER",
          "POSITRON EMISSION MAMMOGRAPHY (PEM) SCANNER",
          "CARDIOPULMONARY BYPASS MACHINE",
          "ECMO MACHINE",
          "INTRA AORTIC BALLOON PUMP (IABP)",
          "MECHANICAL VENTILATORS",
          "ANESTHESIA MACHINE",
          "TRANSESOPHAGEAL ECHOCARDIOGRAPHY (TEE) PROBE",
          "INTRAVASCULAR ULTRASOUND (IVUS) SYSTEM",
          "INTRAOPERATIVE NEUROPHYSIOLOGICAL MONITORING (IONM) SYSTEM",
          "MAGNET CONTROLLED CAPSULE ENDOSCOPY (MCCE)",
          "HYPERTHERMIA TREATMENT SYSTEM",
          "CRYOTHERAPY MACHINE",
          "AUTOCLAVE",
          "EXTRACORPOREAL SHOCKWAVE LITHOTRIPTER",
          "DEFIBRILLATORS AND THEIR VARIOUS TYPES",
          "ELECTROPHYSIOLOGY MAPPING SYSTEM",
          "PERCUTANEOUS NEPHROLITHOTOMY (PCNL) SYSTEM",
          "HEMODIALYSIS",
          "PERITONEAL DIALYSIS CYCLER",
          "CARDIAC PACEMAKER",
          "VAGUS NERVE STIMULATOR (VNS)",
          "COCHLEAR IMPLANTS",
          "INSULIN PUMP",
          "CEREBROSPINAL FLUID (CSF) SHUNT SYSTEM",
          "ORTHOPEDIC IMPLANTS",
          "PROSTHETIC LIMBS",
          "CRANIAL DRILL SYSTEM",
          "VITRECTOMY MACHINE",
          "RETINAL LASER PHOTOCOAGULATION SYSTEM",
          "ENDOSCOPES",
          "COLONOSCOPE",
          "ULTRASOUND",
          "TRANSCRANIAL DOPPLER ULTRASOUND",
          "CONVENTIONAL X-RAY",
          "CARDIAC MONITOR",
          "ECG",
          "HOLTER MONITOR",
          "EEG",
          "EMG",
          "URODYNAMIC TESTING SYSTEM",
          "ESOPHAGEAL MANOMETRY SYSTEM",
          "BLOOD GAS ANALYZER",
          "DUAL-ENERGY X-RAY ABSORPTIOMETRY (DEXA) SCANNER",
          "BONE DENSITOMETER",
          "FETAL MONITOR",
          "INFANT INCUBATOR",
          "LASER SKIN RESURFACING SYSTEM",
          "ELECTROSURGICAL UNIT",
          "SURGICAL STAPLER",
          "PULSE OXIMETER",
          "SPIROMETER",
          "BLOOD PRESSURE MONITOR",
          "GLUCOMETER",
          "INFUSION PUMPS",
          "PHOTOTHERAPY UNIT",
          "NEBULIZER",
          "LARYNGOSCOPE",
          "OPHTHALMOSCOPE",
          "OTOSCOPE",
          "DERMATOSCOPE",
          "STETHOSCOPE",
          "THERMOMETER",
          "CENTRIFUGE",
          "AUDITORY AMPLIFIERS",
          "TENS",
        ];

        // Map Firestore device names to deviceOrder names with validation
        const mappedDeviceNames = productsData.map((product) => {
          const lowerName = product.productName.toLowerCase().trim();
          const mappedName =
            deviceNameMapping[lowerName] ||
            product.productName.toUpperCase().trim();
          if (
            !deviceOrder.includes(mappedName) &&
            product.productName.trim() !== ""
          ) {
            console.warn(
              `Unmapped device: ${product.productName} (mapped to ${mappedName})`,
            );
          }
          return mappedName;
        });

        // Log mapped device names
        console.log("Mapped device names:", mappedDeviceNames);

        // Sort products: during free trial, place accessible devices first
        if (isFreeTrialActive) {
          productsData = [
            ...productsData.filter((product) =>
              isFreeTrialAccessibleDeviceName(product.productName),
            ),
            ...productsData.filter(
              (product) =>
                !isFreeTrialAccessibleDeviceName(product.productName),
            ),
          ];
        } else {
          productsData.sort((a, b) => {
            const aName = a.productName.toLowerCase().trim() || "";
            const bName = b.productName.toLowerCase().trim() || "";
            const mappedAName = deviceNameMapping[aName] || aName.toUpperCase();
            const mappedBName = deviceNameMapping[bName] || bName.toUpperCase();
            const aIndex = deviceOrder.indexOf(mappedAName);
            const bIndex = deviceOrder.indexOf(mappedBName);
            if (aIndex === -1 && bIndex === -1) {
              return aName.localeCompare(bName); // Use localeCompare to match Dart's compareTo
            }
            if (aIndex === -1) return 1;
            if (bIndex === -1) return -1;
            return aIndex - bIndex;
          });
        }

        // Log sorted device names and productType for verification
        const sortedDeviceData = productsData.map((product) => {
          const name = product.productName.toLowerCase().trim() || "";
          const mappedName = deviceNameMapping[name] || name.toUpperCase();
          return { name: mappedName, productType: product.productType };
        });
        console.log("Sorted devices with productType:");
        sortedDeviceData.forEach((device) => {
          console.log(
            `Device: ${device.name}, ProductType: ${device.productType}`,
          );
        });

        setProducts(productsData);
        setFilteredProducts(productsData);
        writeCatalogCache(cacheKey, { productsData });

        window.scrollTo({ top: 70, behavior: "smooth" });
      } catch (error) {
        console.error("Error fetching products:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProducts();
  }, [isFreeTrialActive]);

  // Stack-choose: init from persisted progress
  useEffect(() => {
    if (!fromStackChoose) return;
    try {
      const parsed = loadStackChooseSelections();
      if (parsed && Array.isArray(parsed.devices))
        setSelectedStackDevices(
          isYearlyStackChoose
            ? parsed.devices || []
            : (parsed.devices || []).slice(0, 10),
        );
      setStackChooseWizardStep("devices", stackIdProp);
    } catch (_) {}
  }, [fromStackChoose, isYearlyStackChoose, stackIdProp]);

  // Stack-choose: Continue from devices (10/10 or yearly: any number) → save and go to bmessentials-series
  const handleStackChooseDevicesContinue = () => {
    if (!fromStackChoose) return;
    if (!isYearlyStackChoose && selectedStackDevices.length !== 10) return;
    try {
      const existing = loadStackChooseSelections();
      const payload = existing
        ? {
            ...existing,
            devices: selectedStackDevices,
            ...(stackIdProp ? { stackId: stackIdProp } : {}),
          }
        : {
            courses: [],
            expertise: "",
            devices: selectedStackDevices,
            bmessentials: [],
            bmessence: [],
            ...(stackIdProp ? { stackId: stackIdProp } : {}),
          };
      saveStackChooseSelections(payload);
      setStackChooseWizardStep("bmessentials", stackIdProp);
    } catch (_) {}
    navigate(
      stackIdProp
        ? `/bmessentials-series?from=stack-choose&stackId=${stackIdProp}`
        : "/bmessentials-series?from=stack-choose",
      getStackChooseNavigateOpts(subscriptionPlan),
    );
  };

  // Handle tab changes from DeviceLibraryTabs
  const handleTabChange = (tabName) => {
    setActiveFilterTab(tabName);
  };

  // Apply category filter
  useEffect(() => {
    const applyFilters = () => {
      let filtered = products;

      if (activeFilterTab === "All") {
        filtered = products;
      } else {
        filtered = products.filter((product) =>
          product.productType.includes(activeFilterTab),
        );
      }

      // Reapply sorting for filtered devices during free trial
      if (isFreeTrialActive) {
        filtered = [
          ...filtered.filter((product) =>
            isFreeTrialAccessibleDeviceName(product.productName),
          ),
          ...filtered.filter(
            (product) =>
              !isFreeTrialAccessibleDeviceName(product.productName),
          ),
        ];
      }

      // Prebuild stack: show stack devices first in the same order as in the stack document
      if (stackData?.devices?.length) {
        const stackNamesCanonical = stackData.devices.map((d) =>
          getCanonicalDeviceName(d),
        );
        const inStack = filtered.filter((p) => {
          const canonical = getCanonicalDeviceName(p.productName);
          return stackNamesCanonical.some((s) => s === canonical);
        });
        const notInStack = filtered.filter((p) => {
          const canonical = getCanonicalDeviceName(p.productName);
          return !stackNamesCanonical.some((s) => s === canonical);
        });
        const stackIndex = (p) => {
          const canonical = getCanonicalDeviceName(p.productName);
          const i = stackNamesCanonical.indexOf(canonical);
          return i === -1 ? 9999 : i;
        };
        inStack.sort((a, b) => stackIndex(a) - stackIndex(b));
        filtered = [...inStack, ...notInStack];
      }

      if (hasLimitedAccess) {
        filtered = prioritizeBulkDevices(
          filtered,
          bulkAccessConfig,
          (p) => p.productName,
        );
      }

      setFilteredProducts(filtered);
    };

    applyFilters();
  }, [
    activeFilterTab,
    products,
    isFreeTrialActive,
    stackData,
    hasLimitedAccess,
    bulkAccessConfig,
  ]);

  // Handle search input with category filter
  const handleSearch = (query) => {
    const lowerCaseQuery = query.toLowerCase();
    let filtered = products;

    // Apply category filter
    if (activeFilterTab !== "All") {
      filtered = products.filter((product) =>
        product.productType.includes(activeFilterTab),
      );
    }

    // Apply search query
    if (lowerCaseQuery !== "") {
      filtered = filtered.filter(
        (product) =>
          product.productName.toLowerCase().includes(lowerCaseQuery) ||
          (product.description &&
            product.description.toLowerCase().includes(lowerCaseQuery)),
      );
    }

    // Reapply sorting for filtered devices during free trial
    if (isFreeTrialActive) {
      filtered = [
        ...filtered.filter((product) =>
          isFreeTrialAccessibleDeviceName(product.productName),
        ),
        ...filtered.filter(
          (product) =>
            !isFreeTrialAccessibleDeviceName(product.productName),
        ),
      ];
    }

    if (stackData?.devices?.length) {
      const stackNamesCanonical = stackData.devices.map((d) =>
        getCanonicalDeviceName(d),
      );
      const inStack = filtered.filter((p) => {
        const canonical = getCanonicalDeviceName(p.productName);
        return stackNamesCanonical.some((s) => s === canonical);
      });
      const notInStack = filtered.filter((p) => {
        const canonical = getCanonicalDeviceName(p.productName);
        return !stackNamesCanonical.some((s) => s === canonical);
      });
      const stackIndex = (p) => {
        const canonical = getCanonicalDeviceName(p.productName);
        const i = stackNamesCanonical.indexOf(canonical);
        return i === -1 ? 9999 : i;
      };
      inStack.sort((a, b) => stackIndex(a) - stackIndex(b));
      filtered = [...inStack, ...notInStack];
    }

    if (hasLimitedAccess) {
      filtered = prioritizeBulkDevices(
        filtered,
        bulkAccessConfig,
        (p) => p.productName,
      );
    }

    setFilteredProducts(filtered);
  };

  // GSAP animations
  useEffect(() => {
    const validCards = cardRefs.current.filter(
      (card) => card !== null && card !== undefined,
    );

    validCards.forEach((card, index) => {
      gsap.fromTo(
        card,
        {
          opacity: 0,
          y: 30,
        },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          ease: "power2.out",
          scrollTrigger: {
            trigger: card,
            start: "top 80%",
            toggleActions: "play none none none",
          },
          delay: index * 0.02,
        },
      );

      const onMouseEnter = () => {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          return;
        }
        gsap.to(card, {
          scale: 1.05,
          duration: 0.3,
          ease: "power2.out",
        });
      };

      const onMouseLeave = () => {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          return;
        }
        gsap.to(card, {
          scale: 1,
          duration: 0.3,
          ease: "power2.out",
        });
      };

      card.addEventListener("mouseenter", onMouseEnter);
      card.addEventListener("mouseleave", onMouseLeave);

      return () => {
        card.removeEventListener("mouseenter", onMouseEnter);
        card.removeEventListener("mouseleave", onMouseLeave);
      };
    });

    return () => {
      validCards.forEach((card) => {
        ScrollTrigger.getAll().forEach((st) => st.kill());
      });
    };
  }, [filteredProducts]);

  // Chunk products into groups of 4 for layout
  const chunkCards = (array, size) => {
    return Array.from({ length: Math.ceil(array.length / size) }, (_, i) =>
      array.slice(i * size, i * size + size),
    );
  };

  const getCardsPerRow = () => {
    if (window.innerWidth <= 960) return 2;
    return 4;
  };

  const [cardsPerRow, setCardsPerRow] = useState(getCardsPerRow());

  useEffect(() => {
    const handleResize = () => {
      setCardsPerRow(getCardsPerRow());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const { visibleCount, hasMoreVisible, sentinelRef: catalogSentinelRef } =
    useCatalogVisibleWindow({
      itemCount: filteredProducts.length,
      pageSize: CATALOG_PAGE_SIZE,
      resetKey: activeFilterTab,
      enabled: !isLoading,
    });

  const cardChunks = chunkCards(
    filteredProducts.slice(0, visibleCount),
    cardsPerRow,
  );

  const handleQuizNavigation = () => {
    if (selectedDevice) {
      const safeTitle = selectedDevice.productName.replace(/\//g, "-");
      setShowQuizDialog(false);
      setSelectedDevice(null);
      navigate(`/quiz/${selectedDevice.id}/${safeTitle}/device`);
    }
  };

  const handleReadDevice = () => {
    if (selectedDevice) {
      const mappedName = getCanonicalDeviceName(selectedDevice.productName);
      if (!isDeviceAccessible(mappedName, selectedDevice.id)) {
        setDialogType("paidCourse");
        setShowDialog(true);
        return;
      }
      setShowQuizDialog(false);
      setShowCertificateUnlockDialog(false);
      setSelectedDevice(null);
      navigate(`/device-introduction/${selectedDevice.id}`);
    }
  };

  const handleUnlockCertificateFromList = async () => {
    if (!selectedDevice || !userId || certificateUnlockLoading) return;
    setCertificateUnlockLoading(true);
    try {
      const userDocSnap = await getDoc(doc(firestore, "users", userId));
      const userName = userDocSnap.exists()
        ? userDocSnap.data().name || "Learner"
        : "Learner";
      const result = await unlockAndSaveDeviceCertificate({
        db: firestore,
        storage,
        userId,
        deviceId: selectedDevice.id,
        courseTitle: selectedDevice.productName,
        userName,
      });
      setDevicesMissingCertificate((prev) =>
        prev.filter((id) => id !== selectedDevice.id),
      );
      setShowCertificateUnlockDialog(false);
      setCertificatePreview({
        courseTitle: result.courseTitle,
        certificateImage: result.certificateImage,
        certificateUrl: result.certificateUrl,
      });
      setSelectedDevice(null);
    } catch (error) {
      console.error("Error unlocking device certificate:", error);
      alert("Failed to unlock certificate. Please try again.");
    } finally {
      setCertificateUnlockLoading(false);
    }
  };

  const closeCertificatePreview = () => {
    setCertificatePreview(null);
  };

  const isDeviceAccessible = (deviceName, deviceId) => {
    if (applySeatCatalogItemLock) {
      return isSeatDeviceAllowed(deviceId, deviceName) === true;
    }
    let accessible;
    if (isInstitutionalUser && accessOption === "device_focused") {
      accessible = true;
    } else if (
      isInstitutionalUser &&
      (accessOption === "course_focused" ||
        accessOption === "bmessentials_focused")
    ) {
      accessible = false;
    } else if (isFreeTrialActive) {
      const nameCanonical = getCanonicalDeviceName(deviceName);
      const inAllowlist = isFreeTrialAccessibleDeviceName(deviceName);
      const inStack = (stackData?.devices || []).some(
        (d) => getCanonicalDeviceName(d) === nameCanonical,
      );
      accessible =
        inAllowlist ||
        inStack ||
        isTutorSubjectByName(deviceName) ||
        isTutorSubjectById(deviceId);
    } else if (useStackBasedLock) {
      const stackNamesCanonical = (stackData?.devices || []).map((d) =>
        getCanonicalDeviceName(d),
      );
      const nameCanonical = getCanonicalDeviceName(deviceName);
      accessible = stackNamesCanonical.some((s) => s === nameCanonical);
      if (!accessible) {
        accessible =
          isTutorSubjectByName(deviceName) || isTutorSubjectById(deviceId);
      }
    } else if (isApprovedInstitutional || subscriptionStatus === "active") {
      accessible = true;
    } else {
      accessible = false;
    }
    return checkDeviceAccess(accessible, {
      id: deviceId,
      name: deviceName,
    });
  };

  const handleIntroNavigate = (deviceId, deviceName) => {
    if (fromStackChoose) {
      const name = deviceName || "";
      setSelectedStackDevices((prev) => {
        if (prev.includes(name)) return prev.filter((d) => d !== name);
        if (!isYearlyStackChoose && prev.length >= 10) return prev;
        return [...prev, name];
      });
      return;
    }
    // Guests: any card → tasting menu (or signup if already tasted)
    if (!localStorage.getItem("uid") && localStorage.getItem("isStudent") !== "true") {
      navigate(getTasteEntryPath() || "/taste");
      return;
    }
    if (
      !isInstitutionalUser &&
      shouldBlockContentOpenForTrialUpsell() &&
      effectiveSubscriptionStatus !== "active" &&
      effectiveSubscriptionStatus !== "free_trial"
    ) {
      navigate("/bme-preview");
      return;
    }
    // Seat login clears localStorage "institute"; do not send institutional seats to preview.
    if (
      !isInstitutionalUser &&
      !localStorage.getItem("institute") &&
      !isApprovedInstitutional &&
      effectiveSubscriptionStatus === "none"
    ) {
      navigate("/bme-preview");
      return;
    }
    const mappedName = getCanonicalDeviceName(deviceName);
    if (
      (useStackBasedLock || hasLimitedAccess || applySeatCatalogItemLock) &&
      !isDeviceAccessible(mappedName, deviceId)
    ) {
      if (
        !applySeatCatalogItemLock &&
        openLockedItemUpsellIfNeeded({
          isFreeTrialActive,
          subscriptionPlan,
          isInstitutionalUser,
        })
      ) {
        return;
      }
      setDialogType(
        hasLimitedAccess || applySeatCatalogItemLock
          ? "paidCourse"
          : "stackLocked"
      );
      setShowDialog(true);
      return;
    }
    if (
      isInstitutionalUser &&
      (accessOption === "course_focused" ||
        accessOption === "bmessentials_focused")
    ) {
      setDialogType("stackLocked");
      setShowDialog(true);
      return;
    }
    if (!isDeviceAccessible(mappedName, deviceId) && isFreeTrialActive) {
      if (
        openLockedItemUpsellIfNeeded({
          isFreeTrialActive,
          subscriptionPlan,
          isInstitutionalUser,
        })
      ) {
        return;
      }
      setDialogType("paidCourse");
      setShowDialog(true);
      return;
    }

    if (completedDevicesQuizRequired.includes(deviceId)) {
      setSelectedDevice({ id: deviceId, productName: deviceName });
      setShowQuizDialog(true);
      return;
    }
    // Completed device but certificate never unlocked → recovery unlock dialog
    if (
      completedDevices.includes(deviceId) &&
      devicesMissingCertificate.includes(deviceId)
    ) {
      setSelectedDevice({ id: deviceId, productName: deviceName });
      setShowCertificateUnlockDialog(true);
      return;
    }
    navigate(`/device-introduction/${deviceId}`);
  };

  const truncateHeading = (text) => {
    if (text && text.length > 47) {
      return text.slice(0, 48) + "...";
    }
    return text || "";
  };

  const getCardStatus = (deviceId) => {
    if (completedDevices.includes(deviceId)) {
      if (devicesMissingCertificate.includes(deviceId)) {
        return {
          className: "incomplete-quizzes",
          buttonText: "Unlock Certificate",
        };
      }
      return { className: "completed-device", buttonText: "Device Completed" };
    } else if (completedDevicesQuizRequired.includes(deviceId)) {
      return {
        className: "incomplete-quizzes",
        buttonText: "Certificate Pending",
      };
    } else if (activeDevices.includes(deviceId)) {
      return { className: "in-progress", buttonText: "In Progress" };
    }
    return { className: "", buttonText: "Explore Device" };
  };

  const ShimmerCard = () => (
    <div className="deviceSecCardMain device-shimmer-card" aria-hidden="true">
      <div className="deviceSectionCard">
        <div className="deviceSectionCardImg shimmer"></div>
        <div className="deviceSectionCardHeading">
          <div className="shimmer shimmer-text"></div>
        </div>
        <div className="deviceSectionCardCont">
          <div className="shimmer shimmer-text"></div>
          <div className="shimmer shimmer-text short"></div>
        </div>
        <div className="deviceSectionCardbutton">
          <div className="shimmer shimmer-button"></div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="deviceLibraryCardsMainCompM">
      {fromStackChoose && (
        <DraggableStackChooseModal>
          <p className="stack-choose-modal-title">
            {isYearlyStackChoose
              ? "Choose devices for your stack"
              : "Choose 10 devices to complete your stack"}
          </p>
          <p className="stack-choose-modal-counter">
            <span className="stack-choose-modal-current">
              {selectedStackDevices.length}
            </span>
            /
            <span className="stack-choose-modal-total">
              {isYearlyStackChoose ? "—" : "10"}
            </span>
          </p>
          {(isYearlyStackChoose
            ? true
            : selectedStackDevices.length === 10) && (
            <button
              type="button"
              className="stack-choose-modal-continue"
              onClick={handleStackChooseDevicesContinue}
            >
              Continue
            </button>
          )}
          {subscriptionPlan != null &&
            !isSacredStackOnboardingPlan(subscriptionPlan) && (
            <button
              type="button"
              className="stack-choose-modal-exit"
              onClick={() => exitStackOnboarding(navigate)}
            >
              Exit to dashboard
            </button>
          )}
        </DraggableStackChooseModal>
      )}
      <div className="deviceLibraryTabsNEWWWWW">
        <DeviceLibraryTabs onTabChange={handleTabChange} />
      </div>
      <div className="deviceSearchBar">
        <SearchBar
          placeholder={"Search for any device..."}
          onSearch={handleSearch}
        />
      </div>
      <div className="DeviceSectionCardsMain">
        <div className="deviceSectionCards">
          {isLoading
            ? Array.from({ length: 3 }).map((_, rowIndex) => (
                <div key={`device-shimmer-row-${rowIndex}`} className="evendeviceSectionCards">
                  {Array.from({ length: cardsPerRow }).map((_, i) => (
                    <ShimmerCard key={`device-shimmer-card-${rowIndex}-${i}`} />
                  ))}
                </div>
              ))
            : cardChunks.length === 0 ? (
            <div className="no-results"></div>
          ) : (
            cardChunks.map((chunk, rowIndex) => (
              <div
                key={rowIndex}
                className={`evendeviceSectionCards ${chunk.length < cardsPerRow ? "fewerCards" : ""}`}
              >
                {chunk.map((product, i) => {
                  const currentIndex = rowIndex * cardsPerRow + i;
                  const { className, buttonText } = getCardStatus(product.id);
                  const mappedName = getCanonicalDeviceName(
                    product.productName,
                  );
                  const isAccessible = isDeviceAccessible(
                    mappedName,
                    product.id,
                  );
                  const isGuestVisitor =
                    !localStorage.getItem("uid") &&
                    localStorage.getItem("isStudent") !== "true";
                  // Seat students: lock UI must match access (same as /courses).
                  // Full platform → unlocked; other roles → locked when not allowed.
                  const showLock = fromStackChoose
                    ? false
                    : isGuestVisitor
                      ? true
                      : applySeatCatalogItemLock
                        ? !isAccessible
                        : isInstitutionalUser &&
                            (accessOption === "course_focused" ||
                              accessOption === "bmessentials_focused")
                          ? true
                          : useStackBasedLock || hasLimitedAccess
                            ? !isAccessible
                            : !isAccessible &&
                              (isFreeTrialActive ||
                                effectiveSubscriptionStatus === "none");
                  const isStackSelected =
                    fromStackChoose &&
                    selectedStackDevices.includes(product.productName);
                  const isInFocusStack =
                    Array.isArray(stackData?.devices) &&
                    stackData.devices
                      .map((d) => getCanonicalDeviceName(d))
                      .some((s) => s === mappedName);
                  return (
                    <>
                      <div
                        onClick={() =>
                          handleIntroNavigate(product.id, product.productName)
                        }
                        key={product.id}
                        className={`deviceSecCardMain ${className} ${showLock ? "locked-device lock-overlay2" : ""} ${isStackSelected ? "stack-choose-selected" : ""}`}
                        ref={(el) => (cardRefs.current[currentIndex] = el)}
                        style={{ position: "relative" }}
                      >
                        <div className="deviceSectionCard">
                          {canShowYearlyFocusBadge && isInFocusStack && (
                            <div
                              style={{
                                position: "absolute",
                                top: "8px",
                                right: "8px",
                                zIndex: 4,
                                fontSize: "12px",
                                lineHeight: "1",
                                padding: "5px 7px",
                                borderRadius: "999px",
                                fontWeight: 700,
                              }}
                              title="Selected in your yearly focus stack"
                            >
                              <img className="pinImage" src={pin} alt="Focus" />
                            </div>
                          )}
                          <div className="deviceSectionCardImg">
                            {product.thumbnail ? (
                              <BlurUpImage
                                src={product.thumbnail}
                                alt={product.productName}
                                objectFit="cover"
                                loading={currentIndex < 6 ? "eager" : "lazy"}
                                fetchPriority={
                                  currentIndex < 4 ? "high" : undefined
                                }
                              />
                            ) : (
                              <div
                                className="deviceSectionCardImgPlaceholder"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          {showLock && (
                            <div
                              className="lock-overlay lock-overlay2"
                              aria-hidden="true"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="var(--secondColor)"
                              >
                                <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                              </svg>
                            </div>
                          )}
                          <div className="deviceSectionCardHeading">
                            <p
                              className={
                                product.productName.length > 32
                                  ? "longProductName"
                                  : ""
                              }
                            >
                              {product.productName.length > 32
                                ? `${product.productName.slice(0, 32)}...`
                                : product.productName}
                            </p>
                          </div>
                          <div className="deviceSectionCardCont">
                            <TruncatedHoverText
                              text={product.description || ""}
                              maxLength={47}
                            />
                          </div>
                          <div className="deviceSectionCardbutton">
                            <button>{buttonText}</button>
                          </div>
                        </div>
                      </div>
                      {i < chunk.length - 1 && (
                        <div className="oddDeviceSectionLine"></div>
                      )}
                    </>
                  );
                })}
              </div>
            ))
          )}
        </div>
        {!isLoading && hasMoreVisible && (
          <div
            ref={catalogSentinelRef}
            className="catalog-scroll-loader"
            aria-hidden="true"
          />
        )}
        {showQuizDialog && selectedDevice && (
          <div className="customDialogOverlay">
            <div className="customDialog">
              <button
                className="congratsCrossIcon"
                onClick={() => {
                  setShowQuizDialog(false);
                  setSelectedDevice(null);
                }}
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
                <h2>Congratulations!</h2>
              </div>
              <div className="congratsDilogText">
                <p>This is the final step required to complete this device.</p>
                <p>
                  You need to solve all quizzes and score above 70% to fully
                  complete your device and claim your certificate!
                </p>
                <p>Now it's time to test your mastery of this device.</p>
              </div>
              <div className="dilogBoxCongratsButtons">
                <button
                  onClick={handleQuizNavigation}
                  className="quizGalleryMcqsNextButton"
                >
                  Start Quizzes
                </button>
                <button
                  onClick={handleReadDevice}
                  className="quizGalleryMcqsReadButton"
                >
                  Read Device
                </button>
                <button
                  onClick={() => {
                    setShowQuizDialog(false);
                    setSelectedDevice(null);
                    navigate("/userDashboard");
                  }}
                  className="quizGalleryMcqsQuitButton"
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          </div>
        )}
        {showCertificateUnlockDialog && selectedDevice && (
          <div className="customDialogOverlay">
            <div className="customDialog">
              <button
                className="congratsCrossIcon"
                onClick={() => {
                  if (certificateUnlockLoading) return;
                  setShowCertificateUnlockDialog(false);
                  setSelectedDevice(null);
                }}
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
                <h2>Certificate Ready!</h2>
              </div>
              <div className="congratsDilogText">
                <p>
                  You have completed this device and its quizzes. Unlock your
                  official BMEssentia certificate now.
                </p>
              </div>
              <div className="dilogBoxCongratsButtons">
                <button
                  onClick={handleUnlockCertificateFromList}
                  className="quizGalleryMcqsNextButton"
                  disabled={certificateUnlockLoading}
                >
                  {certificateUnlockLoading
                    ? "Unlocking..."
                    : "Unlock My Certificate"}
                </button>
                <button
                  onClick={handleReadDevice}
                  className="quizGalleryMcqsReadButton"
                  disabled={certificateUnlockLoading}
                >
                  Read Device
                </button>
                <button
                  onClick={() => {
                    if (certificateUnlockLoading) return;
                    setShowCertificateUnlockDialog(false);
                    setSelectedDevice(null);
                    navigate("/userDashboard");
                  }}
                  className="quizGalleryMcqsQuitButton"
                  disabled={certificateUnlockLoading}
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          </div>
        )}
        {certificatePreview && (
          <div
            className="deviceCertPreviewOverlay"
            onClick={closeCertificatePreview}
          >
            <div
              className="deviceCertPreviewBox"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="device-cert-preview-title"
            >
              <button
                className="deviceCertPreviewClose"
                onClick={closeCertificatePreview}
                aria-label="Close certificate preview"
              >
                ×
              </button>
              <h2
                id="device-cert-preview-title"
                className="deviceCertPreviewTitle"
              >
                {certificatePreview.courseTitle}
              </h2>
              <div className="deviceCertPreviewImageWrap">
                <img
                  src={certificatePreview.certificateImage}
                  alt={`${certificatePreview.courseTitle} certificate`}
                  className="deviceCertPreviewImage"
                />
              </div>
              <div className="deviceCertPreviewActions">
                <button
                  className="deviceCertPreviewDownload"
                  onClick={() =>
                    downloadCertificatePdf(
                      certificatePreview.certificateUrl,
                      certificatePreview.courseTitle,
                    )
                  }
                >
                  Download PDF
                </button>
              </div>
            </div>
          </div>
        )}
        {showDialog &&
          (dialogType === "paidCourse" || dialogType === "stackLocked") && (
            <div className="customDialogOverlay">
              <div className="customDialog">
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
                  <h2>
                    {dialogType === "stackLocked"
                      ? "Not in your stack"
                      : "Subscription required"}
                  </h2>
                </div>
                <div className="congratsDilogText">
                  <p>
                    {dialogType === "stackLocked"
                      ? "This device is not part of your assigned stack. Only devices in your stack are available to open."
                      : "Please subscribe to access this device."}
                  </p>
                </div>
                <div className="dilogBoxCongratsButtons">
                  <button onClick={() => setShowDialog(false)}>OK</button>
                </div>
              </div>
            </div>
          )}
      </div>
      {!isLoading && showTour && (
        <ProductTour
          steps={tourSteps}
          onComplete={() => {
            console.log("Tour completed, calling markTourCompleted");
            markTourCompleted();
          }}
        />
      )}
    </div>
  );
}
