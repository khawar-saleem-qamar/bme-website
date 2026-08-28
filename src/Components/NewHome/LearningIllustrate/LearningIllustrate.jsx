import React, { useEffect, useMemo, useState } from "react";
import "./learn.css";

const illustrationModules = import.meta.glob(
  "../../../assets/60 landing page images-20251023T110045Z-1-001/**/img*.png",
  { eager: false }
);

const tileOrder = ["lt", "lb", "mt", "mb", "rt", "rb"];

const buildSlides = (items, perSlide) => {
  if (!items.length) return [];
  const slides = [];
  for (let i = 0; i < items.length; i += perSlide) {
    const chunk = items.slice(i, i + perSlide);
    while (chunk.length < perSlide) {
      chunk.push(items[chunk.length % items.length]);
    }
    slides.push(chunk);
  }
  return slides;
};

const LearningIllustrate = () => {
  const [illustrationImages, setIllustrationImages] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadImages = async () => {
      const entries = Object.entries(illustrationModules)
        .map(([path, loader]) => {
          const match = path.match(/img(\d+)\.png$/);
          return {
            index: match ? Number(match[1]) : Number.MAX_SAFE_INTEGER,
            loader,
          };
        })
        .sort((a, b) => a.index - b.index);

      const loaded = await Promise.all(
        entries.map(async ({ loader }) => {
          const mod = await loader();
          return mod.default;
        })
      );

      if (!cancelled) {
        setIllustrationImages(loaded.filter(Boolean));
      }
    };

    loadImages().catch(() => {
      if (!cancelled) setIllustrationImages([]);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const slides = useMemo(
    () => buildSlides(illustrationImages, 6),
    [illustrationImages]
  );
  const totalSlides = slides.length;

  const goToSlide = (index) => {
    if (!totalSlides) return;
    const nextIndex = (index + totalSlides) % totalSlides;
    setCurrentIndex(nextIndex);
  };

  const handlePrev = () => goToSlide(currentIndex - 1);
  const handleNext = () => goToSlide(currentIndex + 1);

  return (
    <section className="learning-illustrate">
      <div className="learning-illustrate__inner">
        <h2 className="learning-illustrate__title">
          Learning with <span className="accent">3,500+ Proprietary</span>{" "}
          Illustrations.
        </h2>
        <p className="learning-illustrate__subtitle">
          BMEssentia is built on 3,500+ proprietary biomedical illustrations
          designed from scratch to make complex engineering visible.
        </p>

        <div className="learning-illustrate__grid">
          <div className="learning-illustrate__card">
            <div className="learning-illustrate__num">1</div>
            <div className="learning-illustrate__card-title">
              See how devices actually work
            </div>
            <div className="learning-illustrate__card-text">
              Visual systems showing what happens when variables change, what
              breaks first, and why it matters clinically, not just labelled
              diagrams.
            </div>
          </div>

          <div className="learning-illustrate__card">
            <div className="learning-illustrate__num">2</div>
            <div className="learning-illustrate__card-title">
              Stop rereading the same material 5 times
            </div>
            <div className="learning-illustrate__card-text">
              Visual systems encode faster than text, so prediction becomes
              instant and recall becomes permanent.
            </div>
          </div>

          <div className="learning-illustrate__card">
            <div className="learning-illustrate__num">3</div>
            <div className="learning-illustrate__card-title">
              Reduce cognitive load by 60%
            </div>
            <div className="learning-illustrate__card-text">
              One image replaces 10 pages of text, you can recall under
              pressure, manipulate when variables change, and apply without
              rereading.
            </div>
          </div>

          <div className="learning-illustrate__card">
            <div className="learning-illustrate__num">4</div>
            <div className="learning-illustrate__card-title">
              Tap any illustration to expand
            </div>
            <div className="learning-illustrate__card-text">
              One click takes you from visual intuition to full technical
              descriptive deep dives, labelled components and clinical context,
              without breaking your flow.
            </div>
          </div>
        </div>

        <p className="learning-illustrate__note">
          Not stock images pulled from textbooks, but engineered visuals.
        </p>

        <div className="learning-illustrate__media">
          <div
            className="learning-illustrate__slider"
            role="region"
            aria-label="Proprietary biomedical illustration gallery"
          >
            <div
              className="learning-illustrate__track"
              style={{ transform: `translateX(-${currentIndex * 100}%)` }}
            >
              {slides.map((slide, slideIndex) => (
                <div
                  className="learning-illustrate__slide"
                  key={`slide-${slideIndex}`}
                  aria-hidden={slideIndex !== currentIndex}
                >
                  <div className="learning-illustrate__collage">
                    {tileOrder.map((position, tileIndex) => (
                      <div
                        className={`learning-illustrate__tile learning-illustrate__tile--${position}`}
                        key={`${slideIndex}-${position}`}
                      >
                        <img
                          src={slide[tileIndex]}
                          alt={`Proprietary biomedical illustration ${
                            slideIndex * 6 + tileIndex + 1
                          }`}
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="learning-illustrate__pagination">
          <button
            className="learning-illustrate__arrow"
            type="button"
            aria-label="Previous illustration"
            onClick={handlePrev}
          >
            ‹
          </button>
          <div className="learning-illustrate__dots">
            {slides.map((_, index) => (
              <button
                key={`dot-${index}`}
                type="button"
                aria-label={`Go to illustration set ${index + 1}`}
                className={`learning-illustrate__dot${
                  index === currentIndex
                    ? " learning-illustrate__dot--active"
                    : ""
                }`}
                onClick={() => goToSlide(index)}
              />
            ))}
          </div>
          <button
            className="learning-illustrate__arrow"
            type="button"
            aria-label="Next illustration"
            onClick={handleNext}
          >
            ›
          </button>
        </div>
      </div>
    </section>
  );
};

export default LearningIllustrate;
