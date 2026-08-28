import React, { useState } from "react";
import "./faq.css";

const NewFaqs = () => {
  const faqs = [
    {
      question: "Who is BMEssentia for?",
      intro: "A: BMEssentia serves four groups:",
      bullets: [
        "Biomedical Engineering Students - Stop surviving your degree. Start mastering it. If you're passing exams but can't confidently predict what happens when variables change, you don't need more notes. You need structure.",
        "Biomedical Professionals - Upgrade how you think under load. If you work with devices, signals, or systems and know your understanding could be sharper, this is for you. Not more information. Better integration.",
        "Healthcare Professionals - Understand the devices you rely on—beyond the manual. If you use medical technology daily but were never taught how it truly works, see what the device controls, what the body demands, and what changes when parameters shift.",
        "Universities & Institutions - Install structured engineering thinking across your programs. Standardize biomedical education and clinical device training in one structured system that tracks outcomes, accelerates onboarding, and proves compliance.",
      ],
    },
    {
      question: "What's the difference between the pricing plans?",
      answer:
        "A: 7-Day Free Trial ($0): Guided intro content to explore the platform. Monthly ($24.99): One 30-day focused learning cycle. Quarterly ($19/mo, $57.99 total): Three independent cycles, save 22%. Yearly Architect ($249): Unlimited access to everything—all devices, courses, BMEssentials, no cycles, no limits. Start with the trial, most move to Monthly, then upgrade to Yearly.",
    },
    {
      question: "What happens after my 7-day free trial?",
      answer:
        "A: No. Your access ends after 7 days unless you choose a paid plan. You'll get an email on Day 5 with your options. No automatic charges. Your progress is saved for 30 days if you decide to return.",
    },
    {
      question: "Can I cancel anytime? What's your refund policy?",
      answer:
        "A: Yes. Cancel anytime, no penalties. Monthly/Quarterly: Access continues until your billing cycle ends. Yearly Architect: 30-day money-back guarantee—full refund if you're not satisfied within the first month. After 30 days, cancel to stop renewals but no refunds.",
    },
    {
      question: "Is this worth it if I'm on a tight budget?",
      answer:
        "A: BME textbooks cost $1,500-2,400 over your degree. BMEssentia Yearly is $249—less than 2 textbooks. Users report 25% higher pass rates and 32% better job placement. If it helps you pass one exam you'd otherwise fail ($1,000+ retake) or land one interview faster, it pays for itself immediately.",
    },
    {
      question: "Can I use this alongside my university courses?",
      answer:
        "A: No—it complements it. Universities teach devices, physiology, and physics in isolation. BMEssentia connects them. Students report lectures \"suddenly clicking\" after using our integrated breakdowns. Some professors recommend it as supplemental material. It's the structured system your university should provide but doesn't.",
    },
    {
      question: "How much time per week do I need to commit?",
      answer:
        "A: Flexible. Light: 30 min/day (3.5 hrs/week). Moderate: 1 hr/day (7 hrs/week). Intensive: 2+ hrs/day for exam prep. Visual learning is 60% faster than textbooks. Most students spend 10+ hours/week re-reading and forget everything. BMEssentia users spend 3-5 hours/week and retain it.",
    },
    {
      question:
        "How is BMEssentia different from YouTube, Coursera, or textbooks?",
      answer:
        "A: YouTube is scattered. Coursera offers isolated courses. Textbooks are static. BMEssentia is the only platform that unifies 70+ devices, 22+ courses, and 41 cognitive protocols into one structured system with 13-section breakdowns and 3,000+ proprietary illustrations. You're not just learning content—you're installing an operating system for biomedical engineering.",
    },
    {
      question: "Is there a mobile app?",
      answer:
        "A: Yes, we have a mobile app for iOS and Android. Access the full platform on-the-go—all devices, courses, BMEssentials, quizzes, everything. Study anywhere: between classes, on the bus, before bed. The mobile experience is designed differently from the web, which helps refresh your memory by learning from a different angle. Same content, different perspective—your brain retains it better.",
    },
    {
      question: "Do you offer institutional licensing?",
      answer:
        "A: Yes. Universities, hospitals, and MedTech companies can request custom licensing with implementation support, analytics dashboards, and bulk pricing. Whether you're supplementing curriculum, training clinical staff, or onboarding new engineers—BMEssentia scales to your organization's needs. Visit the Institutional section on our website to book a demo call, or email team@bmessentia.net to discuss your requirements.",
    },
  ];

  const [activeIndex, setActiveIndex] = useState(0);

  const toggleFaq = (index) => {
    setActiveIndex((prev) => (prev === index ? -1 : index));
  };

  return (
    <section className="new-faqs">
      <div className="new-faqs__inner">
        <div className="new-faqs__header">
          <h2 className="new-faqs__title">
            FAQ<span className="accent">s</span>
          </h2>
        </div>

        <div className="new-faqs__list">
          {faqs.map((faq, index) => {
            const isOpen = activeIndex === index;
            const answerId = `faq-answer-${index}`;
            return (
              <div
                key={faq.question}
                className={`new-faqs__item ${isOpen ? "is-open" : ""}`}
              >
                <button
                  className="new-faqs__question"
                  type="button"
                  onClick={() => toggleFaq(index)}
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                >
                  <span className="new-faqs__qtext">
                    Q{index + 1}: {faq.question}
                  </span>
                  <span className="new-faqs__chevron" aria-hidden="true" />
                </button>

                <div
                  id={answerId}
                  className="new-faqs__answer-wrap"
                  aria-hidden={!isOpen}
                >
                  <div className="new-faqs__answer">
                    {faq.intro && (
                      <p className="new-faqs__answer-line">{faq.intro}</p>
                    )}
                    {faq.bullets &&
                      faq.bullets.map((bullet, bulletIndex) => (
                        <p className="new-faqs__answer-line" key={bullet}>
                          <span className="new-faqs__num">
                            {bulletIndex + 1}.
                          </span>{" "}
                          {bullet}
                        </p>
                      ))}
                    {faq.answer && (
                      <p className="new-faqs__answer-line">{faq.answer}</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default NewFaqs;
