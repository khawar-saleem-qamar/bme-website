import ToggleSwitch from "../../../customComponents/toggleSwitch/toggleSwitch";
import "./deviceLibrarySectionHead.css";

export default function DeviceLibraryDetailSectionHead() {

    return (
        <div className="deviceLibraryDetailsHead">
            <div className="deviceLibraryDetailsHeadToggle">
                <p>
                Switch to Presentation Mode
                </p>
                <ToggleSwitch/>
            </div>
               <div className="deviceLibraryDetailHeading">
                <p>
                Introduction to Therapeutic devices
                </p>
               </div>
        </div>
    );
}
