import {
  addDoc,
  collection,
  doc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import jsPDF from "jspdf";
import { firestore } from "../firebase";
import deviceCertificate from "../assets/Certificatedevice.png";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (typeof src === "string" && /^https?:\/\//i.test(src)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load certificate template"));
    img.src = src;
  });
}

async function getEnterpriseBranding() {
  let enterpriseName = null;
  let enterpriseLogoUrl = null;
  const isStudent = localStorage.getItem("isStudent") === "true";
  const instituteId = localStorage.getItem("instituteId");
  if (!isStudent || !instituteId) {
    return { enterpriseName, enterpriseLogoUrl };
  }

  try {
    const instituteSnap = await getDoc(
      doc(firestore, "Institutional", instituteId),
    );
    if (!instituteSnap.exists()) {
      return { enterpriseName, enterpriseLogoUrl };
    }
    const data = instituteSnap.data();
    const licenseType = (data.LicenseType || data.licenseType || "").toString();
    if (!licenseType.includes("Enterprise")) {
      return { enterpriseName, enterpriseLogoUrl };
    }
    const featureToggles =
      data.featureToggles && typeof data.featureToggles === "object"
        ? data.featureToggles
        : {};
    if (featureToggles.brandedCertificates !== true) {
      return { enterpriseName, enterpriseLogoUrl };
    }
    const certConfig =
      data.certificateConfig && typeof data.certificateConfig === "object"
        ? data.certificateConfig
        : null;
    enterpriseName =
      certConfig?.enabled && certConfig?.orgName
        ? certConfig.orgName
        : data.organizationName || "";
    enterpriseLogoUrl =
      certConfig?.enabled && certConfig?.orgLogoURL
        ? certConfig.orgLogoURL
        : data.organizationLogo || "";
  } catch (e) {
    console.error("Error fetching institute for certificate:", e);
  }

  return { enterpriseName, enterpriseLogoUrl };
}

async function buildCertificateDataUrl(userName, courseTitle) {
  const { enterpriseName, enterpriseLogoUrl } = await getEnterpriseBranding();
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  const img = await loadImage(deviceCertificate);

  ctx.drawImage(img, 0, 0, 800, 600);
  ctx.font = "bold 30px Shrikhand, Arial, sans-serif";
  ctx.fillStyle = "#BEF5FF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const displayName =
    String(userName || "Learner").length > 14
      ? String(userName).substring(0, 14)
      : String(userName || "Learner");
  ctx.fillText(displayName, 400, 360);

  ctx.font = "bold 16px Poppins, Arial, sans-serif";
  ctx.fillStyle = "#DB5C00";
  ctx.fillText(courseTitle || "Device", 400, 470);

  ctx.font = "bold 14px Poppins, Arial, sans-serif";
  ctx.fillStyle = "white";
  ctx.fillText(
    new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    400,
    550,
  );

  if (enterpriseLogoUrl) {
    try {
      const logoImg = await loadImage(enterpriseLogoUrl);
      ctx.drawImage(logoImg, 360, 30, 80, 80);
    } catch (_) {
      /* ignore logo load failures */
    }
  }
  if (enterpriseName) {
    ctx.font = "bold 20px Poppins, Arial, sans-serif";
    ctx.fillStyle = "#333";
    ctx.fillText(enterpriseName, 400, 130);
  }

  return canvas.toDataURL("image/png", 0.9);
}

/**
 * Generate and store a device certificate (no auto-download).
 * Returns image preview data URL + saved PDF URL for the viewer dialog.
 */
export async function unlockAndSaveDeviceCertificate({
  db,
  storage,
  userId,
  deviceId,
  courseTitle,
  userName,
}) {
  if (!db || !storage || !userId || !deviceId) {
    throw new Error("Missing certificate unlock data");
  }

  const certificateImage = await buildCertificateDataUrl(userName, courseTitle);
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "px",
    format: [800, 600],
  });
  pdf.addImage(certificateImage, "PNG", 0, 0, 800, 600);
  const pdfBlob = pdf.output("blob");
  const safeName = String(userName || "user").replace(/[^a-zA-Z0-9]/g, "_");
  const fileName = `${safeName}_certificate.pdf`;

  const certificateApplicationsRef = collection(db, "certificateApplications");
  const certDocRef = await addDoc(certificateApplicationsRef, {
    userId,
    courseId: deviceId,
    courseTitle: courseTitle || "Device",
    progress: 100,
    status: "pending",
    appliedAt: new Date().toISOString(),
    isDevice: true,
    deviceId,
  });

  const storageRef = ref(storage, `certificates/${certDocRef.id}/${fileName}`);
  await uploadBytes(storageRef, pdfBlob);
  const downloadUrl = await getDownloadURL(storageRef);

  await updateDoc(doc(db, "certificateApplications", certDocRef.id), {
    status: "approved",
    certificateUrl: downloadUrl,
  });

  return {
    certificateImage,
    certificateUrl: downloadUrl,
    applicationId: certDocRef.id,
    courseTitle: courseTitle || "Device",
    fileName,
  };
}

export function downloadCertificatePdf(url, title) {
  const link = document.createElement("a");
  link.href = url;
  link.download = `${String(title || "device").replace(/\s+/g, "_")}_certificate.pdf`;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
