import { useNavigate } from "react-router-dom";
import { boardRoomPath } from "../../boardRoomDashboard/boardRoomPaths";
import "./tutorDashboardSections.css";
import "./myScheduleSection.css";

const ACTIVE_COHORTS = [
    {
        index: "1",
        name: "MRI",
        accent: "mri",
        schedule: "Mon & Wed · 7:00pm UTC",
        duration: "4 Weeks - 8 live Lectures",
    },
    {
        index: "2",
        name: "Therapeutic Devices",
        accent: "therapeutic",
        schedule: "Tue & Thu · 6:00pm UTC",
        duration: "4 Weeks - 8 live Lectures",
    },
];

const WEEKLY_SLOTS = [
    {
        day: "Monday",
        courseName: "MRI",
        accent: "mri",
        time: "7:00pm UTC",
        students: "13 students",
    },
    {
        day: "Tuesday",
        courseName: "Therapeutic Medical Devices",
        accent: "therapeutic",
        time: "6:00pm UTC",
        students: "9 students",
    },
    {
        day: "Wednesday",
        courseName: "MRI",
        accent: "mri",
        time: "7:00pm UTC",
        students: "13 students",
    },
    {
        day: "Thursday",
        courseName: "Therapeutic Medical Devices",
        accent: "therapeutic",
        time: "6:00pm UTC",
        students: "9 students",
    },
];

export default function MyScheduleSection() {
    const navigate = useNavigate();

    const handleStartLiveLecture = () => {
        navigate(boardRoomPath("live-lecture-room", { tutor: true }));
    };

    return (
        <div className="tutorDashboardSection myScheduleSection">
            <h2>
                My Schedule<span>.</span>
            </h2>
            <p className="tutorDashboardSectionLead">
                Every upcoming live lecture across all your cohorts. All in one view.
            </p>

            <div className="myScheduleBoard">
                <div className="myScheduleCohortSummary">
                    {ACTIVE_COHORTS.map((cohort) => (
                        <div
                            key={cohort.index}
                            className="myScheduleCohortSummaryCol"
                        >
                            <p className="myScheduleCohortIndex">{cohort.index}</p>
                            <p
                                className={`myScheduleCohortName myScheduleCohortName--${cohort.accent}`}
                            >
                                {cohort.name}
                            </p>
                            <p className="myScheduleCohortSchedule">{cohort.schedule}</p>
                            <p className="myScheduleCohortDuration">{cohort.duration}</p>
                        </div>
                    ))}
                </div>

                <div className="myScheduleWeeklyBar">
                    <span>Weekly view</span>
                </div>

                <div className="myScheduleWeeklyGrid">
                    {WEEKLY_SLOTS.map((slot) => (
                        <div key={slot.day} className="myScheduleWeeklyCol">
                            <p className="myScheduleDay">{slot.day}</p>
                            <p
                                className={`myScheduleCourse myScheduleCourse--${slot.accent}`}
                            >
                                {slot.courseName}
                            </p>
                            <p className="myScheduleTime">{slot.time}</p>
                            <p className="myScheduleStudents">{slot.students}</p>
                            <button
                                type="button"
                                className="myScheduleStartBtn"
                                onClick={handleStartLiveLecture}
                            >
                                Start Live Lecture
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
