import React from "react";
import NextPageComp from "../../../customComponents/nextPageComp/nextPage";
import NextPageComp2 from "../../../customComponents/nextPageComp/nextPage2";

const NavigationControls = ({
  showTopNextPage,
  page2Content,
  nextTopicId,
  isDeviceRoute,
  totalLessonPages,
  currentLessonPage,
  handleLessonPageChange,
  handleNextLesson,
  isLastLesson,
  nextChapterName,
  quizQuestions,
}) => (
  <>
    {showTopNextPage && (
      <NextPageComp pageContent={page2Content} topButton="true" nextTopicId={nextTopicId} />
    )}
    {!showTopNextPage && (
      <NextPageComp pageContent={page2Content} topButton="false" nextTopicId={nextTopicId} />
    )}
    {!isDeviceRoute && (
      <NextPageComp2
        totalPages={totalLessonPages}
        currentPage={currentLessonPage}
        onPageChange={handleLessonPageChange}
        onLessonComplete={handleNextLesson}
        isLastLesson={isLastLesson}
        nextChapterName={nextChapterName}
        quizQuestions={quizQuestions}
      />
    )}
  </>
);

export default React.memo(NavigationControls);