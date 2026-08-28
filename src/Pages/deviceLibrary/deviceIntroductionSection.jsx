import { useState, useEffect, useRef } from "react";
import { doc, getDoc } from "firebase/firestore";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { firestore } from "../../firebase";
import DeviceIntroCards from "../../Components/deviceLibrarySection/deviceIntroCards/deviceIntroCards";
import DeviceIntroductionSectionHead from "../../Components/deviceLibrarySection/deviceIntroduction/deviceIntroductionHead/deviceIntroductionHead";
import CourseDetailsSliderA from "../../Components/CourseSectionPage/courseDetailPage/courseDetailSliderA/courseDetailsSliderA";
import NavBarImg from "../../Components/Navbar/navbarImg";
import NavBar from "../../Components/Navbar/navbar";

export default function DeviceIntroductionSectionMain() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const deviceIntroRef = useRef(null);
  const { deviceId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Log deviceId and location for debugging
  useEffect(() => {
    console.log("Component rendered with deviceId:", deviceId, "Location:", location.pathname);
  }, [deviceId, location.pathname]);

  // Handle browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      console.log("Popstate triggered, re-fetching data for deviceId:", deviceId);
      setImages([]); // Clear images to force re-fetch
      setLoading(true);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [deviceId]);

  // Check authentication status


  // Validate URL helper function
  const isValidURL = (url) => {
    if (typeof url !== "string" || url.trim() === "") return false;
    try {
      new URL(url);
      return true;
    } catch {
      console.warn(`Invalid URL: ${url}`);
      return false;
    }
  };

  // Fetch product images
  useEffect(() => {
    setImages([]); // Clear previous images
    setLoading(true); // Reset loading state
    const fetchProductImages = async () => {
      try {
        console.log("Fetching images for deviceId:", deviceId);
        const docRef = doc(firestore, "products", deviceId);
        // Optionally force server fetch to avoid caching issues
        // const docSnap = await getDoc(docRef, { source: "server" });
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          console.log("Firestore data:", data);
          const productImages = data.productImageUrls || [];
          if (productImages.length === 0) {
            console.warn(`No productImageUrls found for deviceId: ${deviceId}`);
            setImages([]);
            return;
          }
          const newImages = productImages.map((item) => ({
            image: isValidURL(item.url) ? item.url : "/path/to/fallback-image.jpg",
            thumbnail: isValidURL(item.thumbnailUrl || item.url)
              ? item.thumbnailUrl || item.url
              : "/path/to/fallback-image.jpg",
            description: item.description || "",
          }));
          console.log("Mapped images:", newImages);
          setImages(newImages);
        } else {
          console.error(`No document found for deviceId: ${deviceId}`);
          setImages([]);
        }
      } catch (error) {
        console.error("Error fetching product images:", error);
        setImages([]);
      } finally {
        setLoading(false);
      }
    };

    fetchProductImages();
  }, [deviceId]);

  // Log images state for debugging
  useEffect(() => {
    console.log("Images state updated:", images);
  }, [images]);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, []);

  // Scroll handler
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setIsScrolled(currentScrollY > 50);
      setLastScrollY(currentScrollY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY]);

  return (
    <>
      <div className="navbarMain">
        <div className={`navbarHomeMax ${isScrolled ? "scrolled" : ""}`}>
          <div className="nabarHomeMain">
            <div className="navbarHome">
              <NavBarImg />
              <div className="navbarHead">
                <NavBar />
              </div>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <>
          <DeviceIntroductionSectionHead />
          <div className="deviceImgSliderChnaged">
            <CourseDetailsSliderA
              sliderImages={[]}
              thumbnailImages={[]}
              loading
            />
          </div>
        </>
      ) : images.length === 0 ? (
        <div className="no-images">No images found for this device.</div>
      ) : (
        <>
          <DeviceIntroductionSectionHead />
          <div className="deviceImgSliderChnaged">
            <CourseDetailsSliderA
              sliderImages={images.map((item) => item.image)}
              thumbnailImages={images.map((item) => item.thumbnail)}
              loading={loading}
              onImageClick={(url) => console.log("Image clicked:", url)}
            />
          </div>
          <div ref={deviceIntroRef}>
            <DeviceIntroCards />
          </div>
        </>
      )}
    </>
  );
}