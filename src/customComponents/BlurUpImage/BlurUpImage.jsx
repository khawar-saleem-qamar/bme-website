import { useEffect, useRef, useState } from "react";
import "./BlurUpImage.css";

/**
 * Soft blurry-screen placeholder while an image decodes, then a smooth unblur fade-in.
 * Avoids the choppy pop-in of raw <img> loads on BMEssentials / BMEssence cards
 * and course/device image dialogs.
 */
export default function BlurUpImage({
  src,
  alt = "",
  className = "",
  objectFit = "cover",
  /** When true, image defines height (e.g. BMEssence troubleshooting native thumbs). */
  intrinsic = false,
  loading = "lazy",
  fetchPriority,
  onClick,
  onLoad,
  onError,
}) {
  const imgRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  useEffect(() => {
    const img = imgRef.current;
    if (!img || !src) return;
    if (img.complete && img.naturalWidth > 0) {
      setLoaded(true);
      if (typeof onLoad === "function") {
        onLoad({
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        });
      }
    }
  }, [src, onLoad]);

  if (failed) return null;

  return (
    <div
      className={[
        "blur-up-image",
        loaded && src ? "is-loaded" : "is-loading",
        intrinsic ? "blur-up-image--intrinsic" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-object-fit={objectFit}
      onClick={onClick}
    >
      <span className="blur-up-image__screen" aria-hidden="true" />
      {src ? (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          className={`blur-up-image__img ${loaded ? "is-loaded" : ""}`}
          loading={loading}
          decoding="async"
          {...(fetchPriority ? { fetchPriority } : {})}
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            setLoaded(true);
            if (typeof onLoad === "function") {
              onLoad({
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
              });
            }
          }}
          onError={(e) => {
            setFailed(true);
            if (typeof onError === "function") onError(e);
          }}
        />
      ) : null}
    </div>
  );
}
