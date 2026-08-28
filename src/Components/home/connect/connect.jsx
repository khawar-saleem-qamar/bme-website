import "./connect.css";
import ConnectHomeLeft from "./connectHomeLeft";
import ConnectHomeRight from "./connectHomeRight";

export default function ConnectHome(){
    return(
        <>
        <div className="connectHomeMain">
            <div className="connectHome">
                <ConnectHomeLeft/>
                <ConnectHomeRight/>
            </div>
        </div>
        </>
    )
}