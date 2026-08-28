import React from "react";
import "./newAISection.css";
import aiAssistantPreview from "../assets/homeHD/AISection.png";

const NewAISection = () => {
  return (
    <section className="new-ai-section">
      <div className="new-ai-section__inner">
        <h2 className="new-ai-section__title">
          The World&apos;s First <span>BME-Only AI Assistant.</span>
        </h2>

        <p className="new-ai-section__subtitle">
          Every question you&apos;ve ever had about biomedical engineering
          <span className="new-ai-section__desktop-break"> - answered.</span>
          Instantly. In context.
        </p>

        <p className="new-ai-section__intro">
          Not ChatGPT. Not a general model with a BME logo on it. The Essentia
          Assistant is the world&apos;s first AI built exclusively for
          biomedical engineering - trained on BMEssentia content, aware of the
          exact module you&apos;re studying, and answering in the language of
          the field you&apos;re actually in.
        </p>

        <div className="new-ai-section__main">
          <div className="new-ai-section__image-column">
            <div className="new-ai-section__image-frame">
              <img
                src={aiAssistantPreview}
                alt="BMEssentia AI Assistant interface"
              />
            </div>
          </div>

          <div className="new-ai-section__right-column">
            <p className="new-ai-section__script new-ai-section__script--top">
              You do not search Google. You do not watch a random YouTube
              video. You ask your AI mentor who has studied the entire module,
              knows the diagram you are looking at, and explains it in the
              language you actually need.
            </p>

            <p className="new-ai-section__script new-ai-section__script--bottom">
              Not a generic AI. Not ChatGPT with a BMEssentia logo. An
              assistant trained on BMEssentia content, aware of the specific
              image and module you are inside, answering in the exact context of
              where you are inside the platform.
            </p>
          </div>
        </div>

        <div className="new-ai-section__footer-row">
          <p className="new-ai-section__script new-ai-section__script--left">
            And if your confusion is about something from inside or outside the
            platform, one of our illustrations, explanations, an image from
            your notes, your textbook, your exam paper: just upload it and the
            assistant handles that too.
          </p>

          <div className="new-ai-section__closing">
            <p className="new-ai-section__closing-main">
              Every question answered. Every concept clarified. At any hour.
            </p>
            <p className="new-ai-section__closing-sub">
              Inside the module where the confusion started.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default NewAISection;
