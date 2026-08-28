import React, { useState, useEffect, useMemo, useCallback } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { firestore } from "../firebase";
import "./bme.css";
import clock from "../epbar/clock.png";
import brain from "../epbar/brain.png";
import gear from "../epbar/gear.png";
import analysis from "../epbar/analysis.png";
import chat from "../epbar/chat.png";
import ash from "../epbar/ash.png";
import { FaBackward } from "react-icons/fa";
import { RiArrowGoBackFill } from "react-icons/ri";
import { MdDashboard } from "react-icons/md";
import { useNavigate } from "react-router-dom";

// Memoized components to prevent unnecessary re-renders
const EarnItem = React.memo(({ item }) => (
  <div className="daily_login_bme_pointer">
    <div className="daily_login_hook">
      <img src={item.image} alt={item.title} loading="lazy" />
    </div>
    <div className="daily_login_bme_col">
      <div className="daily_login_bme_pointed">
        <div className="daily_login_bme_points">
          {item.title} - <span>{item.description}</span>
        </div>
        <div className="Plus_ten_essentia">{item.points}</div>
      </div>
      <div className="ep_progress_container">
        <div
          className="ep_progress_fill"
          style={{ width: `${item.progress}%` }}
        />
      </div>
    </div>
  </div>
));

const CategorySection = React.memo(({ category }) => (
  <div className="earn_daily_towards">
    <div className="earn_daily_actions_points">
      {category.title}
      <span>.</span>
    </div>
    <div className="daily_login_aice">
      {category.items.map((item) => (
        <EarnItem key={item.id} item={item} />
      ))}
    </div>
  </div>
));

