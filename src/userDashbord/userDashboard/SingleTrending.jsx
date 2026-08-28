import { useRef, useState } from "react";
import { useEffect } from "react";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";
import SingleTrendingDetails from "./SingleTrendingDetails";
import {
  arrayUnion,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { firestore } from "../../firebase";

const SingleTrending = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const userId = localStorage.getItem("uid");
  const hasRunThisSession = useRef(false);

  useEffect(() => {
    if (!userId) return;

    // Prevent running multiple times in the same tab session
    if (hasRunThisSession.current) return;
    hasRunThisSession.current = true;

    const processDailyLogin = async () => {
      const userDocRef = doc(firestore, "EssentiaPoints", userId);

      try {
        const snap = await getDoc(userDocRef);

        // Create document if doesn't exist (assumes it will be created elsewhere if needed)

        const data = snap.data() || {};
        const accum = Number(data?.dailyActions?.read_news_accum) || 0;
        const alreadyCompleted = data?.dailyActions?.read_news === true;

        // Already got both rewards today?
        if (alreadyCompleted || accum >= 2) {
          console.log("Daily login already fully claimed today (2/2)");
          return;
        }

        // User stayed 10 seconds → give reward
        console.log(`Waiting 10 seconds for daily login #${accum + 1}...`);
        await new Promise((r) => setTimeout(r, 10000));

        // Re-check after delay (multi-tab safety)
        const freshSnap = await getDoc(userDocRef);
        const freshData = freshSnap.data() || {};
        const currentAccum =
          Number(freshData?.dailyActions?.read_news_accum) || 0;
        const currentCompleted = freshData?.dailyActions?.read_news === true;

        if (currentCompleted || currentAccum >= 2) {
          console.log("Already claimed in another tab/session");
          return;
        }

        const dailyEP = Number(freshData?.dailyEP) || 0;
        const totalEP = Number(freshData?.totalEP) || 0;
        const hiddenPoints = Number(freshData?.hiddenPoints) || 0;
        const tier = freshData?.tier || "bronze";

        const basePointsRef = doc(firestore, "EPPoints", userId);
        const basePointsSnap = await getDoc(basePointsRef);
        const basePointsData = basePointsSnap.data();
        const basePoints = Number(basePointsData?.DailyNews) || 10;

        const capReached = dailyEP >= 200;

        const newAccum = currentAccum + 1;
        const isNowComplete = newAccum >= 1; // Complete when both are done

        let pointsToAddToDaily = 0;
        let pointsToAddToTotal = 0;
        let pointsToAddToHidden = basePoints; // Always add full to hidden

        if (!capReached) {
          pointsToAddToDaily = Math.min(basePoints, 200 - dailyEP);
          pointsToAddToTotal = pointsToAddToDaily;
        }
        // If cap reached: pointsToAddToDaily/Total remain 0

        const newDailyEP = dailyEP + pointsToAddToDaily;
        const newTotalEP = totalEP + pointsToAddToTotal;
        const newHiddenPoints = hiddenPoints + pointsToAddToHidden;

        let newTier = tier;
        if (newTotalEP >= 10000) newTier = "platinum";
        else if (newTotalEP >= 4000) newTier = "gold";
        else if (newTotalEP >= 1500) newTier = "silver";

        // Final update
        await setDoc(
          userDocRef,
          {
            dailyActions: {
              read_news_accum: newAccum,
              read_news: isNowComplete,
            },
            dailyEP: newDailyEP,
            totalEP: newTotalEP,
            hiddenPoints: newHiddenPoints,
            tier: newTier,
            lastUpdated: serverTimestamp(),
            streakHistory: arrayUnion({
              ep: pointsToAddToDaily,
              subtitle: "You Read the News Section",
              timestamp: new Date(),
              title: "Read News Section",
              type: "ep_earned",
            }),
          },
          { merge: true },
        );

        console.log(
          `Daily Login #${newAccum}/2 → ` +
            `${
              capReached
                ? `Cap reached: +0 visible, +${basePoints} hidden`
                : `+${pointsToAddToDaily} EP (visible), +${basePoints} hidden`
            } ` +
            `${isNowComplete ? "TASK COMPLETED!" : ""}`,
        );
      } catch (error) {
        console.error("Daily login reward error:", error);
        hasRunThisSession.current = false; // allow retry if failed
      }
    };

    processDailyLogin();
  }, [userId]);
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  return (
    <>
      <div className="navbarMain">
        <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
          <div className="nabarHomeMain">
            <div className="navbarHome">
              <NavBarImg />
              <div className="navbarHead">
                <NavBar />
              </div>
            </div>
          </div>
        </div>
      </div>
      <SingleTrendingDetails />
    </>
  );
};

export default SingleTrending;
