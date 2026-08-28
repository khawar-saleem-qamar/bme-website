import img from "../../assets/prosthetic.png";
import double_arrow from "../../assets/double_arrow.svg";
import "./Courses.css";
import "react-circular-progressbar/dist/styles.css";
import { CircularProgressbar, buildStyles } from "react-circular-progressbar";
import { firestore } from "../../firebase";
import { doc, getDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaAngleDoubleRight, FaAngleDoubleLeft } from "react-icons/fa";

const TOTAL_TOPICS_COUNT = 13;

const ProfileDevices = ({ userid }) => {
  const [activeDevices, setActiveDevices] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchActiveDevices = async () => {
      if (!userid) {
        setActiveDevices([]);
        return;
      }
      try {
        const userDocRef = doc(firestore, "users", userid);
        const userDocSnap = await getDoc(userDocRef);

        if (!userDocSnap.exists()) {
          setActiveDevices([]);
          return;
        }

        const userData = userDocSnap.data();
        const activeDeviceIds = userData.activeDevices || [];

        if (activeDeviceIds.length === 0) {
          setActiveDevices([]);
          return;
        }

        const devicesData = await Promise.all(
          activeDeviceIds.map(async (deviceId) => {
            const deviceDocRef = doc(firestore, "products", deviceId);
            const deviceDocSnap = await getDoc(deviceDocRef);

            if (!deviceDocSnap.exists()) return null;

            const deviceData = deviceDocSnap.data();
            const topicsRead = deviceData.topicsRead || [];
            const topicsWithUserId = topicsRead.filter(
              (topic) => topic.userId === userid,
            ).length;
            const topicCompletionPercentage =
              TOTAL_TOPICS_COUNT > 0
                ? Math.round((topicsWithUserId / TOTAL_TOPICS_COUNT) * 100)
                : 0;

            return {
              deviceId,
              productName: deviceData.productName || "",
              description: deviceData.description || "",
              thumbnail: deviceData.thumbnail || "",
              topicCompletionPercentage,
            };
          }),
        );

        setActiveDevices(devicesData.filter(Boolean));
      } catch (error) {
        console.error("Error fetching active devices:", error);
        setActiveDevices([]);
      }
    };

    fetchActiveDevices();
  }, [userid]);

const truncateDescription = (description) => {
  if (!description) return "";

  const maxChars = 85; // You can change this number

  if (description.length > maxChars) {
    return description.slice(0, maxChars).trim() + "...";
  }

  return description;
};

const truncateTitle = (description) => {
  if (!description) return "";

  const maxChars = 20; // You can change this number

  if (description.length > maxChars) {
    return description.slice(0, maxChars).trim() + "...";
  }

  return description;
};

  const displayedDevices = showAll ? activeDevices : activeDevices.slice(0, 6);

  return (
    <div className="courses-container">
      <div className="courses-heading">
        <div className="edit-header">
          <h3>
            Active Devices From BMEssentia<span className="semi">:</span>
          </h3>
        </div>
      </div>

      <div className="courses-section-edit-profile">
        {displayedDevices.length > 0 ? (
          displayedDevices.map((device, index) => (
            <div key={device.deviceId} className="course-card-wrapper">
              <div
                className="course-card"
                style={{
                  border: "1px solid #0090FFB2",
                  boxShadow: "0 0 6px 3px #0090FFB2",
                  cursor: "pointer",
                }}
                onClick={() =>
                  navigate(
                    `/device-details/a/${device.deviceId}/overview/device`,
                  )
                }
              >
                <div className="card-container">
                  <div className="card-image">
                    <img
                      src={device.thumbnail || img}
                      height={102}
                      width={134}
                      alt={device.productName}
                      style={{ objectFit: "cover", borderRadius: "10px" }}
                    />
                  </div>
                  <div className="info">
                    <h3>{truncateTitle(device.productName)}</h3>
                    <p>{truncateDescription(device.description)}</p>
                  </div>
                  <div className="percentage">
                   
                    <div className="course">
                      <CircularProgressbar
                        value={device.topicCompletionPercentage}
                        text={`${device.topicCompletionPercentage}%`}
                        styles={buildStyles({
                          textColor: "#fff",
                          pathColor: "#0090FF",
                          trailColor: "#2f3d54",
                          textSize: "16px",
                        })}
                        strokeWidth={15}
                      />
                      <span>Device</span>
                    </div>
                  </div>
                </div>
              </div>
              {index % 3 !== 2 && index < displayedDevices.length - 1 && (
                <img
                  className="double-arrows"
                  src={double_arrow}
                  alt="arrow"
                />
              )}
            </div>
          ))
        ) : (
          <p style={{ color: "#8899aa", fontFamily: "Poppins", margin: "10px 0" }}>
            No active devices
          </p>
        )}
      </div>

      {activeDevices.length > 6 && (
        <>
          <hr
            style={{
              backgroundColor: "#004B8580",
              height: "2px",
              border: "none",
            }}
          />
          <div
            className="show-all"
            onClick={() => setShowAll(!showAll)}
            style={{ cursor: "pointer" }}
          >
            <p>
              {showAll ? "Show fewer devices" : "Show all active devices"}
            </p>
            {showAll ? (
              <FaAngleDoubleLeft className="more-button" />
            ) : (
              <FaAngleDoubleRight className="more-button" />
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default ProfileDevices;
