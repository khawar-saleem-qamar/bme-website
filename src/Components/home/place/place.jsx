import "./place.css";
import PlacesLeft from "./placesLeft";
import PlacesRight from "./placesRight";

export default function PlaceDeviceLibrary(){
    return(
        <>
        <div className="placeDeviceMain">
            <div className="placeDevice">
                <PlacesLeft/>
                <PlacesRight/>
            </div>
        </div>
        </>
    )
}