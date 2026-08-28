import LearningPartnerLeft from "./learningPartnerleft";
import "./learningPartnerpoints.css";
import LearningpartnerRight from "./learningPartnerRight";

export default function LearningPartnerPoints(){
    return(
        <>
        <div className="learningParnetPointsMain">
            <div className="learningpartnerPoints">
                <LearningPartnerLeft/>
                <LearningpartnerRight/>
            </div>
        </div>
        </>
    )
}