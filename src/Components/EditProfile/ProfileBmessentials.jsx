import img from "../../assets/prosthetic.png";
import double_arrow from "../../assets/double_arrow.svg";
import "./Courses.css";
import "react-circular-progressbar/dist/styles.css";
import { CircularProgressbar, buildStyles } from "react-circular-progressbar";
import { firestore } from "../../firebase";
import { doc, getDoc, getDocs, collection } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaAngleDoubleRight, FaAngleDoubleLeft } from "react-icons/fa";

function normalizeBmessentialModules(rawModules) {
  return rawModules
    .map((m) => {
      if (m.type === "slot") {
        const video = m.video || {};
        return {
          id: m.id,
          type: "slot",
          title: video.title,
          thumbnailUrl: video.thumbnailUrl,
          videoUrl: video.videoUrl,
          videoDuration: video.videoDuration,
          description: video.description,
          pdf: m.pdf || null,
        };
      }
      if (m.type === "video") {
        return {
          id: m.id,
          type: "video",
          title: m.title,
          thumbnailUrl: m.thumbnailUrl,
          videoUrl: m.videoUrl,
          videoDuration: m.videoDuration,
          description: m.description,
          pdf: null,
        };
      }
      if (m.type === "pdf") {
        return {
          id: m.id,
          type: "pdf",
          title: m.title,
          thumbnailUrl: m.thumbnailUrl,
          description: m.description,
          pdf: m.pdf || {
            pdfUrl: m.pdfUrl,
            pageCount: m.pageCount,
            fileName: m.fileName,
          },
        };
      }
      return null;
    })
    .filter(
      (m) =>
        m &&
        m.id &&
        (m.title || m.thumbnailUrl || m.videoUrl || m.pdf?.pdfUrl),
    );
}

function computeProgress(mod, videoProgressSnap, pdfProgressSnap) {
  let videoProgressPercent = 0;
  if (videoProgressSnap.exists()) {
    videoProgressPercent = Number(
      videoProgressSnap.data().progressPercent ?? 0,
    );
  }
  let pdfProgressPercent = 0;
  if (pdfProgressSnap.exists()) {
    const data = pdfProgressSnap.data() || {};
    if (data.completed === true) {
      pdfProgressPercent = 100;
    } else {
      const total = Number(mod?.pdf?.pageCount ?? mod?.pageCount ?? 0);
      const last = Number(data.lastReadPageIndex ?? -1);
      if (total > 0 && last >= 0) {
        const raw = ((last + 1) / total) * 100;
        pdfProgressPercent = Math.min(100, Math.max(0, Math.round(raw)));
        if (raw > 0 && pdfProgressPercent === 0) pdfProgressPercent = 1;
      }
    }
  }
  return { videoProgressPercent, pdfProgressPercent };
}

function computeCompletionFlags(mod, videoProgressPercent, pdfProgressPercent) {
  const isPdfOnly = mod.type === "pdf";
  const hasPdf = !!(mod.pdf?.pdfUrl || mod.pdf?.pdf) || isPdfOnly;
  const hasVideo = !isPdfOnly && !!(mod.videoUrl || mod.videoDuration);

  let isCompleted = false;
  if (isPdfOnly) {
    isCompleted = pdfProgressPercent >= 90;
  } else if (hasVideo && hasPdf) {
    isCompleted = videoProgressPercent >= 100 && pdfProgressPercent >= 90;
  } else if (hasVideo) {
    isCompleted = videoProgressPercent >= 100;
  } else {
    isCompleted = pdfProgressPercent >= 90;
  }

  const started = videoProgressPercent > 0 || pdfProgressPercent > 0;
  const isActive =
    (!isCompleted && started) ||
    (hasVideo && !hasPdf && videoProgressPercent >= 100);

  return { isCompleted, isActive };
}

