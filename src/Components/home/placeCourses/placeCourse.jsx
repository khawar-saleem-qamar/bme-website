import "../place/place.css";
import PlacesCourseLeft from "./placeCourseLeft";
import PlacesCourseRight from "./placeCourseRight";


export default function PlaceCourses(){
    return(
        <>
        <div className="placeDeviceMain">
            <div className="placeDevice">
                <PlacesCourseLeft/>
                <PlacesCourseRight/>
            </div>
        </div>
        </>
    )
}