import { useParams, useLocation } from "react-router-dom";
import CourseDetailsSliderA from "../../courseDetailPage/courseDetailSliderA/courseDetailsSliderA";
import CourseIntroSectionHead from "../courseIntroHead/courseIntroHead";
import "./courseIntro.css";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../../firebase";

export default function CourseIntro() {
  const { courseId } = useParams();
  const location = useLocation();
  const [sliderImages, setSliderImages] = useState([]);
  const [thumbnailImages, setThumbnailImages] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchCourseImages = async () => {
      try {
        setLoading(true);
        const isExpertiseRoute = location.pathname.includes("/basicCourse");
        const collectionName = isExpertiseRoute ? "expertiesCourse" : "courses";
        console.log(`Fetching from collection: ${collectionName}, courseId: ${courseId}`);
        
        const courseRef = doc(firestore, collectionName, courseId);
        const courseSnap = await getDoc(courseRef);

        if (courseSnap.exists()) {
          const courseData = courseSnap.data();
          console.log("Course data:", courseData);

          const fetchedSliderImages = (courseData.sliderImages || [])
            .filter((imageObj) => imageObj && typeof imageObj.url === "string" && imageObj.url)
            .map((imageObj) => imageObj.url);
          const fetchedThumbnailImages = (courseData.thumbnailImages || [])
            .filter((imageObj) => imageObj && typeof imageObj.url === "string" && imageObj.url)
            .map((imageObj) => imageObj.url);

          setSliderImages(fetchedSliderImages);
          setThumbnailImages(fetchedThumbnailImages);
          console.log("Fetched slider images:", fetchedSliderImages);
          console.log("Fetched thumbnail images:", fetchedThumbnailImages);

          if (fetchedSliderImages.length === 0 && fetchedThumbnailImages.length === 0) {
            console.warn("No valid images found in course data.");
          }
        } else {
          console.warn(`No course document found for courseId: ${courseId} in collection: ${collectionName}`);
          setSliderImages([]);
          setThumbnailImages([]);
        }
        setLoading(false);
      } catch (error) {
        console.error("Error fetching course images:", error);
        setSliderImages([]);
        setThumbnailImages([]);
        setLoading(false);
      }
    };

    if (courseId) {
      fetchCourseImages();
    } else {
      console.warn("No courseId provided.");
      setSliderImages([]);
      setThumbnailImages([]);
      setLoading(false);
    }
  }, [courseId, location.pathname]);

  return (
    <div className="courseIntroMain">
      <div className="courseIntro">
        {sliderImages.length > 0 || thumbnailImages.length > 0 || loading ? (
          <CourseDetailsSliderA
            sliderImages={sliderImages}
            thumbnailImages={thumbnailImages}
            loading={loading}
          />
        ) : (
          <div className="no-images-placeholder">No images available</div>
        )}
        <CourseIntroSectionHead />
      </div>
    </div>
  );
}