import React, { useEffect, useRef } from "react";
import { doc, getDoc, updateDoc, arrayUnion, setDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";

const ScrollProgress = ({
  courseId,
  chapterId,
  lessonId,
  currentUserUid,
  isDeviceRoute,
  currentLessonPage,
  totalLessonPages,
  componentRef,
  setScrollProgress,
}) => {
  const lastScrollY = useRef(0);
  const lastSavedProgress = useRef(0);

  useEffect(() => {
    const handleScroll = async () => {
      if (!componentRef.current || !currentUserUid || isDeviceRoute) return;

      const currentScrollY = window.pageYOffset;
      // Only update progress when scrolling down
      if (currentScrollY <= lastScrollY.current) return;
      lastScrollY.current = currentScrollY;

      const componentTop = componentRef.current.getBoundingClientRect().top + window.pageYOffset;
      const componentHeight = componentRef.current.offsetHeight;
      const windowHeight = window.innerHeight;

      // Calculate scroll progress as a percentage
      const scrollableDistance = componentHeight - windowHeight;
      const scrolledDistance = Math.max(0, currentScrollY + windowHeight - componentTop);
      const progress = scrollableDistance > 0 ? Math.min(scrolledDistance / scrollableDistance, 1) : 0;
      const currentProgress = Math.round(progress * 100);

      // Update state only if progress has increased
      if (currentProgress > lastSavedProgress.current) {
        setScrollProgress(currentProgress);
        lastSavedProgress.current = currentProgress;

        try {
          const userDocRef = doc(firestore, "users", currentUserUid);
          const userDoc = await getDoc(userDocRef);
          let pagesRead = [];
          let existingEntry = null;

          if (userDoc.exists()) {
            const userData = userDoc.data();
            pagesRead = userData.pagesRead || [];
            existingEntry = pagesRead.find(
              (entry) =>
                entry.courseId === courseId &&
                entry.chapterId === chapterId &&
                entry.topicId === lessonId
            );
          }

          // Calculate page-specific progress
          const pageContribution = totalLessonPages > 0 ? 100 / totalLessonPages : 100;
          const pageProgress = Math.min(currentProgress * pageContribution / 100, 100);

          const updatedScrollProgress = {
            ...existingEntry?.scrollProgress,
            [currentLessonPage]: pageProgress,
          };

          const pagesReadEntry = {
            courseId,
            chapterId,
            topicId: lessonId,
            pages: existingEntry ? [...new Set([...existingEntry.pages, currentLessonPage])] : [currentLessonPage],
            totalPages: totalLessonPages,
            scrollProgress: updatedScrollProgress,
          };

          // Check if topic is completed
          let totalProgress = 0;
          for (let page = 1; page <= totalLessonPages; page++) {
            totalProgress += updatedScrollProgress[page] || 0;
          }
          const isTopicCompleted = totalProgress >= 99 * totalLessonPages;

          if (userDoc.exists()) {
            if (!existingEntry) {
              await updateDoc(userDocRef, {
                pagesRead: arrayUnion(pagesReadEntry),
              });
            } else {
              await updateDoc(userDocRef, {
                pagesRead: pagesRead.map((entry) =>
                  entry.courseId === courseId &&
                  entry.chapterId === chapterId &&
                  entry.topicId === lessonId
                    ? pagesReadEntry
                    : entry
                ),
              });
            }

            if (isTopicCompleted) {
              const completedTopic = {
                courseId,
                chapterId,
                topicId: lessonId,
                timestamp: new Date(),
              };
              const completedTopics = userDoc.data().completedTopics || [];
              if (
                !completedTopics.some(
                  (t) =>
                    t.courseId === courseId &&
                    t.chapterId === chapterId &&
                    t.topicId === lessonId
                )
              ) {
                await updateDoc(userDocRef, {
                  completedTopics: arrayUnion(completedTopic),
                });
              }
            }
          } else {
            await setDoc(userDocRef, {
              pagesRead: [pagesReadEntry],
              completedTopics: isTopicCompleted
                ? [{ courseId, chapterId, topicId: lessonId, timestamp: new Date() }]
                : [],
            });
          }
        } catch (error) {
          console.error("Error updating scroll progress:", error);
        }
      }
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll(); // Initial call to set progress
    return () => window.removeEventListener("scroll", handleScroll);
  }, [courseId, chapterId, lessonId, currentUserUid, isDeviceRoute, currentLessonPage, totalLessonPages, componentRef, setScrollProgress]);

  return null;
};

export default ScrollProgress;