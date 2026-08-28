import "./SpecialistCard.css";
import { useState } from "react";
import ratingStar from "../tutorAssets/star.png";

/**
 * Reusable BME Specialist card.
 *
 * Props:
 *  - filterName: string (e.g. "Academic Specialists")
 *  - filterBorder: string (CSS color used for the filter pill border)
 *  - filterImage: string (image src for the filter icon)
 *  - rating: number (0-5)
 *  - image: string (profile image src)
 *  - name: string (specialist name)
 *  - expertise: string (short description)
 *  - coursesSelected: Array<{
 *        courseImage, courseName, sessionsPerWeek, pricePerSession,
 *        cohortStartDate, cohortEndDate, cohortDay, cohortTime, spotsRemaining
 *    }>
 *  - buttonText: string (enroll button text, defaults to "Enroll")
 *  - getToKnowText: string (optional override for the "Get to know" button)
 *  - viewText: string (optional override for the bottom view text)
 *  - className: string (optional extra class on the outer wrapper)
 *  - onEnroll: (course, index) => void
 *  - onNotify: (course, index) => Promise<boolean> | boolean
 *        Called for "Notify me". Resolving truthy switches the button into the
 *        notified state for that course.
 *  - onGetToKnow: () => void
 *  - onViewProfile: () => void
 */
