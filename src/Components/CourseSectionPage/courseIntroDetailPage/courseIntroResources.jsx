import "./courseIntroResources.css";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../../firebase";
import ImageDialog from "../../../customComponents/imageDilog/imageDilog";
import CourseNotebook from "../../../customComponents/draggableNotebook/draggableNotebook";

export default function CourseIntroResources({ onResourcesLoad }) {
  const [isFolderOpen, setIsFolderOpen] = useState(false);
  const [chapters, setChapters] = useState([]);
  const [selectedChapterImages, setSelectedChapterImages] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedDescription, setSelectedDescription] = useState("");
  const [loadedImages, setLoadedImages] = useState({}); // Track loaded high-res images
  const [loading, setLoading] = useState(false);
  const [isFetched, setIsFetched] = useState(false);
  const { courseId, device, deviceId } = useParams();
  const [chapterName, setChapterName] = useState("");
  const [chapterNo, setChapterNo] = useState("");

  // Fetch chapters from Firestore
  useEffect(() => {
    if (isFetched || !courseId) return;

    const fetchChapters = async () => {
      setLoading(true);
      try {
        const chaptersRef = collection(firestore, `courses/${courseId}/chapters`);
        const chaptersSnapshot = await getDocs(chaptersRef);
        const chaptersData = chaptersSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        chaptersData.sort((a, b) => a.chapterNo - b.chapterNo);
        setChapters(chaptersData);
        setIsFetched(true);
      } catch (error) {
        console.error("Error fetching chapters:", error);
      } finally {
        setLoading(false);
        onResourcesLoad(false);
      }
    };

    fetchChapters();
  }, [courseId, isFetched, onResourcesLoad]);

  // Handle image load
  const handleImageLoad = (imageSrc) => {
    setLoadedImages((prev) => ({ ...prev, [imageSrc]: true }));
  };

  const handleChapterClick = (chapter) => {
    const images = (chapter.topicImages || []).map((item) => ({
      image: item.image || "https://via.placeholder.com/150",
      lowQualityImage: item.lowQualityImage || item.image || "https://via.placeholder.com/150", // Fallback to high-res if no low-quality image
      description: item.description || "",
    }));
    setSelectedChapterImages(images);
    setChapterName(chapter.title);
    setChapterNo(chapter.chapterNo);
    
    setIsFolderOpen(true);
   
    window.scrollTo({
        top: 740,
        behavior: 'smooth'
    });

  };

  const handleBackClick = () => {
    setIsFolderOpen(false);
    setSelectedChapterImages([]);
  };

  const handleImageClick = (imageObj) => {
    setSelectedImage(imageObj.image);
    setSelectedDescription(imageObj.description);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedImage(null);
    setSelectedDescription("");
  };
  function truncateText(text) {
    const maxLength = 50;
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  }
  return (
    <div className="courseIntroResourcesMain">
      <ImageDialog
        open={dialogOpen}
        imageSrc={selectedImage}
        description={selectedDescription}
        onClose={handleCloseDialog}
      />
      <div
        className="courseIntroResources"
        style={{ display: isFolderOpen ? "none" : "flex" }}
      >
        {loading
          ? Array(3)
              .fill()
              .map((_, index) => (
                <div className="courseIntroResourcesBox" key={index}>
                  <div className="courseIntroResourcesImgBox">
                    <Shimmer width="100%" height="200px" />
                  </div>
                  <p>
                    <Shimmer width="60%" height="20px" />
                  </p>
                  <p>
                    <Shimmer width="40%" height="20px" />
                  </p>
                </div>
              ))
          : chapters.map((chapter) => {
              const imageObj = chapter.topicImages?.[0] || {};
              const imageSrc = imageObj.image || "https://via.placeholder.com/150";
              const lowQualityImageSrc =
                imageObj.lowQualityImage || imageSrc; // Use low-quality image if available
              const isLoaded = loadedImages[imageSrc];

              return (
                <div
                  className="courseIntroResourcesBox"
                  key={chapter.id}
                  onClick={() => handleChapterClick(chapter)}
                >
                  <div className="courseIntroResourcesImgBox">
                    {!isLoaded && <img src={lowQualityImageSrc} alt="Low quality placeholder" className="low-quality-image" />}
                    <img
                      src={imageSrc}
                      alt={chapter.title}
                      className={`high-quality-image ${isLoaded ? "loaded" : ""}`}
                      onLoad={() => handleImageLoad(imageSrc)}
                    />
                  </div>
                  <p>{truncateText(chapter.title)}</p>
                  <p>
                    Chapter <span>{chapter.chapterNo}</span>
                  </p>
                </div>
              );
            })}
      </div>

      <div
        className="courseIntroResourcesOpenedFolder"
        style={{ display: isFolderOpen ? "flex" : "none" }}
      >
        <div className="backiconResourceMain">
          <div className="backIconResource" onClick={handleBackClick}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="white"
              width="24"
              height="24"
            >
              <path d="M20 11H7.83l3.59-3.59L10 6l-6 6 6 6 1.41-1.41L7.83 13H20v-2z" />
            </svg>
          </div>
          <div className="courseIntroResourcesOpenedFolderTitle">
          <h2>Chapter No:{chapterNo}  </h2> <h2>{chapterName}</h2>
          </div>
        </div>
        <div className="courseintroResourcesOpenBox">
          {selectedChapterImages.map((imageObj, index) => {
            const isLoaded = loadedImages[imageObj.image];
            return (
              <div
                className="courseIntroResourcesBox courseIntroResourcesBoxopen"
                key={index}
                onClick={() => handleImageClick(imageObj)}
                title={
                  imageObj.description
                    ? "Click to view image and description"
                    : ""
                }
              >
                <div className="courseIntroResourcesImgBox courseIntroResourcesImgBoxopen">
                  {!isLoaded && <img src={imageObj.lowQualityImage} alt="Low quality placeholder" className="low-quality-image" />}
                  <img
                    src={imageObj.image}
                    alt={`Image ${index + 1}`}
                    className={`high-quality-image ${isLoaded ? "loaded" : ""}`}
                    onLoad={() => handleImageLoad(imageObj.image)}
                  />
                </div>
                <p>
                  Image <span>{index + 1}</span>
                </p>
              </div>
            );
          })}
        </div>
      </div>
      <CourseNotebook courseId={device ? deviceId : courseId} />
    </div>
  );
}

const Shimmer = ({ width, height }) => {
  return (
    <div className="shimmer-wrapper" style={{ width, height }}>
      <div className="shimmerResources"></div>
    </div>
  );
};