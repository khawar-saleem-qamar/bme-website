import ConnectHomeLeft from "../connect/connectHomeLeft";
import "./connectPoints.css";
import ConnectPointsLeft from "./connectpointsLeft";
import ConnectPointsRight from "./connectPointsRight";

export default function ConnectPoints(){
    return(
        <>
        <div className="connectsPointsMain">
            <div className="connectPoints">
                <ConnectPointsLeft/>
                <ConnectPointsRight/>
            </div>
        </div>
        </>
    )
}