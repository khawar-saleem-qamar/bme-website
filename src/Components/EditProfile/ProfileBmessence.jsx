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

const ProfileBmessence = ({ userid }) => {
  const [activeModules, setActiveModules] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const navigate = useNavigate();

  const truncateByChars = (value, maxChars) => {
    if (!value) return "";
    const text = String(value).trim();
    if (text.length <= maxChars) return text;
    return `${text.slice(0, maxChars)}...`;
  };
  const truncateTitle = (title) => truncateByChars(title, 28);
  const truncateDescription = (description) => truncateByChars(description, 90);

  useEffect(() => {
    const fetchActive = async () => {
      if (!userid) {
        setActiveModules([]);
        return;
      }
      try {
        const userDocRef = doc(firestore, "users", userid);
        const userSnap = await getDoc(userDocRef);
        const activeBmessenceIds = userSnap.exists()
          ? (userSnap.data().active_bmessence || []).map(String)
          : [];

        const modulesSnap = await getDocs(
          collection(firestore, "bmessence_module"),
        );
        const rawModules = modulesSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        const normalizedModules = rawModules
          .map((m) => {
            if (m.type === "slot") {
              const v = m.video || {};
              return {
                id: m.id,
                type: "slot",
                title: v.title,
                thumbnailUrl: v.thumbnailUrl,
                description: v.description || "",
                pdf: m.pdf || null,
              };
            }
            if (m.type === "pdf") {
              return {
                id: m.id,
                type: "pdf",
                title: m.title,
                thumbnailUrl: m.thumbnailUrl,
                description: m.description || "",
                pdf: m.pdf || { pdfUrl: m.pdfUrl, pageCount: m.pageCount },
              };
            }
            return null;
          })
          .filter(
            (m) =>
              m &&
              m.id &&
              (m.title || m.thumbnailUrl) &&
              (m.pdf?.pdfUrl || m.pdf?.pageCount),
          );

        const withProgress = await Promise.all(
          normalizedModules.map(async (mod) => {
            try {
              const progressRef = doc(
                firestore,
                "bmessence_pdf_progress",
                `${userid}_${mod.id}`,
              );
              const progressSnap = await getDoc(progressRef);
              let progressPercent = 0;
              if (progressSnap.exists()) {
                const data = progressSnap.data();
                if (data.completed) {
                  progressPercent = 100;
                } else {
                  const total = mod.pdf?.pageCount ?? 0;
                  const last = data.lastReadPageIndex ?? -1;
                  if (total > 0) {
                    progressPercent = Math.min(
                      100,
                      Math.round(((last + 1) / total) * 100),
                    );
                  }
                }
              }
              return {
                ...mod,
                progressPercent: Math.min(100, Math.max(0, progressPercent)),
              };
            } catch {
              return { ...mod, progressPercent: 0 };
            }
          }),
        );

        const active = withProgress.filter(
          (mod) =>
            mod.progressPercent > 0 ||
            activeBmessenceIds.includes(String(mod.id)),
        );
        setActiveModules(active);
      } catch (error) {
        console.error("Error fetching active BMEssence:", error);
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
            Active BMEssence Guides<span className="semi">:</span>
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
                navigate(`/bmessence-series?tab=pdf&moduleId=${mod.id}`)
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
                      value={mod.progressPercent}
                      text={`${mod.progressPercent}%`}
                      styles={buildStyles({
                        textColor: "#fff",
                        pathColor: "#0090FF",
                        trailColor: "#2f3d54",
                        textSize: "16px",
                      })}
                      strokeWidth={15}
                    />
                    <span>Guide</span>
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
          {showAll ? "Show fewer BMEssence" : "Show all active BMEssence"}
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

export default ProfileBmessence;