const LoadingShimmer = () => (
  <div className="ways_to_earn_points_clown">
    <div className="ways_to_earn_points_container">
      <div className="ways_to_earn_points">
        Ways To Earn Essentia Points (EP)<span>.</span>
      </div>
      <div className="earn_daily_egyt">
        <div className="earn_daily_towards_point">
          <div className="earn_daily_towards">
            <div className="earn_daily_actions_points bme_shimmer_title_zxq789">
              Daily Actions<span>.</span>
            </div>
            <div className="daily_login_aice bme_shimmer_section_abc456">
              {[...Array(7)].map((_, i) => (
                <div
                  className="daily_login_bme_pointer bme_shimmer_item_def123"
                  key={`da-${i}`}
                >
                  <div className="daily_login_hook bme_shimmer_circle_ghi789"></div>
                  <div className="daily_login_bme_col">
                    <div className="daily_login_bme_pointed">
                      <div className="daily_login_bme_points bme_shimmer_text_jkl012"></div>
                      <div className="Plus_ten_essentia bme_shimmer_points_mno345"></div>
                    </div>
                    <div className="ep_progress_container">
                      <div className="ep_progress_fill bme_shimmer_progress_pqr678"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="earn_daily_towards">
            <div className="earn_daily_actions_points bme_shimmer_title_zxq789">
              Learning Progress<span>.</span>
            </div>
            <div className="daily_login_aice bme_shimmer_section_abc456">
              {[...Array(7)].map((_, i) => (
                <div
                  className="daily_login_bme_pointer bme_shimmer_item_def123"
                  key={`lp-${i}`}
                >
                  <div className="daily_login_hook bme_shimmer_circle_ghi789"></div>
                  <div className="daily_login_bme_col">
                    <div className="daily_login_bme_pointed">
                      <div className="daily_login_bme_points bme_shimmer_text_jkl012"></div>
                      <div className="Plus_ten_essentia bme_shimmer_points_mno345"></div>
                    </div>
                    <div className="ep_progress_container">
                      <div className="ep_progress_fill bme_shimmer_progress_pqr678"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="earn_daily_towards_point">
          <div className="earn_daily_towards">
            <div className="earn_daily_actions_points bme_shimmer_title_zxq789">
              Device Progress<span>.</span>
            </div>
            <div className="daily_login_aice bme_shimmer_section_abc456">
              {[...Array(4)].map((_, i) => (
                <div
                  className="daily_login_bme_pointer bme_shimmer_item_def123"
                  key={`dp-${i}`}
                >
                  <div className="daily_login_hook bme_shimmer_circle_ghi789"></div>
                  <div className="daily_login_bme_col">
                    <div className="daily_login_bme_pointed">
                      <div className="daily_login_bme_points bme_shimmer_text_jkl012"></div>
                      <div className="Plus_ten_essentia bme_shimmer_points_mno345"></div>
                    </div>
                    <div className="ep_progress_container">
                      <div className="ep_progress_fill bme_shimmer_progress_pqr678"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="earn_daily_towards">
            <div className="earn_daily_actions_points bme_shimmer_title_zxq789">
              Community & Social EP<span>.</span>
            </div>
            <div className="daily_login_aice bme_shimmer_section_abc456">
              {[...Array(5)].map((_, i) => (
                <div
                  className="daily_login_bme_pointer bme_shimmer_item_def123"
                  key={`cs-${i}`}
                >
                  <div className="daily_login_hook bme_shimmer_circle_ghi789"></div>
                  <div className="daily_login_bme_col">
                    <div className="daily_login_bme_pointed">
                      <div className="daily_login_bme_points bme_shimmer_text_jkl012"></div>
                      <div className="Plus_ten_essentia bme_shimmer_points_mno345"></div>
                    </div>
                    <div className="ep_progress_container">
                      <div className="ep_progress_fill bme_shimmer_progress_pqr678"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);

const BMearnedPoints = () => {
  const [pointsData, setPointsData] = useState(null); // Data from EPPoints collection (dynamic points)
  const [progressData, setProgressData] = useState(null); // Data from EssentiaPoints collection (progress)
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const navigate = useNavigate();

  // Get userId from localStorage
  useEffect(() => {
    const uid = localStorage.getItem("uid");
    setUserId(uid);
  }, []);

  // Listen to both collections
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    // Listener for EPPoints (dynamic points values)
    const pointsRef = doc(firestore, "EPPoints", userId);
    const unsubscribePoints = onSnapshot(
      pointsRef,
      (snap) => {
        if (snap.exists()) {
          setPointsData(snap.data());
        } else {
          setPointsData(null);
        }
      },
      (err) => console.error("EPPoints listener error:", err),
    );

    // Listener for EssentiaPoints (progress & completion flags)
    const progressRef = doc(firestore, "EssentiaPoints", userId);
    const unsubscribeProgress = onSnapshot(
      progressRef,
      (snap) => {
        if (snap.exists()) {
          setProgressData(snap.data());
        } else {
          setProgressData(null);
        }
        setLoading(false);
      },
      (err) => {
        console.error("EssentiaPoints listener error:", err);
        setLoading(false);
      },
    );

    return () => {
      unsubscribePoints();
      unsubscribeProgress();
    };
  }, [userId]);

  const calculateProgress = useCallback((accum, cap, complete = false) => {
    if (complete) return 100;
    if (!accum || !cap) return 0;
    return Math.min(Math.round((accum / cap) * 100), 100);
  }, []);

  // Helper to fetch dynamic points from EPPoints document
  const getDynamicPoints = (fieldName) => {
    if (!pointsData || typeof pointsData[fieldName] !== "number") {
      return "+? EP"; // Fallback if field missing or not loaded yet
    }
    return `+${pointsData[fieldName]} EP`;
  };

  const categories = useMemo(() => {
    if (!progressData) return null;

    // Progress data is nested under dailyActions (as in original code)
    const p = progressData.dailyActions || {};

    const dailyItem = (
      id,
      title,
      desc,
      pointsField, // Field name in EPPoints doc (e.g., "AddNewFriend")
      cap,
      accumKey,
      completeKey,
      img,
    ) => ({
      id,
      title,
      description: desc,
      points: getDynamicPoints(pointsField),
      image: img,
      progress: calculateProgress(
        p[accumKey] || 0,
        cap,
        p[completeKey] || false,
      ),
    });

    const milestoneItem = (id, title, desc, pointsField, completeKey, img) => ({
      id,
      title,
      description: desc,
      points: getDynamicPoints(pointsField),
      image: img,
      progress: p[completeKey] ? 100 : 0,
    });
    const handleBackNavigate = () => {
      navigate(-1);
    };
    const handleDashboardNavigate = () => {
      navigate("/userDashboard");
    };

    return [
      {
        title: "Daily Actions",
        items: [
          dailyItem(
            "da1",
            "Daily Login",
            "Log in daily to earn points",
            "DailyLogin",
            1,
            "daily_login_accum",
            "daily_login",
            clock,
          ),
          dailyItem(
            "da2",
            "Read Daily Biomedical News",
            "Read daily biomedical news",
            "DailyNews",
            1,
            "read_news_accum",
            "read_news",
            brain,
          ),
          dailyItem(
            "da3",
            "Start Device of the Day",
            "Start today's featured device",
            "DeviceOfTheDay",
            1,
            "deviceOftheDay_accum",
            "deviceOftheDay",
            gear,
          ),
          dailyItem(
            "da4",
            "Open any course/device for ≥5 minutes",
            "Study for at least 5 minutes",
            "openCourse",
            2,
            "open_course_count",
            "open_course",
            analysis,
          ),
          dailyItem(
            "da5",
            "Use the Search Bar",
            "Use search functionality",
            "DailySearch",
            1,
            "search_accum",
            "search",
            analysis,
          ),
          dailyItem(
            "da6",
            "Open Digital Notepad",
            "Access your digital notes",
            "DigitalNotePad",
            1,
            "notepad_accum",
            "notepad",
            brain,
          ),
          dailyItem(
            "da7",
            "Listen to AI Voice Narration",
            "Listen to audio explanations",
            "AiVoice",
            1,
            "audio_accum",
            "audio",
            chat,
          ),
        ],
      },
      {
        title: "Learning Progress",
        items: [
          dailyItem(
            "lp1",
            "Complete MCQ Quiz (≥70%)",
            "Score 70% or higher on MCQ quiz",
            "MCQS",
            3,
            "mcq_quiz_count",
            "mcq_quiz",
            brain,
          ),
          dailyItem(
            "lp2",
            "Complete Fill-in-the-Blank Quiz (≥70%)",
            "Score 70% or higher on FIB quiz",
            "FillInTheeBlanksQuiz",
            2,
            "fib_quiz_count",
            "fib_quiz",
            brain,
          ),
          dailyItem(
            "lp3",
            "Complete an entire chapter",
            "Finish a complete chapter",
            "ChapterComplete",
            2,
            "chapter_complete_count",
            "chapter_complete",
            analysis,
          ),
          milestoneItem(
            "lp4",
            "Reach 25% of a Course",
            "Complete 25% of any course",
            "Course25",
            "course_25",
            ash,
          ),
          milestoneItem(
            "lp5",
            "Reach 50% of a Course",
            "Complete 50% of any course",
            "Course50",
            "course_50",
            ash,
          ),
          milestoneItem(
            "lp6",
            "Complete Course (100%) & Earn Certificate",
            "Finish an entire course",
            "Course100",
            "course_complete",
            ash,
          ),
          milestoneItem(
            "lp7",
            "Save a course note in the Digital Notepad",
            "Save notes from course content",
            "SaveCourseNotePad",
            "course_note_saved",
            brain,
          ),
        ],
      },
      {
        title: "Device Progress",
        items: [
          dailyItem(
            "dp1",
            "Study any device section",
            "Study any device learning section",
            "DeviceStudy",
            2,
            "device_section_study_count",
            "device_section_study",
            gear,
          ),
          milestoneItem(
            "dp2",
            "Reach 25% of a Device",
            "Complete 25% of any device",
            "Device25",
            "device_25",
            ash,
          ),
          milestoneItem(
            "dp3",
            "Reach 50% of a Device",
            "Complete 50% of any device",
            "Device50",
            "device_50",
            ash,
          ),
          milestoneItem(
            "dp4",
            "Complete Device (100%) & Earn Certificate",
            "Master an entire device",
            "Device100",
            "device_complete",
            ash,
          ),
        ],
      },
      {
        title: "Community & Social EP",
        items: [
          dailyItem(
            "cs1",
            "Create community post",
            "Share your thoughts with community",
            "CreateCommunityPost",
            1,
            "create_post_accum",
            "create_post",
            chat,
          ),
          dailyItem(
            "cs2",
            "Comment on a post",
            "Engage with community posts",
            "CommentOnCommunityPost",
            3,
            "comment_accum",
            "comment",
            chat,
          ),
          dailyItem(
            "cs3",
            "React to posts",
            "React to community content",
            "ReactOnCommunityPost",
            5,
            "react_count",
            "react_post",
            chat,
          ),
          dailyItem(
            "cs4",
            "Add a new friend",
            "Expand your network",
            "AddNewFriend",
            1,
            "add_friend_accum",
            "add_friend",
            chat,
          ),
          dailyItem(
            "cs5",
            "Reply to a comment thoughtfully",
            "Engage in meaningful discussions",
            "ReplyOnComment",
            1,
            "reply_comment_accum",
            "reply_comment",
            chat,
          ),
        ],
      },
    ];
  }, [progressData, pointsData, calculateProgress]);

  // Loading state
  if (loading) return <LoadingShimmer />;

  // Not logged in
  if (!userId) {
    return (
      <div className="ways_to_earn_points_clown">
        <div className="ways_to_earn_points_container">
          <div className="ways_to_earn_points">
            Ways To Earn Essentia Points (EP)<span>.</span>
          </div>
          <div className="earn_daily_egyt">
            <div className="login-message">
              Please log in to view your Essentia Points progress
            </div>
          </div>
        </div>
      </div>
    );
  }

  // No progress data yet
  if (!progressData || !categories) {
    return (
      <div className="ways_to_earn_points_clown">
        <div className="ways_to_earn_points_container">
          <div className="ways_to_earn_points">
            Ways To Earn Essentia Points (EP)<span>.</span>
          </div>
          <div className="earn_daily_egyt">
            <div className="no-data-message">
              Start earning Essentia Points! Complete your first action to
              begin.
            </div>
          </div>
        </div>
      </div>
    );
  }
  const handleBackNavigate = () => {
    navigate(-1);
  };
  const handleDashboardNavigate = () => {
    navigate("/userDashboard");
  };
  // Main render
  return (
    <div className="ways_to_earn_points_clown">
      <div className="ways_to_earn_points_container">
        <div className="ways_to_earn_points">
          <div className="epBackButton">
            <button onClick={handleBackNavigate}>
              Back <RiArrowGoBackFill />
            </button>
          </div>
          <p>
            Ways To Earn Essentia Points (EP)<span>.</span>
          </p>
          <div className="epBackButton">
            <button onClick={handleDashboardNavigate}>
              Dashboard <MdDashboard />
            </button>
          </div>
        </div>
        <div className="earn_daily_egyt">
          <div className="earn_daily_towards_point">
            <CategorySection category={categories[0]} />
            <CategorySection category={categories[1]} />
          </div>
          <div className="earn_daily_towards_point">
            <CategorySection category={categories[2]} />
            <CategorySection category={categories[3]} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default BMearnedPoints;