const ProfileBmessentials = ({ userid }) => {
  const [activeModules, setActiveModules] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const navigate = useNavigate();

  const truncateByChars = (value, maxChars) => {
    if (!value) return "";
    const text = String(value).trim();
    if (text.length <= maxChars) return text;
    return `${text.slice(0, maxChars)}...`;
  };
  const truncateTitle = (title) => truncateByChars(title, 23);
  const truncateDescription = (description) => truncateByChars(description, 50);

  useEffect(() => {
    const fetchActive = async () => {
      if (!userid) {
        setActiveModules([]);
        return;
      }
      try {
        const modulesSnap = await getDocs(
          collection(firestore, "bmessential_module"),
        );
        const rawModules = modulesSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        const filtered = normalizeBmessentialModules(rawModules);

        const withProgress = await Promise.all(
          filtered.map(async (mod) => {
            try {
              const videoRef = doc(
                firestore,
                "bmessentials_video_progress",
                `${userid}_${mod.id}`,
              );
              const pdfRef = doc(
                firestore,
                "bmessentials_pdf_progress",
                `${userid}_${mod.id}`,
              );
              const [videoSnap, pdfSnap] = await Promise.all([
                getDoc(videoRef),
                getDoc(pdfRef),
              ]);

              const { videoProgressPercent, pdfProgressPercent } =
                computeProgress(mod, videoSnap, pdfSnap);
              const { isCompleted, isActive } = computeCompletionFlags(
                mod,
                videoProgressPercent,
                pdfProgressPercent,
              );

              return {
                ...mod,
                videoProgressPercent: Math.round(videoProgressPercent),
                pdfProgressPercent: Math.round(pdfProgressPercent),
                isCompleted,
                isActive,
              };
            } catch {
              return {
                ...mod,
                videoProgressPercent: 0,
                pdfProgressPercent: 0,
                isCompleted: false,
                isActive: false,
              };
            }
          }),
        );

        setActiveModules(withProgress.filter((m) => m.isActive));
      } catch (error) {
        console.error("Error fetching active BMEssentials:", error);
        setActiveModules([]);
      }
    };

    fetchActive();
  }, [userid]);

  const displayed = showAll ? activeModules : activeModules.slice(0, 6);

  return (
    <div className="courses-container">
      <div className="courses-heading">
        <div className="edit-header">
          <h3>
            Active BMEssentials<span className="semi">:</span>
          </h3>
        </div>
      </div>

      <div className="courses-section-edit-profile">
        {displayed.map((mod, index) => (
          <div key={mod.id} className="course-card-wrapper">
            <div
              className="course-card"
              style={{
                border: "1px solid #0090FFB2",
                boxShadow: "0 0 6px 3px #0090FFB2",
                cursor: "pointer",
              }}
              onClick={() =>
                navigate(
                  `/bmessentials-series?tab=progress&moduleId=${mod.id}`,
                )
              }
            >
              <div className="card-container">
                <div className="card-image">
                  <img
                    src={mod.thumbnailUrl || img}
                    height={102}
                    width={134}
                    alt={mod.title}
                    style={{ objectFit: "cover", borderRadius: "10px" }}
                  />
                </div>
                <div className="info">
                  <h3>{truncateTitle(mod.title)}</h3>
                  <p>{truncateDescription(mod.description)}</p>
                </div>
                <div className="percentage">
                  <div className="quizes">
                    <CircularProgressbar
                      value={mod.videoProgressPercent}
                      text={`${mod.videoProgressPercent}%`}
                      styles={buildStyles({
                        textColor: "#fff",
                        pathColor: "#0090FF",
                        trailColor: "#2f3d54",
                        textSize: "16px",
                      })}
                      strokeWidth={15}
                    />
                    <span>Video</span>
                  </div>
                  <div className="course">
                    <CircularProgressbar
                      value={mod.pdfProgressPercent}
                      text={`${mod.pdfProgressPercent}%`}
                      styles={buildStyles({
                        textColor: "#fff",
                        pathColor: "#0090FF",
                        trailColor: "#2f3d54",
                        textSize: "16px",
                      })}
                      strokeWidth={15}
                    />
                    <span>PDF</span>
                  </div>
                </div>
              </div>
            </div>
            {index % 3 !== 2 && index < displayed.length - 1 && (
              <img className="double-arrows" src={double_arrow} alt="arrow" />
            )}
          </div>
        ))}
      </div>

      <hr
        style={{ backgroundColor: "#004B8580", height: "2px", border: "none" }}
      />
      <div
        className="show-all"
        onClick={() => setShowAll(!showAll)}
        style={{ cursor: "pointer" }}
      >
        <p>
          {showAll
            ? "Show fewer BMEssentials"
            : "Show all active BMEssentials"}
        </p>
        {showAll ? (
          <FaAngleDoubleLeft className="more-button" />
        ) : (
          <FaAngleDoubleRight className="more-button" />
        )}
      </div>
    </div>
  );
};

export default ProfileBmessentials;
