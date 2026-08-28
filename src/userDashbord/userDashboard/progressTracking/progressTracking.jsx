import { useState, useEffect } from "react";
import "./progressTracking.css";
import { axisClasses, BarChart } from "@mui/x-charts";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "../../../firebase";

export default function ProgressTrackingGraph() {
  const [filter, setFilter] = useState("Daily");
  const [dataset, setDataset] = useState([]);
  const userId = localStorage.getItem("uid");

  // Function to fetch and process Firestore data
  useEffect(() => {
    const fetchData = async () => {
      if (!userId) return;

      try {
        const userDocRef = doc(firestore, "users", userId);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
          const userData = userDoc.data();
          const gainedPoints = userData.GainedPoints || [];
          const quizzes = userData.quizzes || [];

          let processedData = [];

          if (filter === "Daily") {
            // Aggregate by day (last 7 days for simplicity)
            const days = Array.from({ length: 7 }, (_, i) => {
              const date = new Date();
              date.setDate(date.getDate() - i);
              return date.toLocaleDateString("en-US", {
                day: "2-digit",
                month: "short",
              });
            }).reverse();

            processedData = days.map((day) => ({
              period: day,
              Courses: 0,
              Quiz: 0,
            }));

            gainedPoints.forEach((point) => {
              const timestamp = point.timestamp.toDate();
              const dayStr = timestamp.toLocaleDateString("en-US", {
                day: "2-digit",
                month: "short",
              });
              const index = days.indexOf(dayStr);
              if (index !== -1) {
                processedData[index].Courses += point.points;
              }
            });

            quizzes.forEach((quiz) => {
              const timestamp = quiz.timestamp.toDate();
              const dayStr = timestamp.toLocaleDateString("en-US", {
                day: "2-digit",
                month: "short",
              });
              const index = days.indexOf(dayStr);
              if (index !== -1) {
                const percentage =
                  (quiz.quiz_obtained_marks / quiz.quiz_total_marks) * 100;
                processedData[index].Quiz += percentage;
              }
            });
          } else if (filter === "Weekly") {
            // Aggregate by week (last 4 weeks)
            const weeks = Array.from({ length: 4 }, (_, i) => `Week ${i + 1}`);
            processedData = weeks.map((week) => ({
              period: week,
              Courses: 0,
              Quiz: 0,
            }));

            gainedPoints.forEach((point) => {
              const timestamp = point.timestamp.toDate();
              const weekNumber = Math.floor(
                (new Date() - timestamp) / (7 * 24 * 60 * 60 * 1000)
              );
              if (weekNumber >= 0 && weekNumber < 4) {
                processedData[3 - weekNumber].Courses += point.points;
              }
            });

            quizzes.forEach((quiz) => {
              const timestamp = quiz.timestamp.toDate();
              const weekNumber = Math.floor(
                (new Date() - timestamp) / (7 * 24 * 60 * 60 * 1000)
              );
              if (weekNumber >= 0 && weekNumber < 4) {
                const percentage =
                  (quiz.quiz_obtained_marks / quiz.quiz_total_marks) * 100;
                processedData[3 - weekNumber].Quiz += percentage;
              }
            });
          } else if (filter === "Monthly") {
            // Aggregate by month (default)
            const months = [
              "Jan",
              "Feb",
              "Mar",
              "Apr",
              "May",
              "Jun",
              "Jul",
              "Aug",
              "Sep",
              "Oct",
              "Nov",
              "Dec",
            ];
            processedData = months.map((month) => ({
              period: month,
              Courses: 0,
              Quiz: 0,
            }));

            gainedPoints.forEach((point) => {
              const timestamp = point.timestamp.toDate();
              const monthIndex = timestamp.getMonth();
              processedData[monthIndex].Courses += point.points;
            });

            quizzes.forEach((quiz) => {
              const timestamp = quiz.timestamp.toDate();
              const monthIndex = timestamp.getMonth();
              const percentage =
                (quiz.quiz_obtained_marks / quiz.quiz_total_marks) * 100;
              processedData[monthIndex].Quiz += percentage;
            });
          } else if (filter === "Yearly") {
            // Aggregate by year (last 5 years)
            const currentYear = new Date().getFullYear();
            const years = Array.from(
              { length: 5 },
              (_, i) => `${currentYear - i}`
            );
            processedData = years.reverse().map((year) => ({
              period: year,
              Courses: 0,
              Quiz: 0,
            }));

            gainedPoints.forEach((point) => {
              const timestamp = point.timestamp.toDate();
              const year = timestamp.getFullYear();
              const index = years.indexOf(`${year}`);
              if (index !== -1) {
                processedData[index].Courses += point.points;
              }
            });

            quizzes.forEach((quiz) => {
              const timestamp = quiz.timestamp.toDate();
              const year = timestamp.getFullYear();
              const index = years.indexOf(`${year}`);
              if (index !== -1) {
                const percentage =
                  (quiz.quiz_obtained_marks / quiz.quiz_total_marks) * 100;
                processedData[index].Quiz += percentage;
              }
            });
          }

          setDataset(processedData);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };

    fetchData();
  }, [userId, filter]); // Add filter as a dependency

  const chartSetting = {
    yAxis: [
      {
        label: "",
        valueFormatter: (value) => `${value}`,
      },
    ],
    width: "100%",
    height: 300,
    sx: {
      [`.${axisClasses.left} .${axisClasses.label}, .${axisClasses.left} .${axisClasses.tickLabel}`]:
        {
          fill: "white",
        },
      [`.${axisClasses.bottom} .${axisClasses.tickLabel}`]: {
        fill: "white",
      },
      [`.${axisClasses.left} .MuiChartsAxis-line`]: {
        stroke: "transparent",
      },
      [`.MuiChartsAxis-right .MuiChartsAxis-line`]: {
        stroke: "#01CBC42E",
        strokeWidth: "0.92px",
      },
    },
  };

  return (
    <div className="progressTrackingBox">
      <div className="progressTrackingBoxHeading">
        <div className="progressTrackingBoxHeadingLeft">
          <p>Progress Tracking</p>
        </div>
        <div className="progressTrackingBoxHeadingRight">
          <p>Stat Summary</p>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="filterSelect"
          >
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="Monthly">Monthly</option>
            <option value="Yearly">Yearly</option>
          </select>
        </div>
      </div>

      <div style={{ width: "100%", overflowX: "auto" }}>
        <BarChart
          dataset={dataset}
          borderRadius={3}
          xAxis={[
            {
              scaleType: "band",
              dataKey: "period", // Updated to use 'period' instead of 'month'
              categoryGapRatio: 0.5,
              barGapRatio: 0.4,
            },
          ]}
          slotProps={{ legend: { hidden: true } }}
          series={[
            { dataKey: "Courses", label: "Courses", color: "#0CC0DF" },
            { dataKey: "Quiz", label: "Quizzes", color: "#DB5C00" },
          ]}
          {...chartSetting}
          width={undefined}
        />
        <div className="barcartLegend">
          <div className="colorBoxLegend"></div>
          <p>Course</p>
          <div className="colorBoxLegend colorBoxLegendOrange"></div>
          <p>Quiz</p>
        </div>
      </div>
    </div>
  );
}
