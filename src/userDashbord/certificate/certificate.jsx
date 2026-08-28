import { useState, useEffect } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import "./certificate.css";
import { firestore } from "../../firebase";
import { useEnterpriseFeatureTogglesContext } from "../../contexts/EnterpriseFeatureTogglesContext";

export default function Certificate() {
  const userId = localStorage.getItem("uid");
  const { isEnterprise, featureToggles, certificateConfig } = useEnterpriseFeatureTogglesContext();
  const allowExport = !isEnterprise || featureToggles.exportEnabled === true;
  const showBranding = isEnterprise && featureToggles.brandedCertificates === true && certificateConfig?.enabled;
  const [certificates, setCertificates] = useState([]);
  const [selectedCert, setSelectedCert] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCertificates = async () => {
      try {
        const q = query(
          collection(firestore, "certificateApplications"),
          where("userId", "==", userId)
        );
        const querySnapshot = await getDocs(q);
        const certData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        // Filter certificates to only include those with status "approved"
        const approvedCerts = certData.filter(cert => cert.status === "approved");
        setCertificates(approvedCerts);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching certificates:", error);
        setLoading(false);
      }
    };

    if (userId) {
      fetchCertificates();
    }
  }, [userId]);

  const openDialog = (cert) => {
    setSelectedCert(cert);
  };

  const closeDialog = () => {
    setSelectedCert(null);
  };

  const downloadPDF = (url, title) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = `${title}_certificate.pdf`;
    link.click();
  };

  return (
    <div className="resourcesDashboard">
      {showBranding && (certificateConfig?.orgName || certificateConfig?.orgLogoURL) && (
        <div className="certificateOrgBranding">
          {certificateConfig.orgLogoURL && (
            <img src={certificateConfig.orgLogoURL} alt="" className="certificateOrgBranding__logo" />
          )}
          {certificateConfig.orgName && (
            <span className="certificateOrgBranding__name">{certificateConfig.orgName}</span>
          )}
        </div>
      )}
      <h1 className="dashboardTitle"></h1>
      {loading ? (
        <div className="loading"></div>
      ) : certificates.length === 0 ? (
       <div className="noCertificatess"> <p className="noCertificates">No certificates found.</p></div>
      ) : (
        <div className="certificateGrid">
          {certificates.map((cert) => (
            <div key={cert.id} className="certificateCard" onClick={() => openDialog(cert)}>
              <div className="certificatePreview">
                <iframe
                  src={`${cert.certificateUrl}#page=1&zoom=1`}
                  title={`${cert.courseTitle} Preview`}
                  className="pdfPreview"
                />
              </div>
              <h2 className="courseTitle">{cert.courseTitle}</h2>
              <p className="appliedDate">
                Applied: {new Date(cert.appliedAt).toLocaleDateString()}
              </p>
              <p className="status">Status: {cert.status}</p>
            </div>
          ))}
        </div>
      )}

      {selectedCert && (
        <div className="dialogOverlay" onClick={closeDialog}>
          <div className="dialogBox" onClick={(e) => e.stopPropagation()}>
            <button className="closeButton" onClick={closeDialog}>
              ×
            </button>
            <h2 className="dialogTitle">{selectedCert.courseTitle}</h2>
            <iframe
              src={selectedCert.certificateUrl}
              title={`${selectedCert.courseTitle} Certificate`}
              className="pdfViewer"
            />
            {allowExport && (
              <div className="dialogActions">
                <button
                  className="downloadButton"
                  onClick={() =>
                    downloadPDF(selectedCert.certificateUrl, selectedCert.courseTitle)
                  }
                >
                  Download PDF
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}