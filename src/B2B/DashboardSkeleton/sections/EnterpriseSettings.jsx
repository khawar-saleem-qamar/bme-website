import React, { useState, useEffect } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { firestore, storage } from "../../../firebase";
import toast, { Toaster } from "react-hot-toast";
import { ACCESS_OPTIONS } from "../../../hooks/useInstitutionalAccessOption";
import "../../../userDashbord/seatControl/seatControl.css";
import "./EnterpriseSettings.css";

const DEFAULT_TOGGLES = {
  exportEnabled: false,
  advancedAnalytics: false,
  brandedCertificates: false,
  orgBrandingOnDashboard: false,
  prioritySupport: false,
};

/**
 * #6 ENTERPRISE FEATURE TOGGLES (ORG-LEVEL)
 * #7 CERTIFICATE CONFIGURATION (ENTERPRISE)
 * Enterprise-only: Export, Advanced analytics, Branded certificates,
 * Organization branding on dashboards, Priority support flag.
 * Certificate: toggle branding, org logo, org name (fixed layout).
 */
export default function EnterpriseSettings({
  institutionalApproved,
  orgDoc,
  isOrgAdmin,
  isEnterprise,
}) {
  const [toggles, setToggles] = useState(DEFAULT_TOGGLES);
  const [certEnabled, setCertEnabled] = useState(false);
  const [certOrgName, setCertOrgName] = useState("");
  const [certLogoUrl, setCertLogoUrl] = useState("");
  const [accessOption, setAccessOption] = useState("full_platform");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [instituteName, setInstituteName] = useState("");
  const [instituteLogoUrl, setInstituteLogoUrl] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState("");
  const isLocked = institutionalApproved === false || !isOrgAdmin || !isEnterprise;
  const profileLocked = institutionalApproved === false || !isOrgAdmin;

  useEffect(() => {
    if (!orgDoc) {
      setLoading(false);
      return;
    }
    const ft = orgDoc.featureToggles;
    if (ft && typeof ft === "object") {
      setToggles({ ...DEFAULT_TOGGLES, ...ft });
    }
    const cert = orgDoc.certificateConfig;
    if (cert && typeof cert === "object") {
      setCertEnabled(cert.enabled === true);
      setCertOrgName(cert.orgName || "");
      setCertLogoUrl(cert.orgLogoURL || "");
    }
    const ao = orgDoc.accessOption;
    setAccessOption(ACCESS_OPTIONS.some((o) => o.id === ao) ? ao : "full_platform");
    setInstituteName(orgDoc.organizationName ?? "");
    setInstituteLogoUrl(orgDoc.organizationLogo ?? "");
    if (orgDoc.organizationLogo) {
      setLogoPreviewUrl(orgDoc.organizationLogo);
    }
    setLoading(false);
  }, [orgDoc]);

  // Clean up logo preview blob URL on unmount
  useEffect(() => {
    return () => {
      if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
    };
  }, [logoPreviewUrl]);

  const handleToggle = async (key, value) => {
    if (!orgDoc?.id) return;
    const next = { ...toggles, [key]: value };
    setToggles(next);
    setSaving(true);
    try {
      await updateDoc(doc(firestore, "Institutional", orgDoc.id), {
        featureToggles: next,
        featureTogglesUpdatedAt: new Date().toISOString(),
      });
      toast.success("Setting updated.");
    } catch (err) {
      console.error(err);
      setToggles(toggles);
      toast.error("Failed to update.");
    } finally {
      setSaving(false);
    }
  };

  const saveCertificateConfig = async () => {
    if (!orgDoc?.id) return;
    setSaving(true);
    try {
      await updateDoc(doc(firestore, "Institutional", orgDoc.id), {
        certificateConfig: {
          enabled: certEnabled,
          orgName: (certOrgName || "").trim(),
          orgLogoURL: (certLogoUrl || "").trim(),
        },
        certificateConfigUpdatedAt: new Date().toISOString(),
      });
      toast.success("Certificate config saved.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to save certificate config.");
    } finally {
      setSaving(false);
    }
  };

  const saveAccessOption = async () => {
    if (!orgDoc?.id) return;
    setSaving(true);
    try {
      await updateDoc(doc(firestore, "Institutional", orgDoc.id), {
        accessOption,
        accessOptionUpdatedAt: new Date().toISOString(),
      });
      toast.success("Access option saved. Applies to all users in this institution.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to save access option.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (e.g. JPG, PNG)");
      return;
    }
    if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setLogoFile(file);
    setLogoPreviewUrl(URL.createObjectURL(file));
  };

  const clearLogo = () => {
    if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setLogoFile(null);
    setLogoPreviewUrl(instituteLogoUrl || "");
  };

  const saveInstituteProfile = async () => {
    if (!orgDoc?.id) return;
    setSaving(true);
    try {
      let organizationLogoUrl = instituteLogoUrl || "";
      if (logoFile) {
        const timestamp = Date.now();
        const ext = logoFile.name.split(".").pop() || "jpg";
        const storagePath = `Institutional/${orgDoc.id}/organizationLogo_${timestamp}.${ext}`;
        const storageRef = ref(storage, storagePath);
        await uploadBytes(storageRef, logoFile);
        organizationLogoUrl = await getDownloadURL(storageRef);
        setInstituteLogoUrl(organizationLogoUrl);
        setLogoFile(null);
        setLogoPreviewUrl(organizationLogoUrl);
      }
      const name = (instituteName || "").trim();
      await updateDoc(doc(firestore, "Institutional", orgDoc.id), {
        organizationName: name || null,
        organizationLogo: organizationLogoUrl || null,
      });
      await updateDoc(doc(firestore, "users", orgDoc.id), {
        name: name || "",
      });
      toast.success("Institute name and logo updated.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update institute profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="enterpriseSettings seatControl">
        <Toaster position="top-center" />
        <div className="seatControl__loading">Loading…</div>
      </div>
    );
  }

  return (
    <div className="enterpriseSettings seatControl">
      <Toaster position="top-center" />
      <div className="seatControl__header">
        <h1 className="seatControl__title">Enterprise settings</h1>
        <p className="seatControl__subtitle">
          {isEnterprise
            ? "Control visibility for export, analytics, branded certificates, org branding, and priority support."
            : "Update your institute profile. Other Enterprise settings are available only for Enterprise licenses."}
        </p>
      </div>

      {/* Institute profile (name & logo) – shown for both Advanced and Enterprise */}
      {orgDoc && (
        <div className="enterpriseSettings__card">
          <h2 className="enterpriseSettings__cardTitle">Institute profile</h2>
          <p className="enterpriseSettings__cardHint">
            Change the institute name and logo. These are stored in your Institutional profile and in the users collection (used for display across the platform).
          </p>
          <div className="enterpriseSettings__field">
            <label className="enterpriseSettings__label" htmlFor="instituteName">Institute name</label>
            <input
              id="instituteName"
              type="text"
              value={instituteName}
              onChange={(e) => setInstituteName(e.target.value)}
              placeholder="Enter institute name"
              disabled={profileLocked}
              className="enterpriseSettings__input"
            />
          </div>
          <div className="enterpriseSettings__field">
            <label className="enterpriseSettings__label">Institute logo</label>
            <div className="enterpriseSettings__logoRow">
              {(logoPreviewUrl || instituteLogoUrl) && (
                <div className="enterpriseSettings__logoPreview">
                  <img
                    src={logoPreviewUrl || instituteLogoUrl}
                    alt="Institute logo"
                    className="enterpriseSettings__logoImg"
                  />
                  {!profileLocked && (
                    <button
                      type="button"
                      className="enterpriseSettings__logoClear"
                      onClick={clearLogo}
                      aria-label="Clear logo"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
              {!profileLocked && (
                <label className="enterpriseSettings__logoUpload">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="enterpriseSettings__logoInput"
                  />
                  {logoFile ? "Change image" : "Upload image"}
                </label>
              )}
            </div>
          </div>
          {isOrgAdmin && (
            <button
              type="button"
              className="enterpriseSettings__saveBtn"
              onClick={saveInstituteProfile}
              disabled={profileLocked || saving}
            >
              {saving ? "Saving…" : "Save institute name and logo"}
            </button>
          )}
        </div>
      )}

      {/* Feature toggles card – Enterprise only */}
      {isEnterprise && (
      <div className="enterpriseSettings__card">
        <h2 className="enterpriseSettings__cardTitle">Feature toggles</h2>
        <p className="enterpriseSettings__cardHint">
          Enable or disable Enterprise features for your organization.
        </p>
        <div className="enterpriseSettings__toggles">
          {[
            { key: "exportEnabled", label: "Export (CSV / PDF)" },
            { key: "advancedAnalytics", label: "Advanced analytics visibility" },
            { key: "brandedCertificates", label: "Branded certificates" },
            { key: "orgBrandingOnDashboard", label: "Organization branding on dashboards" },
            // { key: "prioritySupport", label: "Priority support flag (internal routing)" },
          ].map(({ key, label }) => (
            <div key={key} className="enterpriseSettings__row">
              <span className="enterpriseSettings__label">{label}</span>
              <button
                type="button"
                className={`enterpriseSettings__switch ${toggles[key] ? "isOn" : ""}`}
                onClick={() => !isLocked && !saving && handleToggle(key, !toggles[key])}
                disabled={isLocked || saving}
                aria-pressed={toggles[key]}
              >
                <span className="enterpriseSettings__switchKnob" />
              </button>
            </div>
          ))}
        </div>
      </div>
      )}

      {/* Institutional access card */}
      {/* <div className="enterpriseSettings__card">
        <h2 className="enterpriseSettings__cardTitle">Institutional access (all users)</h2>
        <p className="enterpriseSettings__cardHint">
          Controls what platform areas are available to users in this institution (allUsers). Pre-built / scratch: redirect to stack; device/course-focused: only that section; full platform: everything.
        </p>
        <div className="enterpriseSettings__field">
          <label className="enterpriseSettings__label" htmlFor="accessOption">Access option</label>
          <select
            id="accessOption"
            value={accessOption}
            onChange={(e) => setAccessOption(e.target.value)}
            disabled={isLocked}
            className="enterpriseSettings__select"
          >
            {ACCESS_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        {isOrgAdmin && (
          <button
            type="button"
            className="enterpriseSettings__saveBtn"
            onClick={saveAccessOption}
            disabled={isLocked || saving}
          >
            {saving ? "Saving…" : "Save access option"}
          </button>
        )}
      </div> */}

      {/* Certificate configuration card */}
      {/* <div className="enterpriseSettings__card">
        <h2 className="enterpriseSettings__cardTitle">Certificate configuration</h2>
        <p className="enterpriseSettings__cardHint">Fixed layout; organization logo and name only.</p>
        <div className="enterpriseSettings__row">
          <span className="enterpriseSettings__label">Certificate branding (Enterprise)</span>
          <button
            type="button"
            className={`enterpriseSettings__switch ${certEnabled ? "isOn" : ""}`}
            onClick={() => !isLocked && setCertEnabled(!certEnabled)}
            disabled={isLocked}
            aria-pressed={certEnabled}
          >
            <span className="enterpriseSettings__switchKnob" />
          </button>
        </div>
        <div className="enterpriseSettings__field">
          <label>Organization name on certificates</label>
          <input
            type="text"
            value={certOrgName}
            onChange={(e) => setCertOrgName(e.target.value)}
            placeholder="Acme University"
            disabled={isLocked}
            className="enterpriseSettings__input"
          />
        </div>
        <div className="enterpriseSettings__field">
          <label>Organization logo URL</label>
          <input
            type="url"
            value={certLogoUrl}
            onChange={(e) => setCertLogoUrl(e.target.value)}
            placeholder="https://..."
            disabled={isLocked}
            className="enterpriseSettings__input"
          />
        </div>
        {isOrgAdmin && (
          <button
            type="button"
            className="enterpriseSettings__saveBtn"
            onClick={saveCertificateConfig}
            disabled={isLocked || saving}
          >
            {saving ? "Saving…" : "Save certificate config"}
          </button>
        )}
      </div> */}
    </div>
  );
}
