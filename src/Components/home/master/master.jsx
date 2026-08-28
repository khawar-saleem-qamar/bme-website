import "./master.css";
import MasterLeft from "./masterLeft";
import MasterRight from "./masterRight";

export default function MasterMain(){
    return(
        <>
        <div className="masterMain">
            <div className="master">
                <MasterLeft/>
                <MasterRight/>
            </div>
        </div>
        </>
    )
}