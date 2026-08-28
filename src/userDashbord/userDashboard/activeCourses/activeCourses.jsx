import { useEffect, useMemo, useState } from "react";
import {
  getDoc,
  doc,
  query,
  collection,
  where,
  getDocs,
} from "firebase/firestore";
import "./activeCourses.css";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import Slider from "react-slick";
import { useNavigate } from "react-router-dom";
import { firestore } from "../../../firebase";
import { useUserPrebuildStack } from "../../../hooks/useUserPrebuildStack";
import {
  getCourseDisplayTitle,
  courseTitleInStack,
  courseTitlesMatch,
} from "../../../utils/courseTitles";

function norm(s) {
  return (s || "").trim();
}

function deviceNameInStack(stackData, productName) {
  if (!stackData) return true;
  const t = norm(productName);
  if (!t) return false;
  return (stackData.devices || []).some((d) => norm(d) === t);
}

function bmessentialsInStack(stackData, moduleId, moduleTitle = "") {
  if (!stackData) return true;
  const list = stackData.bmessentials || [];
  const id = norm(String(moduleId));
  const title = norm(String(moduleTitle));
  return list.some((x) => {
    const s = norm(String(x));
    return s === id || (!!title && (s === title || courseTitlesMatch(x, title)));
  });
}

function bmessenceInStack(stackData, moduleId, moduleTitle = "") {
  if (!stackData) return true;
  const list = stackData.bmessence || [];
  const id = norm(String(moduleId));
  const title = norm(String(moduleTitle));
  return list.some((x) => {
    const s = norm(String(x));
    return s === id || (!!title && (s === title || courseTitlesMatch(x, title)));
  });
}

