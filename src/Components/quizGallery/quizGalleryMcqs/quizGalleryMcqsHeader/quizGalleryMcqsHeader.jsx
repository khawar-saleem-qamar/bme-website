import { useParams } from "react-router-dom";
import "./quizGalleryMcqsHeader.css";

export default function QuizGalleryMcqsHeader(){
    const { courseName } = useParams();
    return(
        <>
        <div className="homeHeadMain">
        <div className="quizGalleryMcqsHeader">
            <p>
            Multiple Choice Quiz <span>.</span>
            </p>
            <p>
            {courseName}
            </p>
        </div>
        </div>
       
        </>
    )
}