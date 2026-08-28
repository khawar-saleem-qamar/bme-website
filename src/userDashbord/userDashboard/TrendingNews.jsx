import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./trend.css";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../firebase";
import arrowLeft from "../../assets/sliderArrowLeft.svg";
import arrowRight from "../../assets/sliderArrowRight.svg";

const NewsItem = ({ title, description, image, source, publishedAt, onClick }) => {
  const safeTitle = typeof title === "string" ? title : "";
  const safeDescription = typeof description === "string" ? description : "";
  const safeImage = typeof image === "string" && image.trim() ? image : "";
  const limitedDescription =
    safeDescription.length > 150
      ? safeDescription.slice(0, 150) + "..."
      : safeDescription;
  const limitedTitle =
    safeTitle.length > 80 ? safeTitle.slice(0, 80) + "..." : safeTitle;
  const isDragging = useRef(false);

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const metaParts = [source, formatDate(publishedAt)].filter(Boolean);

  const handleMouseDown = () => {
    isDragging.current = false;
  };

  const handleMouseMove = () => {
    isDragging.current = true;
  };

  const handleClick = (e) => {
    if (!isDragging.current) {
      onClick(e);
    }
  };

  return (
    <div
      className="Trend_course_pill"
      style={{ cursor: "pointer" }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onTouchStart={handleMouseDown}
      onTouchMove={handleMouseMove}
      onClick={handleClick}
    >
      <div className="Trend_news">
        {limitedTitle.split("").map((char, index) => (
          <span key={index}>{char}</span>
        ))}
      </div>
      {metaParts.length > 0 ? (
        <div className="Trend_news_meta">{metaParts.join(" · ")}</div>
      ) : null}
      <div className="Trend_course_iamge">
        {safeImage ? (
          <img src={safeImage} alt={safeTitle || "Trending news"} />
        ) : (
          <div className="trend-image-placeholder">No image</div>
        )}
      </div>
      <div className="Trend_news_head">{limitedDescription}</div>
    </div>
  );
};

const NewsSlider = ({ section, sectionIndex }) => {
  const navigate = useNavigate();
  const totalSlides = Array.isArray(section.items) ? section.items.length : 0;
  const getSlidesPerView = () => {
    if (typeof window === "undefined") return 3;
    if (window.innerWidth <= 768) return 1;
    if (window.innerWidth <= 1024) return 2;
    return 3;
  };
  const [slidesPerView, setSlidesPerView] = useState(getSlidesPerView);
  const [currentIndex, setCurrentIndex] = useState(0);
  const maxIndex = Math.max(totalSlides - slidesPerView, 0);
  const dotCount = Math.max(maxIndex + 1, 1);

  useEffect(() => {
    const handleResize = () => {
      setSlidesPerView(getSlidesPerView());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (currentIndex > maxIndex) {
      setCurrentIndex(0);
    }
  }, [currentIndex, maxIndex]);

  useEffect(() => {
    if (dotCount <= 1) return undefined;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1 > maxIndex ? 0 : prev + 1));
    }, 3000);
    return () => window.clearInterval(timer);
  }, [dotCount, maxIndex]);

  const handleDotPrev = () => {
    if (dotCount <= 1) return;
    setCurrentIndex((prev) => (prev - 1 < 0 ? maxIndex : prev - 1));
  };

  const handleDotNext = () => {
    if (dotCount <= 1) return;
    setCurrentIndex((prev) => (prev + 1 > maxIndex ? 0 : prev + 1));
  };

  const trackTransform = `translateX(-${(currentIndex * 100) / slidesPerView}%)`;

  return (
    <div className="Trend_courseeddd">
      <div className="Trend_news-seat">{section.sectionTitle}</div>
      <div className="slider-container">
        <div className="custom-slider-viewport">
          <div
            className="custom-slider-track"
            style={{ transform: trackTransform }}
            data-index={sectionIndex}
          >
            {section.items.map((item) => (
              <div
                key={item.docId}
                className="custom-slider-slide"
                style={{ width: `${100 / slidesPerView}%` }}
              >
                <NewsItem
                  {...item}
                  onClick={() =>
                    navigate(
                      `/trending-news-details/${item.collectionName}/${item.docId}`
                    )
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <ul className="slick-dots1 custom-dots1">
          {Array.from({ length: dotCount }).map((_, dotIndex) => (
            <li
              key={`${sectionIndex}-${dotIndex}`}
              className={dotIndex === currentIndex ? "slick-active" : ""}
              onClick={() => setCurrentIndex(dotIndex)}
            >
              <button type="button" aria-label={`Go to slide ${dotIndex + 1}`}>
                <div className="colla" />
              </button>
            </li>
          ))}
        </ul>
        <div className="overall_divs">
          <div className="overall_dived" onClick={handleDotPrev}>
            <img src={arrowLeft} alt="Previous" />
          </div>
          <div className="overall_dived" onClick={handleDotNext}>
            <img src={arrowRight} alt="Next" />
          </div>
        </div>
      </div>
    </div>
  );
};

const TrendingNews = () => {
  const navigate = useNavigate();
  const [newsData, setNewsData] = useState([]);
  const [hasLoadedNews, setHasLoadedNews] = useState(false);
  const CACHE_KEY = "trendingNewsSectionsCacheV4";
  const CACHE_TIMESTAMP_KEY = "trendingNewsSectionsCacheTimestampV4";
  const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

  const collections = [
    { name: "breakingNow", sectionTitle: "DEVICES & SYSTEMS" },
    { name: "editorTopPicks", sectionTitle: "INDUSTRY & MARKETS" },
    { name: "mostTalkedAbout", sectionTitle: "INSIDE THE HOSPITAL" },
    { name: "insightsNews", sectionTitle: "RESEARCH & FUTURE TECH" },
    { name: "hiddenGems", sectionTitle: "REGULATION & POLICY" },
  ];

  const normalizeNewsDoc = (docSnap, collectionName) => {
    const data = docSnap.data() || {};
    const rawImage = data.image || data.image_url || "";
    const image =
      typeof rawImage === "string" && rawImage !== "no_image_available"
        ? rawImage.trim()
        : "";
    const content = data.content || data.summary || "";
    const title = data.title || data.headline || "";
    const description =
      data.description ||
      data.summary ||
      (content ? `${content.split(".")[0]}.` : "");

    return {
      docId: docSnap.id,
      collectionName,
      title,
      description,
      content,
      image,
      source: data.source || "",
      publishedAt: data.publishedAt || data.date || "",
      url: data.url || "",
    };
  };

  const sortNewsItems = (items) =>
    [...items].sort((a, b) => {
      const dateA = Date.parse(a.publishedAt) || 0;
      const dateB = Date.parse(b.publishedAt) || 0;
      return dateB - dateA;
    });

  const sanitizeSections = (sections) => {
    if (!Array.isArray(sections)) return [];
    return sections
      .map((section) => ({
        sectionTitle: section?.sectionTitle || "Trending News",
        items: Array.isArray(section?.items)
          ? section.items.filter(
              (item) =>
                item &&
                item.docId &&
                item.collectionName &&
                (item.title || item.description || item.content || item.image)
            )
          : [],
      }))
      .filter((section) => section.items.length > 0);
  };

  const applyNewsSections = (sections) => {
    const validSections = sanitizeSections(sections);
    if (validSections.length > 0) {
      setNewsData(validSections);
      setHasLoadedNews(true);
      return true;
    }
    return false;
  };

  const fetchNewsData = async () => {
    try {
      const newsSections = await Promise.all(
        collections.map(async ({ name, sectionTitle }) => {
          const querySnapshot = await getDocs(collection(firestore, name));
          const items = sortNewsItems(
            querySnapshot.docs
              .map((docSnap) => normalizeNewsDoc(docSnap, name))
              .filter(
                (item) =>
                  item.title || item.description || item.content || item.image
              )
          );
          return { sectionTitle, items };
        })
      );
      if (applyNewsSections(newsSections)) {
        const validSections = sanitizeSections(newsSections);
        localStorage.setItem(CACHE_KEY, JSON.stringify(validSections));
        localStorage.setItem(CACHE_TIMESTAMP_KEY, Date.now().toString());
      }
    } catch (error) {
      console.error("Error fetching Firestore data:", error);
      const cachedData = localStorage.getItem(CACHE_KEY);
      if (cachedData) {
        try {
          const parsedCache = JSON.parse(cachedData);
          applyNewsSections(parsedCache);
        } catch (parseError) {
          console.error("Error parsing trending news cache:", parseError);
        }
      }
    }
  };

  useEffect(() => {
    const cachedData = localStorage.getItem(CACHE_KEY);
    const cachedTimestamp = localStorage.getItem(CACHE_TIMESTAMP_KEY);

    if (cachedData && cachedTimestamp) {
      const timestamp = Number.parseInt(cachedTimestamp, 10);
      const now = Date.now();
      if (!Number.isNaN(timestamp) && now - timestamp < CACHE_DURATION) {
        try {
          const parsedCache = JSON.parse(cachedData);
          applyNewsSections(parsedCache);
        } catch (parseError) {
          console.error("Error parsing trending news cache:", parseError);
        }
      }
    }

    fetchNewsData();
  }, []);

  return (
    <div className="Trend_main">
      <div className="Trend_course">
        <div className="Trend_tutor_cta">
          <div>
            <p>Learn with a verified BME specialist</p>
            <span>Live cohorts, office hours, and subject deep-dives.</span>
          </div>
          <button type="button" onClick={() => navigate("/specialists")}>
            Browse tutors
          </button>
        </div>
        <div className="Trend_course_im">
          {newsData.length > 0 ? (
            newsData.map((section, index) => (
              <NewsSlider key={index} section={section} sectionIndex={index} />
            ))
          ) : (
            <div className="low-heading">
              {hasLoadedNews ? "No news available right now." : "Loading news..."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TrendingNews;
