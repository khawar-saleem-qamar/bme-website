import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import "./trend.css";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../firebase";
const fallbackImage =
  "https://via.placeholder.com/1086?text=No+Image+Available";

const SingleTrendingDetails = () => {
  const { collection, trendingId } = useParams();
  const [newsItem, setNewsItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const sectionTitles = {
    breakingNow: "DEVICES & SYSTEMS",
    editorTopPicks: "INDUSTRY & MARKETS",
    mostTalkedAbout: "INSIDE THE HOSPITAL",
    insightsNews: "RESEARCH & FUTURE TECH",
    hiddenGems: "REGULATION & POLICY",
  };

  useEffect(() => {
    console.log("URL Parameters:", { collection, trendingId });

    const fetchNewsItem = async () => {
      try {
        if (!collection || !trendingId) {
          throw new Error(
            `Invalid parameters: collection=${collection}, trendingId=${trendingId}`,
          );
        }

        const docRef = doc(firestore, collection, trendingId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setNewsItem({
            ...docSnap.data(),
            sectionTitle: sectionTitles[collection] || collection,
          });
        } else {
          setError(`No document found in ${collection} with ID ${trendingId}`);
        }
      } catch (err) {
        console.error("Error fetching Firestore document:", err);
        setError(err.message || "Failed to load news item.");
      } finally {
        setLoading(false);
      }
    };

    fetchNewsItem();
  }, [collection, trendingId]);

  const formatDate = (dateString) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return "Unknown Date";
    }
  };

  if (loading) {
    return (
      <div className="Trend_main">
        <div className="Trend_course">
          <div className="low-heading">Loading...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="Trend_main">
        <div className="Trend_course">
          <div>Error: {error}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="Trend_main">
      <div className="Trend_course">
        <div className="DetailedMain">
          <img
            src={newsItem.image || fallbackImage}
            alt={newsItem.title}
            onError={(e) => (e.target.src = fallbackImage)}
          />
        </div>
        <div className="DetailedMain_main">
          <div className="DetailedMain_section">{newsItem.sectionTitle}</div>
          <div className="DetailedMain_tite">{newsItem.title}</div>
          {(newsItem.source || newsItem.publishedAt) && (
            <div className="Trend_news_meta">
              {[newsItem.source, formatDate(newsItem.publishedAt)]
                .filter(Boolean)
                .join(" · ")}
            </div>
          )}
          <div className="DetailedMain_fetch">
            {newsItem.content || newsItem.description}
          </div>
          <div className="DetailedMain_link">
            <a
              href={newsItem.url}
              target="_blank"
              rel="noopener noreferrer"
              className="low-heading"
            >
              Read the full article
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SingleTrendingDetails;
