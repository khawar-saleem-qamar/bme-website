import "./1stSlide.css";
import { useEffect, useRef, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import { firestore } from "../../../../firebase";

// Map common device name variations to standardized names
const deviceNameMapping = {
  spect: "SPECT SCANNER",
  "spect scan": "SPECT SCANNER",
  "spect scanner": "SPECT SCANNER",
  eeg: "EEG (Electroencephalogram) Machine",
  electroencephalogram: "EEG (Electroencephalogram) Machine",
  "eeg (electroencephalogram) machine": "EEG (Electroencephalogram) Machine",
  pem: "POSITRON EMISSION MAMMOGRAPHY (PEM) SCANNER",
  "pem scanner": "POSITRON EMISSION MAMMOGRAPHY (PEM) SCANNER",
  "positron emission mammography (pem) scanner": "POSITRON EMISSION MAMMOGRAPHY (PEM) SCANNER",
  iabp: "INTRA AORTIC BALLOON PUMP (IABP)",
  "intra-aortic balloon pump": "INTRA AORTIC BALLOON PUMP (IABP)",
  "intra aortic balloon pump (iabp)": "INTRA AORTIC BALLOON PUMP (IABP)",
  tens: "Transcutaneous Electrical Nerve Stimulator (TENS)",
  "tens unit": "Transcutaneous Electrical Nerve Stimulator (TENS)",
  "transcutaneous electrical nerve stimulation": "Transcutaneous Electrical Nerve Stimulator (TENS)",
  "transcutaneous electrical nerve stimulator (tens)": "Transcutaneous Electrical Nerve Stimulator (TENS)",
};

export default function FirstSlide() {
  const [devices, setDevices] = useState([]);
  const cardRefs = useRef([]);
  const navigate = useNavigate();

  // Fetch devices from Firestore
  useEffect(() => {
    const fetchDevices = async () => {
      try {
        const querySnapshot = await getDocs(collection(firestore, "products"));
        const targetDevices = [
           "SPECT SCANNER",
          "EEG (Electroencephalogram) Machine",
          "POSITRON EMISSION MAMMOGRAPHY (PEM) SCANNER",
          "INTRA AORTIC BALLOON PUMP (IABP)",
          "Transcutaneous Electrical Nerve Stimulator (TENS)",
        ];

        const devicesData = querySnapshot.docs
          .map((doc) => ({
            id: doc.id,
            productName: doc.data().productName || "Unknown",
            description: doc.data().description || "",
            thumbnail: doc.data().thumbnail || "default-thumbnail-url",
            isDeleted: doc.data().isDeleted || false,
          }))
          .filter((product) => !product.isDeleted)
          .filter((product) => {
            const mappedName =
              deviceNameMapping[product.productName.toLowerCase().trim()] ||
              product.productName.toUpperCase().trim();
            return targetDevices.includes(mappedName);
          })
          .sort((a, b) => {
            const mappedAName =
              deviceNameMapping[a.productName.toLowerCase().trim()] ||
              a.productName.toUpperCase().trim();
            const mappedBName =
              deviceNameMapping[b.productName.toLowerCase().trim()] ||
              b.productName.toUpperCase().trim();
            return (
              targetDevices.indexOf(mappedAName) -
              targetDevices.indexOf(mappedBName)
            );
          });

        setDevices(devicesData);
      } catch (error) {
        console.error("Error fetching devices:", error);
        setDevices([]);
      }
    };

    fetchDevices();
  }, []);

  // GSAP Animation on Component Mount
  useEffect(() => {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

    // Animate main heading
    tl.fromTo(
      ".firstSlideCardsMainText p",
      { opacity: 0, scale: 0.8 },
      { opacity: 1, scale: 1, duration: 0.5 },
      "-=0.3"
    );

    // Animate cards with stagger
    const validCards = cardRefs.current.filter((card) => card !== null && card !== undefined);
    tl.fromTo(
      validCards,
      { opacity: 0, x: -30 },
      { opacity: 1, x: 0, duration: 0.5, stagger: 0.15 },
      "-=0.3"
    );

    // Cleanup to prevent memory leaks
    return () => {
      tl.kill();
    };
  }, [devices]);

  const handleMouseEnter = (index) => {
    gsap.to(cardRefs.current[index], {
      scale: 1.1,
      rotate: 0,
      duration: 0.5,
      ease: "power3.out",
    });
  };

  const handleMouseLeave = (index) => {
    gsap.to(cardRefs.current[index], {
      scale: 1,
      rotate: 0,
      duration: 0.5,
      ease: "power3.inOut",
    });
  };

  const chunkCards = (array, size) => {
    return Array.from({ length: Math.ceil(array.length / size) }, (_, i) =>
      array.slice(i * size, i * size + size)
    );
  };

  const cardChunks = chunkCards(devices, 5);

  const handleIntroNavigate = (deviceId) => {
    // navigate(`/device-introduction/${deviceId}`);
  };

  const truncateDescription = (text) => {
    if (text && text.length > 47) {
      return text.slice(0, 48) + "...";
    }
    return text || "";
  };

  let globalIndex = 0;

  return (
    <div className="firstSlideMain">
      <div className="firstSlideCardsMainText">
        <p>
          Medical Devices you don't want to miss<span>!</span>
        </p>
      </div>
      <div className="firstSlideCardsMain">
        <div className="firstSlideCard">
          {cardChunks.map((chunk, rowIndex) => (
            <div
              key={rowIndex}
              className="evendeviceSectionCards"
            >
              {chunk.map((device, i) => {
                const currentIndex = globalIndex++;
                return (
                  <div
                    onClick={() => handleIntroNavigate(device.id)}
                    key={device.id}
                    className="deviceSecCardMain deviceSectionAuthcards"
                    ref={(el) => (cardRefs.current[currentIndex] = el)}
                    onMouseEnter={() => handleMouseEnter(currentIndex)}
                    onMouseLeave={() => handleMouseLeave(currentIndex)}
                  >
                    <div className="deviceSectionCard">
                      <div className="deviceSectionCardImg">
                        <img src={device.thumbnail} alt={device.productName} />
                      </div>
                      <div className="deviceSectionCardHeading device_name_height_set">
                        <p>{device.productName}</p>
                      </div>
                      {/* <div className="deviceSectionCardCont">
                        <p>{truncateDescription(device.description)}</p>
                      </div> */}
                      <div className="deviceSectionCardbutton">
                        <button>Explore Device</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}