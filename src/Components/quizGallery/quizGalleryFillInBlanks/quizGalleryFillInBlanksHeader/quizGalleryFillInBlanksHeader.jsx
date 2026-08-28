import { useParams } from "react-router-dom";

export default function QuizGalleryFillInBlanksHeader(){
    const {courseName} = useParams();
    return(
        <>
        <div className="homeHeadMain">
        <div className="quizGalleryMcqsHeader">
            <p>
            Fill in the Blanks Quiz<span>.</span>
            </p>
            <p>
           {courseName}
            </p>
        </div>
        </div>
        </>
    )
}