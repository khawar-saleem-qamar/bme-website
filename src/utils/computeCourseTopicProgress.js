import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../firebase";

export const COURSES_COLLECTION = "courses";
export const EXPERTISE_COURSE_COLLECTION = "expertiesCourse";

/**
 * Exact progress formula used on /course-introduction/:courseId:
 * Math.round((topics where topicRead includes uid) / (all topics) * 100)
 *
 * Source of truth:
 * courses|expertiesCourse/{courseId}/chapters/{chapterId}/chapterTopics/{topicId}.topicRead[]
 */
export async function computeCourseTopicProgress(
  courseId,
  uid,
  { isBasicCourse = false } = {}
) {
  if (!courseId || !uid) {
    return { percentage: 0, completedTopics: 0, totalTopics: 0 };
  }

  const collectionName = isBasicCourse
    ? EXPERTISE_COURSE_COLLECTION
    : COURSES_COLLECTION;

  try {
    const chaptersSnap = await getDocs(
      collection(firestore, collectionName, courseId, "chapters")
    );

    let completedTopics = 0;
    let totalTopics = 0;

    for (const chapter of chaptersSnap.docs) {
      const topicsSnap = await getDocs(
        collection(
          firestore,
          collectionName,
          courseId,
          "chapters",
          chapter.id,
          "chapterTopics"
        )
      );
      totalTopics += topicsSnap.docs.length;
      completedTopics += topicsSnap.docs.filter((topicDoc) =>
        (topicDoc.data().topicRead || []).includes(uid)
      ).length;
    }

    const percentage =
      totalTopics > 0
        ? Math.round((completedTopics / totalTopics) * 100)
        : 0;

    return { percentage, completedTopics, totalTopics };
  } catch (err) {
    console.error("computeCourseTopicProgress:", err);
    return { percentage: 0, completedTopics: 0, totalTopics: 0 };
  }
}
