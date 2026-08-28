import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";
import "./devicePresentation.css";

export default function DevicePresentation() {
  const { device, deviceId } = useParams();
  const [pdfUrl, setPdfUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scale, setScale] = useState(1.0);

  useEffect(() => {
    const fetchPresentationPdf = async () => {
      if (!device || !deviceId) {
        setError("Device or Device ID is missing");
        setLoading(false);
        return;
      }

      try {
        const docRef = doc(firestore, "products", deviceId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          const presentationUrl = data?.presentationMode;
          if (presentationUrl) {
            setPdfUrl(presentationUrl);
          } else {
            setError("No presentation PDF found for this device");
          }
        } else {
          setError("No such device document found");
        }
      } catch (err) {
        console.error("Error fetching presentation PDF:", err);
        setError("Failed to load presentation PDF");
      } finally {
        setLoading(false);
      }
    };

    fetchPresentationPdf();
  }, [device, deviceId]);

  const handleZoomIn = () => {
    setScale((prevScale) => Math.min(prevScale + 0.1, 1.0)); // Max scale is 1.0 (100%)
  };

  const handleZoomOut = () => {
    setScale((prevScale) => Math.max(prevScale - 0.1, 0.1)); // Min scale is 0.1 (10%)
  };

  return (
    <div className="device-presentation-main">
      {loading && (
        <div className="loading-overlay">
          <div className="loading-content">
            <div className="spinner"></div>
            <p>Loading PDF...</p>
          </div>
        </div>
      )}
      {error && (
        <div className="error-overlay">
          <div className="error-content">
            <p>{error}</p>
          </div>
        </div>
      )}
      {pdfUrl && (
        <div className="device-presentation">
          <div className="toolbar">
            {/* <div className="toolbar-content">
              <button
                onClick={handleZoomOut}
                disabled={scale <= 0.1}
                className="zoom-button zoom-out"
              >
                Zoom Out
              </button>
              <span className="zoom-level">{Math.round(scale * 100)}%</span>
              <button
                onClick={handleZoomIn}
                disabled={scale >= 1.0}
                className="zoom-button zoom-in"
              >
                Zoom In
              </button>
            </div> */}
          </div>
          <div className="pdf-container">
           <div className="pdf-container">
  <div className="pdf-overlay"  onContextMenu={(e) => e.preventDefault()}> <p>The Standard of Biomedical Engineering Education <span>.</span></p></div>
  <div className="pdf-page" style={{ transform: `scale(${scale})` }}>
    <object
      data={`${pdfUrl}#zoom=70`}
      type="application/pdf"
      width="100%"
      height="100%"
      className="pdf-object"
    ></object>
  </div>
</div>
          </div>
        </div>
      )}
    </div>
  );
}


// import { useParams } from "react-router-dom";
// import { useEffect, useState } from "react";
// import { doc, getDoc } from "firebase/firestore";
// import { firestore } from "../../../firebase";
// import { Document, Page, pdfjs } from "react-pdf";
// import "./devicePresentation.css";

// // Set PDF.js worker
// pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

// export default function DevicePresentation() {
//   const { device, deviceId } = useParams();
//   const [pdfUrl, setPdfUrl] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState(null);
//   const [numPages, setNumPages] = useState(null);
//   const [scale, setScale] = useState(1.0); // Default to max zoom (100%)

//   useEffect(() => {
//     const fetchPresentationPdf = async () => {
//       if (!device || !deviceId) {
//         setError("Device or Device ID is missing");
//         setLoading(false);
//         return;
//       }

//       try {
//         const docRef = doc(firestore, "products", deviceId);
//         const docSnap = await getDoc(docRef);

//         if (docSnap.exists()) {
//           const data = docSnap.data();
//           const presentationUrl = data?.presentationMode;
//           if (presentationUrl) {
//             setPdfUrl(presentationUrl);
//           } else {
//             setError("No presentation PDF found for this device");
//           }
//         } else {
//           setError("No such device document found");
//         }
//       } catch (err) {
//         console.error("Error fetching presentation PDF:", err);
//         setError("Failed to load presentation PDF");
//       } finally {
//         setLoading(false);
//       }
//     };

//     fetchPresentationPdf();
//   }, [device, deviceId]);

//   const onDocumentLoadSuccess = ({ numPages }) => {
//     setNumPages(numPages);
//   };

//   const handleZoomIn = () => {
//     setScale((prevScale) => Math.min(prevScale + 0.1, 1.0)); // Max scale is 1.0 (100%)
//   };

//   const handleZoomOut = () => {
//     setScale((prevScale) => Math.max(prevScale - 0.1, 0.1)); // Min scale is 0.1 (10%)
//   };

//   return (
//     <div className="device-presentation-main">
//       {loading && (
//         <div className="loading-overlay">
//           <div className="loading-content">
//             <div className="spinner"></div>
//             <p>Loading PDF...</p>
//           </div>
//         </div>
//       )}
//       {error && (
//         <div className="error-overlay">
//           <div className="error-content">
//             <p>{error}</p>
//           </div>
//         </div>
//       )}
//       {pdfUrl && (
//         <div className="device-presentation">
//           <div className="toolbar">
//             <div className="toolbar-content">
//               <button
//                 onClick={handleZoomOut}
//                 disabled={scale <= 0.1}
//                 className="zoom-button zoom-out"
//               >
//                 Zoom Out
//               </button>
//               <span className="zoom-level">{Math.round(scale * 100)}%</span>
//               <button
//                 onClick={handleZoomIn}
//                 disabled={scale >= 1.0}
//                 className="zoom-button zoom-in"
//               >
//                 Zoom In
//               </button>
//             </div>
//           </div>
//           <div className="pdf-container">
//             <Document
//               file={pdfUrl}
//               onLoadSuccess={onDocumentLoadSuccess}
//               loading={<div></div>}
//               error={<div>Error loading PDF</div>}
//             >
//               {Array.from(new Array(numPages), (el, index) => (
//                 <Page
//                   key={`page_${index + 1}`}
//                   pageNumber={index + 1}
//                   renderTextLayer={false}
//                   renderAnnotationLayer={false}
//                   className="pdf-page"
//                   scale={scale}
//                   width={window.innerWidth}
//                 />
//               ))}
//             </Document>
           
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }