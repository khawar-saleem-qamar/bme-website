import "./companion.css";
import CompanionLeft from "./companionLeft";
import CompanionRight from "./companionRight";

export default function CompanionMain(){
    return(
        <>
        <div className="companionMain">
            <div className="compnaion">
                <CompanionLeft/>
                <CompanionRight/>
            </div>
        </div>
        </>
    )
}