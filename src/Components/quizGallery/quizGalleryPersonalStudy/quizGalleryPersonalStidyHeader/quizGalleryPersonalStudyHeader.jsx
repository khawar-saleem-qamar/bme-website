import { useParams } from "react-router-dom"

export default function QuizGalleryPersonalStidyHeader(){
    const { courseName } = useParams();
    return(
        <>
       <div className="homeHeadMain">
       <div className="quizGalleryMcqsHeader">
            <p>
            Personal Study Quiz<span>.</span>
            </p>
            <p>
           {courseName}
            </p>
        </div>
       </div>
        </>
    )
}