function ActiveCoursesSliders({ institutionalApproved } = {}) {
  const [savedCourses, setSavedCourses] = useState([]);
  const [savedDevices, setSavedDevices] = useState([]);
  const [savedBmessentials, setSavedBmessentials] = useState([]);
  const [savedBmessence, setSavedBmessence] = useState([]);
  const [loading, setLoading] = useState(true);
  const userId = localStorage.getItem("uid");
  const navigate = useNavigate();
  const { stackData, stackId, subscriptionPlan } = useUserPrebuildStack();
  const isYearlyUser = subscriptionPlan === "yearly";

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        const userDocRef = doc(firestore, "users", userId);
        const userDocSnap = await getDoc(userDocRef);

        if (!userDocSnap.exists()) {
          console.error("User document not found");
          setLoading(false);
          return;
        }

        const userData = userDocSnap.data();

        // Fetch saved courses
        const savedCourseIds = userData.saved_courses || [];
        if (savedCourseIds.length > 0) {
          const coursesQuery = query(
            collection(firestore, "courses"),
            where("courseId", "in", savedCourseIds)
          );
          const coursesSnapshot = await getDocs(coursesQuery);
          const coursesData = coursesSnapshot.docs
            .map((doc) => ({
              courseId: doc.data().courseId,
              courseName: getCourseDisplayTitle(doc.data()),
              courseDescription: doc.data().description,
              coverImage: doc.data().icon,
              isDeleted: doc.data().isDeleted,
            }))
            .filter((course) => course.isDeleted !== true); // Filter out deleted courses
          setSavedCourses(coursesData);
        } else {
          setSavedCourses([]);
        }

        // Fetch saved devices
        const savedDeviceIds = userData.saved_devices || [];
        if (savedDeviceIds.length > 0) {
          const devicesQuery = query(
            collection(firestore, "products"),
            where("ID", "in", savedDeviceIds)
          );
          const devicesSnapshot = await getDocs(devicesQuery);
          const devicesData = devicesSnapshot.docs.map((doc) => ({
            deviceId: doc.data().ID,
            deviceName: doc.data().productName,
            deviceDescription: doc.data().description,
            thumbnail: doc.data().thumbnail,
          }));
          setSavedDevices(devicesData);
        } else {
          setSavedDevices([]);
        }

        // Fetch saved BMEssentials (module ids from user, then get each module doc)
        const savedBmessentialIds = userData.saved_bmessentials || [];
        if (savedBmessentialIds.length > 0) {
          const bmessentialPromises = savedBmessentialIds.map(async (modId) => {
            const modRef = doc(firestore, "bmessential_module", modId);
            const modSnap = await getDoc(modRef);
            if (!modSnap.exists()) return null;
            const m = { id: modSnap.id, ...modSnap.data() };
            if (m.type === "slot" && m.video) {
              return {
                id: m.id,
                title: m.video.title,
                thumbnailUrl: m.video.thumbnailUrl,
                description: m.video.description || "",
              };
            }
            if (m.type === "video") {
              return {
                id: m.id,
                title: m.title,
                thumbnailUrl: m.thumbnailUrl,
                description: m.description || "",
              };
            }
            return {
              id: m.id,
              title: m.title || "",
              thumbnailUrl: m.thumbnailUrl || "",
              description: m.description || "",
            };
          });
          const bmessentialData = (await Promise.all(bmessentialPromises)).filter(Boolean);
          setSavedBmessentials(bmessentialData);
        } else {
          setSavedBmessentials([]);
        }

        const savedBmessenceIds = userData.saved_bmessence || [];
        if (savedBmessenceIds.length > 0) {
          const bmessencePromises = savedBmessenceIds.map(async (modId) => {
            const modRef = doc(firestore, "bmessence_module", modId);
            const modSnap = await getDoc(modRef);
            if (!modSnap.exists()) return null;
            const m = { id: modSnap.id, ...modSnap.data() };
            if (m.type === "slot" && m.video) {
              return {
                id: m.id,
                title: m.video.title,
                thumbnailUrl: m.video.thumbnailUrl,
                description: m.video.description || "",
              };
            }
            if (m.type === "pdf") {
              return {
                id: m.id,
                title: m.title,
                thumbnailUrl: m.thumbnailUrl,
                description: m.description || "",
              };
            }
            return {
              id: m.id,
              title: m.title || "",
              thumbnailUrl: m.thumbnailUrl || "",
              description: m.description || "",
            };
          });
          const bmessenceData = (await Promise.all(bmessencePromises)).filter(Boolean);
          setSavedBmessence(bmessenceData);
        } else {
          setSavedBmessence([]);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };

    if (userId) {
      fetchData();
    }
  }, [userId]);

  const visibleSavedCourses = useMemo(() => {
    if (isYearlyUser || !stackId || !stackData) return savedCourses;
    return savedCourses.filter((c) =>
      courseTitleInStack(stackData, c.courseName),
    );
  }, [savedCourses, stackData, stackId, isYearlyUser]);

  const visibleSavedDevices = useMemo(() => {
    if (isYearlyUser || !stackId || !stackData) return savedDevices;
    return savedDevices.filter((d) =>
      deviceNameInStack(stackData, d.deviceName),
    );
  }, [savedDevices, stackData, stackId, isYearlyUser]);

  const visibleSavedBmessentials = useMemo(() => {
    if (isYearlyUser || !stackId || !stackData) return savedBmessentials;
    return savedBmessentials.filter((m) =>
      bmessentialsInStack(stackData, m.id, m.title),
    );
  }, [savedBmessentials, stackData, stackId, isYearlyUser]);

  const visibleSavedBmessence = useMemo(() => {
    if (isYearlyUser || !stackId || !stackData) return savedBmessence;
    return savedBmessence.filter((m) =>
      bmessenceInStack(stackData, m.id, m.title),
    );
  }, [savedBmessence, stackData, stackId, isYearlyUser]);

  // Dynamic slider settings for courses
  const courseSliderSettings = {
    dots: false,
    infinite: visibleSavedCourses.length > 1,
    speed: 500,
    slidesToShow: visibleSavedCourses.length >= 2 ? 2 : 1,
    slidesToScroll: 1,
    arrows: visibleSavedCourses.length > 1,
    autoplay: visibleSavedCourses.length >= 2,
    autoplaySpeed: 3000,
    responsive: [
      {
        breakpoint: 600,
        settings: {
          slidesToShow: 1,
        },
      },
    ],
  };

  // Dynamic slider settings for devices
  const deviceSliderSettings = {
    dots: false,
    infinite: visibleSavedDevices.length > 1,
    speed: 500,
    slidesToShow: visibleSavedDevices.length >= 2 ? 2 : 1,
    slidesToScroll: 1,
    arrows: visibleSavedDevices.length > 1,
    autocomplete: visibleSavedDevices.length >= 2,
    autoplaySpeed: 3000,
    responsive: [
      {
        breakpoint: 600,
        settings: {
          slidesToShow: 1,
        },
      },
    ],
  };

  // Dynamic slider settings for saved BMEssentials
  const bmessenceSliderSettings = {
    dots: false,
    infinite: visibleSavedBmessence.length > 1,
    speed: 500,
    slidesToShow: visibleSavedBmessence.length >= 2 ? 2 : 1,
    slidesToScroll: 1,
    arrows: visibleSavedBmessence.length > 1,
    autoplay: visibleSavedBmessence.length >= 2,
    autoplaySpeed: 3000,
    responsive: [
      {
        breakpoint: 600,
        settings: {
          slidesToShow: 1,
        },
      },
    ],
  };

  const bmessentialsSliderSettings = {
    dots: false,
    infinite: visibleSavedBmessentials.length > 1,
    speed: 500,
    slidesToShow: visibleSavedBmessentials.length >= 2 ? 2 : 1,
    slidesToScroll: 1,
    arrows: visibleSavedBmessentials.length > 1,
    autoplay: visibleSavedBmessentials.length >= 2,
    autoplaySpeed: 3000,
    responsive: [
      {
        breakpoint: 600,
        settings: {
          slidesToShow: 1,
        },
      },
    ],
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  const truncateDescription = (description) => {
    return description.split(" ").slice(0, 11).join(" ") + "...";
  };

  const handleCourseNavigate = (courseId, title) => {
    if (institutionalApproved === false) return;
    navigate(`/course-intro/${courseId}/${title}`);
  };

  const handleDeviceNavigate = (deviceId) => {
    if (institutionalApproved === false) return;
    navigate(`/device-introduction/${deviceId}`);
  };

  const handleBmessentialNavigate = (moduleId) => {
    if (institutionalApproved === false) return;
    navigate(`/bmessentials-series?tab=progress&moduleId=${moduleId}`);
  };

  const handleBmessenceNavigate = (moduleId) => {
    if (institutionalApproved === false) return;
    navigate(`/bmessence-series?tab=pdf&moduleId=${moduleId}`);
  };

  return (
    <div className="activeCoursesSliderMain">
      {/* Saved Courses Slider */}
      <div className="activeCoursesSlider">
        <div className="activeCoursesSliderHeading">
          <p>
            Saved Courses <span>!</span>
          </p>
        </div>
        <div className="activeCoursesSliderComp">
          {visibleSavedCourses.length === 0 ? (
            <p className="noSavedDevices">No saved courses found.</p>
          ) : (
            <Slider {...courseSliderSettings}>
              {visibleSavedCourses.map((course) => (
                <div
                  key={course.courseId}
                  className="activeCourseSliderCardComp"
                >
                  <div
                    onClick={() =>
                      handleCourseNavigate(course.courseId, course.courseName)
                    }
                    className="activeCourseSliderCard"
                  >
                    <div className="activeCourseSliderCardImg">
                      <img src={course.coverImage} alt={course.courseName} />
                    </div>
                    <div className="activeCourseSliderCardRight">
                      <div className="activeCourseSliderCardRightHeading">
                        {course.courseName}
                      </div>
                      <p className="courseSavedDescription">
                        {truncateDescription(course.courseDescription)}
                      </p>
                      <div className="activeCourseSliderCardRightText">
                        <button>Start Course</button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </Slider>
          )}
        </div>
      </div>

      {/* Saved Devices Slider */}
      <div className="activeCoursesSlider">
        <div className="activeCoursesSliderHeading">
          <p>
            Saved Devices <span>!</span>
          </p>
        </div>
        <div className="activeCoursesSliderComp">
          {visibleSavedDevices.length === 0 ? (
            <p className="noSavedDevices">No saved devices found.</p>
          ) : (
            <Slider {...deviceSliderSettings}>
              {visibleSavedDevices.map((device) => (
                <div
                  key={device.deviceId}
                  className="activeCourseSliderCardComp"
                >
                  <div
                    onClick={() => handleDeviceNavigate(device.deviceId)}
                    className="activeCourseSliderCard"
                  >
                    <div className="activeCourseSliderCardImg jurassice_world">
                      <img src={device.thumbnail} alt={device.deviceName} />
                    </div>
                    <div className="activeCourseSliderCardRight">
                      <div className="activeCourseSliderCardRightHeading">
                        {device.deviceName}
                      </div>
                      <p className="courseSavedDescription">
                        {truncateDescription(device.deviceDescription)}
                      </p>
                      <div className="activeCourseSliderCardRightText">
                        <button>Explore Device</button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </Slider>
          )}
        </div>
      </div>

      {/* Saved BMEssentials Slider */}
      <div className="activeCoursesSlider savedBmessentialsSection">
        <div className="activeCoursesSliderHeading savedBmessentialsHeading">
          <p>
            Saved <span>BME</span>ssentials Modules<span>!</span>
          </p>
        </div>
        <div className="activeCoursesSliderComp">
          {visibleSavedBmessentials.length === 0 ? (
            <p className="noSavedDevices">No saved BMEssentials found.</p>
          ) : (
            <Slider {...bmessentialsSliderSettings}>
              {visibleSavedBmessentials.map((mod) => (
                <div
                  key={mod.id}
                  className="activeCourseSliderCardComp"
                >
                  <div
                    onClick={() => handleBmessentialNavigate(mod.id)}
                    className="activeCourseSliderCard"
                  >
                    <div className="activeCourseSliderCardImg active_bme_saved_bmee">
                      <img
                        src={mod.thumbnailUrl || ""}
                        alt={mod.title}
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                    </div>
                    <div className="activeCourseSliderCardRight">
                      <div className="activeCourseSliderCardRightHeading">
                        {mod.title}
                      </div>
                      <p className="courseSavedDescription">
                        {truncateDescription(mod.description)}
                      </p>
                      <div className="activeCourseSliderCardRightText">
                        <button>Start Module</button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </Slider>
          )}
        </div>
      </div>

      <div className="activeCoursesSlider savedBmessenceSection">
        <div className="activeCoursesSliderHeading savedBmessenceHeading">
          <p>
            Saved <span>BME</span>ssence Guides<span>!</span>
          </p>
        </div>
        <div className="activeCoursesSliderComp">
          {visibleSavedBmessence.length === 0 ? (
            <p className="noSavedDevices">No saved BMEssence found.</p>
          ) : (
            <Slider {...bmessenceSliderSettings}>
              {visibleSavedBmessence.map((mod) => (
                <div
                  key={mod.id}
                  className="activeCourseSliderCardComp"
                >
                  <div
                    onClick={() => handleBmessenceNavigate(mod.id)}
                    className="activeCourseSliderCard"
                  >
                    <div className="activeCourseSliderCardImg active_bme_saved_bmee">
                      <img
                        src={mod.thumbnailUrl || ""}
                        alt={mod.title}
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                    </div>
                    <div className="activeCourseSliderCardRight">
                      <div className="activeCourseSliderCardRightHeading">
                        {mod.title}
                      </div>
                      <p className="courseSavedDescription">
                        {truncateDescription(mod.description)}
                      </p>
                      <div className="activeCourseSliderCardRightText">
                        <button type="button">Open guide</button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </Slider>
          )}
        </div>
      </div>
    </div>
  );
}

export default ActiveCoursesSliders;
