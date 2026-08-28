import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../../firebase";
import "../../../home/HeadCompHome/homeHead.css";

import "./courseDetail.css";

const COURSES_COLLECTION = "courses";
const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

export default function CourseDetailSectionHead() {
  const { courseId, chapterId, lessonId, device, deviceId, basicCourse } = useParams();
  const [chapterName, setChapterName] = useState("");

  useEffect(() => {
    const fetchChapterName = async () => {
      try {
        if (device && deviceId) {
          // If device and deviceId are present, fetch productName from products collection
          const productDocRef = doc(firestore, `products/${deviceId}`);
          const productDoc = await getDoc(productDocRef);

          if (productDoc.exists()) {
            const productData = productDoc.data();
            setChapterName(productData.productName || "Untitled Product");
          } else {
            console.error("Product document not found!");
            setChapterName("Untitled Product");
          }
        } else if (chapterId && courseId) {
          // Fetch chapter name from either expertiesCourse or courses based on basicCourse
          const isBasicCourse = basicCourse === "basicCourse";
          const collectionName = isBasicCourse ? EXPERTISE_COURSE_COLLECTION : COURSES_COLLECTION;
          console.log(`Fetching chapter name from collection: ${collectionName}`);

          const chapterDocRef = doc(
            firestore,
            `${collectionName}/${courseId}/chapters/${chapterId}`
          );
          const chapterDoc = await getDoc(chapterDocRef);

          if (chapterDoc.exists()) {
            const chapterData = chapterDoc.data();
            setChapterName(chapterData.title || "Untitled Chapter");
          } else {
            console.error("Chapter document not found!");
            setChapterName("Untitled Chapter");
          } 
        } else {
          console.error("Required parameters missing!");
          setChapterName("Untitled Chapter");
        }
      } catch (error) {
        console.error("Error fetching chapter name:", error);
        setChapterName("Untitled Chapter");
      }
    };

    fetchChapterName();
  }, [courseId, chapterId, device, deviceId, basicCourse]);

  // Check if the title is long enough to apply dynamic styling
  const lettersCount = chapterName.length; // Count all characters
  const wordCount = chapterName.trim().split(/\s+/).length;

  // Apply dynamic setting if title has more than 15 characters or 3 words
  const isDynamic = lettersCount > 40 || wordCount > 5;

  return (
    <>
      <div className={`homeHeadMain ${isDynamic ? "dynamic_setting" : ""}`}>
        <div className="homeHead" style={{ width: "100%" }}>
          <p className="home_head_beamer">{chapterName || "Loading..."}</p>
        </div>
      </div>
    </>
  );
}