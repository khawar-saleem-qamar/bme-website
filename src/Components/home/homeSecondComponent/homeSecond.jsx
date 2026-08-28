import "./homeSecond.css";
import HomeSecondLeft from "./homeSecondLeft";
import HomeSecondImage from "./homeSecondRight";

export default function ShippingTomorrow() {
    return (
        <>
            <div className="shippingMain">
                <div className="shipping">
                    <HomeSecondLeft />
                    <HomeSecondImage />
                </div>
            </div>
        </>
    )
}