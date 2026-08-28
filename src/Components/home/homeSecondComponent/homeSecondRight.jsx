import { useState, useEffect } from "react";
import "./homeSecondRight.css";
import flag1 from "../../../assets/flag1.png";
import flag2 from "../../../assets/flag2.png";
import flag3 from "../../../assets/flag3.png";

const images = [flag1, flag2, flag3];

export default function HomeSecondImage() {
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [fade, setFade] = useState(false);

    useEffect(() => {
        const interval = setInterval(() => {
            setFade(true); // Start fade-out effect
            setTimeout(() => {
                setCurrentImageIndex((prevIndex) => (prevIndex + 1) % images.length);
                setFade(false); // Start fade-in effect
            }, 100); // Short delay to ensure smooth transition
        }, 3000);

        return () => clearInterval(interval);
    }, []);

    return (
        <div className="homeSecondRightMain">
            <img 
                src={images[currentImageIndex]} 
                alt="flag" 
                className={fade ? "fade-out , skipopen" : "fade-in, skipopen"} 
            />
        </div>
    );
}