export default function SpecialistCard({
    filterName,
    filterBorder = "#016efd",
    filterImage,
    rating = 0,
    image,
    name,
    expertise,
    coursesSelected = [],
    buttonText = "Join now",
    getToKnowText,
    viewText = "View full profile · Schedule · Book",
    className = "",
    onEnroll,
    onNotify,
    onGetToKnow,
    onViewProfile,
}) {
    const firstName = name ? name.split(" ")[0] : "";
    const knowLabel = getToKnowText || `Get to know ${firstName}`;

    const [notifiedSet, setNotifiedSet] = useState(() => new Set());
    const [notifyingIndex, setNotifyingIndex] = useState(null);

    const handleNotifyClick = async (course, courseIndex) => {
        if (
            !onNotify ||
            notifiedSet.has(courseIndex) ||
            notifyingIndex === courseIndex
        ) {
            return;
        }
        setNotifyingIndex(courseIndex);
        try {
            const ok = await onNotify(course, courseIndex);
            if (ok) {
                setNotifiedSet((prev) => {
                    const next = new Set(prev);
                    next.add(courseIndex);
                    return next;
                });
            }
        } finally {
            setNotifyingIndex(null);
        }
    };

    return (
        <div className={`specilistcardMain ${className}`.trim()}>
            <div className="specialistCard">
                {/* Top Section - Filter + Rating */}
                <div className="specialCardTop">
                    <div className="specialistFilter">
                        <p style={{ border: `2px solid ${filterBorder}` }}>
                            {filterName}
                        </p>
                        {filterImage && (
                            <img src={filterImage} alt={filterName} />
                        )}
                    </div>

                    <div className="specialistRatings">
                        <div className="specialStarts">
                            {[...Array(5)].map((_, i) => (
                                <img
                                    key={i}
                                    src={ratingStar}
                                    alt="Star"
                                    className={i < rating ? "filled" : "empty"}
                                />
                            ))}
                        </div>
                        <p>{rating}/5</p>
                    </div>
                </div>

                {/* Profile Image */}
                <div className="specialImage">
                    <img src={image} alt={name} />
                </div>

                {/* Name */}
                <div className="specialistName">
                    <h2>{name}</h2>
                </div>

                {/* Expertise */}
                <div className="specialistDisc">
                    <p>{expertise}</p>
                </div>

                {/* Teaches Section */}
                <div className="speciltsHead">
                    <h2>Teaches:</h2>
                </div>

                {/* Courses */}
                <div className="specialistCourses">
                    {coursesSelected.map((course, courseIndex) => (
                        <div key={courseIndex} className="courseCard">
                            <div className="courseDetails courseDetails3">
                                <p>
                                    {
                                        course.upComingCohort ? "Enrollment open for next Cohort." : "Cohort in progress."
                                    }
                                </p>
                            </div>
                            <div className="courseImage">
                                <img
                                    src={course.courseImage}
                                    alt={course.courseName}
                                />
                                <h3>{course.courseName}</h3>
                            </div>
                            <div className="courseDetails">
                                <p className="CardsCourseDetailsCohortPop CardsCourseDetailsCohortPop1">
                                    {course.sessionsPerWeek} Sessions per month tutoring
                                </p>
                                <p>
                                    <span>$</span>
                                    {Number(course.monthlyPrice || 320).toFixed(0)}
                                    /month
                                    {course.upComingCohort
                                        ? " · Mid-cohort join"
                                        : " · Full cohort"}
                                </p>
                                <p className="CardsCourseDetailsCohortPop CardsCourseDetailsCohortPop2">     
                                   {course.upComingCohort ? `Stared on  ${course.cohortStartDate} ends ${course.cohortEndDate}` : (
                                    <>
                                    <div className="nextCohortHeading">
                                        <h2>
                                            Next cohort start/End 
                                        </h2>
                                    </div>
                                    </>
                                   )}
                                </p>
                                {course.upComingCohort && (
                                     <p>
                                    <span>{course.spotsRemaining}</span>
                                    /8 live sessions remaining
                                </p>
                                )}
                               
                               
                            </div>
                          {  course.upComingCohort ? (
                            <>
                              <div className="enrollbutton">
                                <button
                                    className="enrollButton"
                                    onClick={() =>
                                        onEnroll && onEnroll(course, courseIndex)
                                    }
                                >
                                    {buttonText}
                                </button>
                            </div>
                             <div className="courseDetails">
                                <p className="CardsCourseDetailsCohortPop CardsCourseDetailsCohortPop3">
                                    All past sessions recorded.
                                </p> 
                            </div>
                            <div className="specialistCardNotify">
                                <p>
                                    Or Join the next cohort Enrollment that opens in 
                                </p>
                                <h2>
                                  <span>{course.enrollmentOpenDays} days</span>
                                  {course.enrollmentOpenDate ? (
                                    <> on <span>({course.enrollmentOpenDate})</span></>
                                  ) : null}
                                </h2>
                               
                            </div>
                            <div className="specialNotifymeButton">
                                <button
                                    onClick={() =>
                                        handleNotifyClick(course, courseIndex)
                                    }
                                    disabled={
                                        notifiedSet.has(courseIndex) ||
                                        notifyingIndex === courseIndex
                                    }
                                >
                                    {notifiedSet.has(courseIndex)
                                        ? "We'll notify you"
                                        : notifyingIndex === courseIndex
                                        ? "Saving..."
                                        : "Notify me"}
                                </button>
                            </div>
                            </>
                          )
                          :
                          (
                            <>
                            <div className="upcomingCohortTime">
                                <p>
                                    {course.cohortStartDate} - {course.cohortEndDate}
                                </p>
                                <p>
                                    {course.cohortDay} {course.cohortTime}
                                </p>
                            </div>
                            <div className="upcomingCohortEnrollment">
                                <p>
                                    Enrollment Open
                                </p>
                                <h2>
                                    {course.spotsRemaining} Spots Remaining
                                </h2>
                                <button
                                    onClick={() =>
                                        onEnroll && onEnroll(course, courseIndex)
                                    }
                                >
                                    Enroll in next cohort
                                </button>
                            </div>
                            </>
                          )
                          }
                        </div>
                    ))}
                </div>
            </div>

            <div className="specialistGetButton">
                <button onClick={onGetToKnow}>{knowLabel}</button>
            </div>

            <div className="specialistViewText">
                <p onClick={onViewProfile}>{viewText}</p>
            </div>
        </div>
    );
}
