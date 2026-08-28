import { useEffect, useState, useRef, useCallback } from "react";
import { useParams } from "react-router-dom";
import { doc, setDoc, updateDoc, getDoc, arrayUnion, serverTimestamp } from "firebase/firestore";
import { firestore } from "../../firebase";
import CustomScrollArea from "../../B2B/CustomScrollArea/CustomScrollArea";
import {
  getGoogleUkUsVoices,
  speakWithGoogleVoice,
  stopGoogleSpeech,
} from "../../utils/googleSpeechTTS";
import {
  isInTasteMode,
  recordTasteCourseImageDialogScroll,
  recordTasteDeviceImageDialogScroll,
} from "../../utils/tasteSystem";
import BlurUpImage from "../BlurUpImage/BlurUpImage";
import "./imageDialog.css";

const getImageFilename = (url) => {
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname;
    const segments = pathname.split("/");
    return segments[segments.length - 1];
  } catch (error) {
    console.error("Error parsing URL:", error);
    return null;
  }
};

const ImageDialog = ({
  open,
  imageSrc,
  description,
  onClose,
  /** 0-based gallery index while in taste — used for Soft on description scroll */
  tasteImageIndex = null,
  /** "device" | "course" | null */
  tasteKind = null,
}) => {
  const [resourceState, setResourceState] = useState(new Map());
  const [internalDescription, setInternalDescription] = useState("");
  const { courseId, chapterId, lessonId, device, deviceId } = useParams();
  const userId = localStorage.getItem("uid");
  const [selectedText, setSelectedText] = useState("");
  const [showSpeakButton, setShowSpeakButton] = useState(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  const [showVoiceList, setShowVoiceList] = useState(false);
  const [buttonPosition, setButtonPosition] = useState({ x: 0, y: 0 });
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pitch, setPitch] = useState(1);
  const [rate, setRate] = useState(1);
  const contentRef = useRef(null);
  const utteranceRef = useRef(null);
  const tasteDialogScrollFiredRef = useRef(false);
  const BUTTON_SIZE = 35;
  const BUTTON_GAP = 6;
  const [mobileDialogLayout, setMobileDialogLayout] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 900px)").matches
      : false,
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 900px)");
    const onChange = () => setMobileDialogLayout(mq.matches);
    onChange();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  const getVoiceDisplayLabel = (voice) => {
    if (!voice) return "";
    return voice.displayLabel || voice.name || "";
  };

  // Load Google free UK/US synthesis voices (max 7).
  useEffect(() => {
    const loadVoices = () => {
      const finalVoices = getGoogleUkUsVoices();
      setVoices(finalVoices);
      setSelectedVoice((prev) => {
        if (
          prev &&
          finalVoices.some((voice) => voice.optionId === prev.optionId)
        ) {
          return prev;
        }
        return finalVoices[0] || null;
      });
    };

    loadVoices();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    }
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      }
      stopGoogleSpeech();
      utteranceRef.current = null;
    };
  }, []);

  const getSelectionDetails = useCallback(() => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;

    const selectedTextString = selection.toString().trim();
    if (!selectedTextString) return null;

    const scrollContainer = contentRef.current;
    if (!scrollContainer) return null;

    const isInside =
      scrollContainer.contains(selection.anchorNode) ||
      scrollContainer.contains(selection.focusNode);
    if (!isInside) return null;

    const range = selection.getRangeAt(0);
    const rects = range.getClientRects();
    if (!rects.length) return null;

    const lastRect = rects[rects.length - 1];
    const containerRect = scrollContainer.getBoundingClientRect();

    const isVisible =
      lastRect.bottom >= containerRect.top &&
      lastRect.top <= containerRect.bottom;
    if (!isVisible) return null;

    let x = lastRect.right - containerRect.left + BUTTON_GAP;
    let y = lastRect.bottom - containerRect.top - BUTTON_SIZE;

    const maxX = Math.max(0, containerRect.width - BUTTON_SIZE);
    const maxY = Math.max(0, containerRect.height - BUTTON_SIZE);

    x = Math.min(Math.max(x, 0), maxX);
    y = Math.min(Math.max(y, 0), maxY);

    return {
      text: selectedTextString,
      position: { x, y },
    };
  }, [BUTTON_GAP, BUTTON_SIZE]);

  const handleTextSelection = () => {
    const details = getSelectionDetails();
    if (details) {
      setSelectedText(details.text);
      setShowSpeakButton(true);
      setButtonPosition(details.position);
      return;
    }

    setShowSpeakButton(false);
    setShowVoiceMenu(false);
    setShowVoiceList(false);
    setSelectedText("");
    setButtonPosition({ x: 0, y: 0 });
  };

  // Add scroll event listener to update button position
  useEffect(() => {
    const handleScroll = () => {
      if (!showSpeakButton) return;
      const details = getSelectionDetails();
      if (details) {
        setButtonPosition(details.position);
        return;
      }

      setShowSpeakButton(false);
      setShowVoiceMenu(false);
      setSelectedText("");
    };

    const container = contentRef.current;
    const handleResize = () => {
      if (!showSpeakButton) return;
      const details = getSelectionDetails();
      if (details) {
        setButtonPosition(details.position);
      }
    };
    if (container) {
      container.addEventListener("scroll", handleScroll);
    }
    window.addEventListener("resize", handleResize);

    return () => {
      if (container) {
        container.removeEventListener("scroll", handleScroll);
      }
      window.removeEventListener("resize", handleResize);
    };
  }, [showSpeakButton, getSelectionDetails]);

  // Taste Soft: count scroll of the image dialog's right-side description
  useEffect(() => {
    if (!open) {
      tasteDialogScrollFiredRef.current = false;
      return undefined;
    }
    tasteDialogScrollFiredRef.current = false;

    const kind =
      tasteKind ||
      (device || isInTasteMode("device")
        ? "device"
        : isInTasteMode("course")
          ? "course"
          : null);
    if (tasteImageIndex == null || !kind) return undefined;
    if (kind === "device" && !isInTasteMode("device") && !device) return undefined;
    if (kind === "course" && !isInTasteMode("course")) return undefined;

    const onDescScroll = () => {
      const el = contentRef.current;
      if (!el || tasteDialogScrollFiredRef.current) return;
      // Any real scroll of the description counts this image
      if (el.scrollTop < 4) return;
      tasteDialogScrollFiredRef.current = true;
      if (kind === "device") {
        recordTasteDeviceImageDialogScroll(Number(tasteImageIndex));
      } else if (kind === "course") {
        recordTasteCourseImageDialogScroll(Number(tasteImageIndex));
      }
    };

    // Attach after layout so CustomScrollArea has set the ref
    let attached = null;
    const tryAttach = () => {
      const container = contentRef.current;
      if (!container || attached === container) return;
      if (attached) attached.removeEventListener("scroll", onDescScroll);
      attached = container;
      container.addEventListener("scroll", onDescScroll, { passive: true });
    };
    tryAttach();
    const t1 = window.setTimeout(tryAttach, 50);
    const t2 = window.setTimeout(tryAttach, 200);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (attached) attached.removeEventListener("scroll", onDescScroll);
    };
  }, [open, imageSrc, tasteImageIndex, tasteKind, device]);

  // Handle speech synthesis via Google free voices
  const handleSpeak = (voice = selectedVoice) => {
    if (!selectedText || !voice) return;
    utteranceRef.current = speakWithGoogleVoice({
      text: selectedText,
      voice,
      pitch,
      rate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => {
        setIsSpeaking(false);
        setShowSpeakButton(false);
        window.getSelection().removeAllRanges();
      },
      onError: () => setIsSpeaking(false),
    });
    setShowVoiceMenu(false);
    setShowVoiceList(false);
  };

  // Handle voice selection
  const handleVoiceChange = (optionId) => {
    const selected = voices.find((voice) => voice.optionId === optionId);
    setSelectedVoice(selected || null);
    if (isSpeaking) {
      handleSpeak(selected);
    }
  };

  // Stop speech
  const handleStopSpeech = () => {
    stopGoogleSpeech();
    utteranceRef.current = null;
    setIsSpeaking(false);
    setShowSpeakButton(false);
    window.getSelection().removeAllRanges();
  };

  // Toggle voice menu
  const toggleVoiceMenu = () => {
    setShowVoiceMenu(!showVoiceMenu);
    if (showVoiceMenu) {
      setShowVoiceList(false);
    }
  };

  const handleAskAssistant = () => {
    if (!selectedText) return;
    window.dispatchEvent(
      new CustomEvent("bmessentia:ask", { detail: selectedText })
    );
    setShowVoiceMenu(false);
    setShowVoiceList(false);
    setShowSpeakButton(false);
    window.getSelection().removeAllRanges();
  };

  const handlePlaySelectedText = () => {
    if (!selectedText) return;
    setShowVoiceList(true);
  };

  // Handle pitch and rate changes
  const handlePitchChange = (e) => {
    const newPitch = parseFloat(e.target.value);
    setPitch(newPitch);
    if (isSpeaking) {
      handleSpeak();
    }
  };

  const handleRateChange = (e) => {
    const newRate = parseFloat(e.target.value);
    setRate(newRate);
    if (isSpeaking) {
      handleSpeak();
    }
  };

  useEffect(() => {
    if (open) return;
    stopGoogleSpeech();
    utteranceRef.current = null;
    setIsSpeaking(false);
  }, [open]);

  // Add selectionchange event listener
  useEffect(() => {
    document.addEventListener("selectionchange", handleTextSelection);
    return () => {
      document.removeEventListener("selectionchange", handleTextSelection);
    };
  }, []);

  useEffect(() => {
    if (!open || !imageSrc) return;

    // Use the passed description if provided and non-empty; otherwise, fetch from Firestore
    if (description && description.trim() !== "") {
      setInternalDescription(description);
      return;
    }

    // Fetch description from Firestore as a fallback
    const fetchDescription = async () => {
      try {
        if (device && deviceId) {
          // Fetch from products collection for devices
          const productRef = doc(firestore, "products", deviceId);
          const productSnap = await getDoc(productRef);
          if (productSnap.exists()) {
            const productImages = productSnap.data().productImageUrls || [];
            const imageData = productImages.find(
              (item) => item.url === imageSrc && item.description
            );
            setInternalDescription(imageData?.description || "");
          } else {
            console.error("No such product document!");
            setInternalDescription("");
          }
        } else if (courseId && chapterId) {
          // Fetch from courses collection for chapters
          const chapterRef = doc(
            firestore,
            "courses",
            courseId,
            "chapters",
            chapterId
          );
          const chapterSnap = await getDoc(chapterRef);
          if (chapterSnap.exists()) {
            const topicImages = chapterSnap.data().topicImages || [];
            const imageData = topicImages.find(
              (item) => item.image === imageSrc && item.description
            );
            setInternalDescription(imageData?.description || "");
          } else {
            console.error("No such chapter document!");
            setInternalDescription("");
          }
        } else {
          console.error("Missing parameters for fetching description");
          setInternalDescription("");
        }
      } catch (error) {
        console.error("Error fetching description:", error);
        setInternalDescription("");
      }
    };

    fetchDescription();
  }, [open, imageSrc, description, courseId, chapterId, device, deviceId]);

  useEffect(() => {
    if (!open || !imageSrc || !userId) return;

    // Check resource state for the image
    const imageId = getImageFilename(imageSrc);
    if (!imageId) {
      console.error("Invalid imageSrc, cannot extract filename");
      return;
    }

    const checkResourceState = async () => {
      const resourceDocRef = doc(
        firestore,
        "userResources",
        `${userId}_${imageId}`
      );
      const resourceDoc = await getDoc(resourceDocRef);
      setResourceState(
        new Map().set(
          imageSrc,
          resourceDoc.exists() ? resourceDoc.data().imageShow : false
        )
      );
    };

    checkResourceState();
  }, [open, imageSrc, userId]);

  const handleAddToResources = async () => {
    const imageId = getImageFilename(imageSrc);
    if (!imageId) return;

    const resourceDocRef = doc(
      firestore,
      "userResources",
      `${userId}_${imageId}`
    );
    const isAdded = resourceState.get(imageSrc);
    const textContent = internalDescription || "No description available";

    try {
      if (!isAdded) {
        await setDoc(resourceDocRef, {
          courseId: courseId || "",
          chapterId: chapterId || "",
          lessonId: lessonId || "",
          deviceId: deviceId || "",
          image: imageSrc,
          imageShow: true,
          textContent,
          userId,
          createdAt: new Date().toISOString(),
        });

        // Track device image save for EP points (only for devices)
        if (device && deviceId && userId) {
          try {
            const pointsRef = doc(firestore, "EssentiaPoints", userId);
            const pointsSnap = await getDoc(pointsRef);

            if (pointsSnap.exists()) {
              const pointsData = pointsSnap.data();
              const dailyActions = pointsData?.dailyActions || {};
              const saveDeviceImagesCount = dailyActions.saveDeviceImagesCount || 0;
              const saveDeviceImages = dailyActions.saveDeviceImages || false;

              // Only give points if saveDeviceImages is not true
              if (!saveDeviceImages) {
                const dailyEP = Number(pointsData?.dailyEP) || 0;
                const totalEP = Number(pointsData?.totalEP) || 0;
                const hiddenPoints = Number(pointsData?.hiddenPoints) || 0;
                const tier = pointsData?.tier || "bronze";

                // Get base points from EPPoints collection
                const basePointsRef = doc(firestore, "EPPoints", userId);
                const basePointsSnap = await getDoc(basePointsRef);
                const basePointsData = basePointsSnap.data();
                const basePoints = Number(basePointsData?.saveDeviceImages) || 3;

                const capReached = dailyEP >= 200;

                let pointsToVisible = 0;
                if (!capReached) {
                  pointsToVisible = Math.min(basePoints, 200 - dailyEP);
                }

                const newDailyEP = dailyEP + pointsToVisible;
                const newTotalEP = totalEP + pointsToVisible;
                const newHiddenPoints = hiddenPoints + basePoints;

                // Update tier
                let newTier = tier;
                if (newTotalEP >= 10000) newTier = "platinum";
                else if (newTotalEP >= 4000) newTier = "gold";
                else if (newTotalEP >= 1500) newTier = "silver";

                // Increment saveDeviceImagesCount
                const newSaveDeviceImagesCount = saveDeviceImagesCount + 1;
                const shouldSetSaveDeviceImages = newSaveDeviceImagesCount >= 2;

                const updateData = {
                  dailyEP: newDailyEP,
                  totalEP: newTotalEP,
                  hiddenPoints: newHiddenPoints,
                  tier: newTier,
                  "dailyActions.saveDeviceImagesCount": newSaveDeviceImagesCount,
                  lastUpdated: serverTimestamp(),
                  streakHistory: arrayUnion({
                    ep: basePoints,
                    subtitle: "You saved a device image",
                    timestamp: new Date(),
                    title: "Saved Device Image",
                    type: "ep_earned"
                  })
                };

                // If count reaches 2, set saveDeviceImages: true
                if (shouldSetSaveDeviceImages) {
                  updateData["dailyActions.saveDeviceImages"] = true;
                  console.log(`Device images save limit reached! Completed ${newSaveDeviceImagesCount} image saves`);
                }

                await updateDoc(pointsRef, updateData);

                if (capReached) {
                  console.log(`+${basePoints} EP earned (hidden only - cap reached) for saving device image`);
                } else {
                  console.log(`+${pointsToVisible} EP awarded for saving device image (${newSaveDeviceImagesCount}/2)`);
                }
              } else {
                console.log("Device images save reward skipped: daily limit reached (saveDeviceImages: true)");
              }
            }
          } catch (error) {
            console.error("Error tracking device image save for EP points:", error);
            // Don't block the main flow if this fails
          }
        }
      } else {
        await updateDoc(resourceDocRef, { imageShow: false });
      }
      setResourceState(new Map().set(imageSrc, !isAdded));
    } catch (error) {
      console.error("Error updating resource:", error);
    }
  };

  if (!open || !imageSrc) return null;

  return (
    <div className="dialog-outer" onClick={onClose}>
      <div
        className={`dialog-container ${
          !internalDescription ? "dialog-container-centered" : ""
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`image-container ${
            !internalDescription ? "image-container-full" : ""
          }`}
        >
          <BlurUpImage
            key={imageSrc}
            src={imageSrc}
            alt="Selected slide"
            className="dialog-image blur-up-image--dialog"
            objectFit={mobileDialogLayout ? "contain" : "fill"}
            intrinsic={mobileDialogLayout}
            loading="eager"
          />
        </div>
        {internalDescription && (
          <div className="text-container">
            <CustomScrollArea
              scrollClassName="imageDialogTextScroll"
              outerClassName="imageDialogTextScroll-outer"
              scrollContainerRef={contentRef}
            >
              <div
                className="text-selection-wrapper"
                dangerouslySetInnerHTML={{ __html: internalDescription }}
              />
            </CustomScrollArea>
            {showSpeakButton && (
              <div
                className="text-selection-button"
                style={{
                  position: "absolute",
                  left: `${buttonPosition.x}px`,
                  top: `${buttonPosition.y}px`,
                }}
              >
                <button
                  onClick={toggleVoiceMenu}
                  title="Text options"
                  className="tts-options-toggle"
                >
                  ...
                </button>
                {showVoiceMenu && (
                  <div className="tts-voice-selector">
                    {!showVoiceList ? (
                      <>
                        <h4 className="tts-selector-title">Choose Action</h4>
                        <button
                          className="tts-voice-item"
                          onClick={handleAskAssistant}
                        >
                          Ask BMEssentia Assistant
                        </button>
                        <button
                          className="tts-voice-item"
                          onClick={handlePlaySelectedText}
                        >
                          Play Selected Text
                        </button>
                      </>
                    ) : (
                      <>
                        <h4 className="tts-selector-title">Select Voice</h4>
                        {voices.length > 0 ? (
                          voices.map((voice) => (
                            <button
                              key={voice.optionId}
                              onClick={() => {
                                handleVoiceChange(voice.optionId);
                                handleSpeak(voice);
                                setShowVoiceMenu(false);
                                setShowVoiceList(false);
                              }}
                              className={`tts-voice-item ${
                                selectedVoice?.optionId === voice.optionId
                                  ? "tts-voice-item-selected"
                                  : ""
                              }`}
                            >
                              {getVoiceDisplayLabel(voice)} ({voice.lang})
                            </button>
                          ))
                        ) : (
                          <p className="tts-no-voices">No voices available</p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        <span className="close-button" onClick={onClose}>
          ×
        </span>
        <button
          className={`add-resources-button ${
            resourceState.get(imageSrc) ? "added" : ""
          }`}
          onClick={handleAddToResources}
        >
          {resourceState.get(imageSrc)
            ? "Added to Images ✅"
            : "Add to Images •"}
        </button>

        {isSpeaking && (
          <div
            className="tts-audio-player with_please"
            // style={{
            //   position: "absolute",
            //   bottom: "0px",
            //   left: "20%",
            //   width: "fit-content",
            //   zIndex: 3000,
            // }}
          >
            <div className="tts-current-voice">
              <p>
                Now Playing:{" "}
                {selectedVoice ? getVoiceDisplayLabel(selectedVoice) : "Default Voice"}
              </p>
            </div>
            <div className="tts-controls-panel">
              <button onClick={handleStopSpeech} className="tts-stop-playback">
                Stop
              </button>
              <select
                onChange={(e) => handleVoiceChange(e.target.value)}
                value={selectedVoice ? selectedVoice.optionId : ""}
                className="tts-voice-dropdown"
              >
                <option value="">Select Voice</option>
                {voices.map((voice) => (
                  <option key={voice.optionId} value={voice.optionId}>
                    {getVoiceDisplayLabel(voice)} ({voice.lang})
                  </option>
                ))}
              </select>
              <div className="tts-adjustment-sliders">
                <label className="tts-pitch-label">
                  Pitch: {pitch.toFixed(1)}
                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.1"
                    value={pitch}
                    onChange={handlePitchChange}
                    className="tts-pitch-slider"
                  />
                </label>
                <label className="tts-rate-label">
                  Speed: {rate.toFixed(1)}
                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.1"
                    value={rate}
                    onChange={handleRateChange}
                    className="tts-rate-slider"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageDialog;
