import "./CohortCard.css";

/**
 * @typedef {'tutor' | 'specialist'} CohortProfileVariant
 * @typedef {'single' | 'double' | 'none'} CohortCardActions
 *
 * @typedef {Object} CohortCardAction
 * @property {string} label
 * @property {() => void} [onClick]
 *
 * @typedef {Object} CohortCardCohort
 * @property {string|import('react').ReactNode} courseImage
 * @property {string} courseName
 * @property {string} cohortDays
 * @property {string} cohortTime
 * @property {string} nextLectureDate
 * @property {string} lecturesRemaining
 * @property {string} totalLectures
 * @property {string} [profileIcon]
 * @property {string} [tutorImage]
 * @property {string} [tutorName]
 * @property {string} [specialistCategory]
 */

/**
 * @param {Object} props
 * @param {CohortCardCohort} props.cohort
 * @param {string} [props.cardTitle]
 * @param {CohortProfileVariant} [props.profileVariant='tutor']
 * @param {CohortCardActions} [props.actions='single']
 * @param {CohortCardAction} [props.primaryAction]
 * @param {CohortCardAction} [props.secondaryAction]
 * @param {CohortCardAction} [props.singleAction]
 * @param {string} [props.className]
 */
export default function CohortCard({
    cohort,
    cardTitle,
    profileVariant = "tutor",
    actions = "single",
    primaryAction,
    secondaryAction,
    singleAction,
    className = "",
}) {
    const showTutorProfile = profileVariant === "tutor";
    const singleLabel = singleAction?.label ?? "Enter Cohort Space";

    const renderCardTitle = () => {
        if (!cardTitle) return null;
        if (typeof cardTitle !== "string") {
            return <p className="cohortCardTopTitle">{cardTitle}</p>;
        }
        const titleEndsWithDot = cardTitle.trim().endsWith(".");
        return (
            <p className="cohortCardTopTitle">
                {cardTitle}
                {!titleEndsWithDot && <span>.</span>}
            </p>
        );
    };

    return (
        <div className={`cohortScheduleCardsMain ${className}`.trim()}>
              {renderCardTitle()}
            <div className="cohortCard">
              
                <div className="cohortCourseCard">
                    {typeof cohort.courseImage === "string" ? (
                        <img src={cohort.courseImage} alt="" />
                    ) : (
                        cohort.courseImage
                    )}
                    <p>{cohort.courseName}</p>
                </div>

                <div className="cohortBottom">
                    {showTutorProfile ? (
                        <div className="cohortBottomProfile">
                            <div className="cohortBottomProfileImg">
                                {cohort.profileIcon ? (
                                    <img src={cohort.profileIcon} alt="" />
                                ) : null}
                                {cohort.tutorImage ? (
                                    <img src={cohort.tutorImage} alt={cohort.tutorName ?? ""} />
                                ) : null}
                            </div>
                            {cohort.tutorName ? (
                                <div className="cohortBottomProfileName">
                                    <p>{cohort.tutorName}</p>
                                </div>
                            ) : null}
                        </div>
                    ) : (
                        <div className="cohortBottomSpecialist">
                            {cohort.profileIcon ? (
                                <div className="cohortBottomSpecialistProfile">
                                <img src={cohort.profileIcon} alt="" />
                                <p>
                                   Academic Specialist 
                                </p>
                                </div>
                            ) : null}
                            {cohort.specialistCategory ? (
                                <p>{cohort.specialistCategory}</p>
                            ) : null}
                        </div>
                    )}

                    <div className="cohortBottomSchedule">
                        <p>
                            {cohort.cohortDays} · {cohort.cohortTime}
                        </p>
                        <p>Next Live Lecture: {cohort.nextLectureDate}</p>
                        <p>
                            Live Lectures remaining:{" "}
                            <span>{cohort.lecturesRemaining}</span> of {cohort.totalLectures}
                        </p>
                    </div>
                </div>
            </div>

            {actions === "single" && (
                <div className="cohartScheduleCardButton">
                    <button type="button" onClick={singleAction?.onClick}>
                        {singleLabel}
                    </button>
                </div>
            )}

            {actions === "double" && (
                <div className="cohartScheduleCardButton cohartScheduleCardButton--double">
                    <button type="button" onClick={primaryAction?.onClick}>
                        {primaryAction?.label ?? "Primary"}
                    </button>
                    <button type="button" onClick={secondaryAction?.onClick}>
                        {secondaryAction?.label ?? "Secondary"}
                    </button>
                </div>
            )}
        </div>
    );
}

export function CohortCardGrid({ children, className = "" }) {
    return <div className={`cohortCards ${className}`.trim()}>{children}</div>;
}
