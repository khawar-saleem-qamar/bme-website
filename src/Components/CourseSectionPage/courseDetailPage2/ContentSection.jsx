import React from "react";
import parse from "html-react-parser";

const ITEMS_PER_PAGE = 2;
const MAX_CONTENT_FOR_SINGLE_PAGE = 4;

const ContentSection = ({ topicData, currentLessonPage, flexDirection, contentRef }) => {
  const renderContentSections = () => {
    const textContent = topicData.topicContent.filter(
      (content) => content.type === "text" && content.htmlContent
    );
    const contentToRender =
      textContent.length <= MAX_CONTENT_FOR_SINGLE_PAGE
        ? textContent
        : textContent.slice(
            (currentLessonPage - 1) * ITEMS_PER_PAGE,
            currentLessonPage * ITEMS_PER_PAGE
          );

    return contentToRender.map((content, index) => (
      <div
        key={`text-${index}`}
        className="courseDetailsDesignBLeftDesc"
        style={{ marginTop: "20px", marginBottom: "20px" }}
      >
        {parse(content.htmlContent)}
      </div>
    ));
  };

  return (
    <div className="courseDetailsDesignBLeft" ref={contentRef}>
      <div className="courseDetailsDesignBLeftHeading">
        <p>{topicData.topicTitle || ""}</p>
      </div>
      <div className="sectionsGroup" style={{ display: "flex", flexDirection, gap: "20px" }}>
        {renderContentSections()}
      </div>
    </div>
  );
};

export default React.memo(ContentSection);