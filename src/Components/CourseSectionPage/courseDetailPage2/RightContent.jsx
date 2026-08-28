import React from "react";
import CourseDetailSliderB from "./courseDetailsSliderB/courseDetailSliderB";
import CourseDesignBQuiz from "./courseDetailPageQuiz/courseDetailBQuiz";

const RightContent = ({
  isDeviceRoute,
  isChapterQuizCompleted,
  quizQuestions,
  images,
  loading,
  handleImageClick,
  device,
  deviceId,
  courseId,
  chapterId,
  currentTopicNumb,
  setIsChapterQuizCompleted,
  currentUserUid,
}) => {
  if (isDeviceRoute || quizQuestions.length === 0 || isChapterQuizCompleted) {
    return (
      <CourseDetailSliderB
        images={images}
        loading={loading}
        onImageClick={handleImageClick}
        device={device}
        deviceId={deviceId}
        courseId={courseId}
        chapterId={chapterId}
        key={images.length}
      />
    );
  }

  const styleIndex = (currentTopicNumb - 1) % 4;
  if (styleIndex === 1 || styleIndex === 2) {
    return (
      <CourseDesignBQuiz
        quizQuestions={quizQuestions}
        onQuizComplete={() => setIsChapterQuizCompleted(true)}
        courseId={courseId}
        currentUserUid={currentUserUid}
      />
    );
  }

  return (
    <CourseDetailSliderB
      images={images}
      loading={loading}
      onImageClick={handleImageClick}
      device={device}
      deviceId={deviceId}
      courseId={courseId}
      chapterId={chapterId}
      key={images.length}
    />
  );
};

export default React.memo(RightContent);