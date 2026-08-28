import { useEffect, useRef } from "react";
import gsap from "gsap";
import "./connnectpointsLeft.css";
import img1 from "../../../assets/connectPoint1.png";
import img2 from "../../../assets/connectPoint2.png";
import img3 from "../../../assets/connectPoint3.png";
import img4 from "../../../assets/connectPoint4.png";

export default function ConnectPointsLeft() {
    const group1Img1 = useRef(null);
    const group1Img2 = useRef(null);
    const group2Img1 = useRef(null);
    const group2Img2 = useRef(null);

    useEffect(() => {
        const smallSize = { width: "274px", height: "240px" };
        const largeSize = { width: "300px", height: "285px" };

        const tl = gsap.timeline({ repeat: -1, yoyo: true, repeatDelay: 3 });

        tl.to([group1Img1.current, group2Img2.current], {
            width: largeSize.width,
            height: largeSize.height,
            duration: 2
        }).to([group1Img2.current, group2Img1.current], {
            width: smallSize.width,
            height: smallSize.height,
            duration: 2
        }, "-=2");

        tl.to([group1Img1.current, group2Img2.current], {
            width: smallSize.width,
            height: smallSize.height,
            duration: 2
        }).to([group1Img2.current, group2Img1.current], {
            width: largeSize.width,
            height: largeSize.height,
            duration: 2
        }, "-=2");
    }, []);

    const handleMouseEnter = (e) => {
        gsap.to(e.currentTarget, { scale: 1.1, duration: 0.2, ease: "power2.out" });
    };
    
    const handleMouseLeave = (e) => {
        gsap.to(e.currentTarget, { scale: 1, duration: 0.2, ease: "power2.out" });
    };
    

    return (
        <div className="connectPointsLeft">
            <div className="connectPointsLeftImggroup1">
                <img ref={group1Img1} src={img1} alt="" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave} />
                <img ref={group1Img2} src={img2} alt="" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave} />
            </div>
            <div className="connectPointsLeftImggroup2">
                <img ref={group2Img1} src={img3} alt="" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave} />
                <img ref={group2Img2} src={img4} alt="" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave} />
            </div>
        </div>
    );
}
