import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";
import FaqAccordian from "../../Components/Support&Help/FaqAccordian";
import "./FAQSection.css";
import HomeHead from "./HomeHead";
import Footer from "../../Components/footer/footer";
import faqchat2 from "../../assets/faqchat2.png";
import CustomerHelp from "../../Components/Support&Help/CustomerHelp";
import { useEffect, useState } from "react";
import NewHomeFooter from "../../Components/NewHome/NewHomeFooter/NewHomeFooter";

const AccordianData1 = [
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
];

const AccordianData2 = [
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
];

const AccordianData3 = [
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
  {
    title: "What is BMEssentia, and who is it for",
    content:
      "BMEssentia is a comprehensive platform and app designed specifically for biomedical engineers—students and professionals alike. It provides interactive courses, a unique medical device library, and real-time tools to help you excel in your field.",
  },
];

const FAQSection = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, []);
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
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
      <HomeHead />
      <div className="main">
        <div className="faqs">
          <div className="faq1">
            <div className="faq1heading">
              <h3>
                {" "}
                About BMEssentia<span className="faqdot">.</span>
              </h3>
            </div>

            <div className="faq1content">
              {AccordianData1.map((data, index) => (
                <FaqAccordian
                  key={index}
                  title={data.title}
                  content={data.content}
                />
              ))}
            </div>
          </div>

          <div className="faq2">
            <div className="faq2heading">
              <h3>
                {" "}
                Features and Benefits<span className="faqdot">.</span>
              </h3>
            </div>

            <div className="faq2content">
              {AccordianData2.map((data, index) => (
                <FaqAccordian
                  key={index}
                  title={data.title}
                  content={data.content}
                />
              ))}
            </div>
          </div>
          <div className="faq3">
            <div className="faq3heading">
              <h3>
                Getting Started and Support<span className="faqdot">.</span>
              </h3>
            </div>

            <div className="faq3content">
              {AccordianData3.map((data, index) => (
                <FaqAccordian
                  key={index}
                  title={data.title}
                  content={data.content}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="chat" style={{ overflow: "hidden" }}>
          <div className="chatcontent">
            {/* Customer help */}
            <div className="community-help">
              <div className="chatheading">
                Chat with the Support Team<span className="faqdot">!</span>
              </div>
              <CustomerHelp />
            </div>
            <div className="faqChat2ImgMain">
              <img src={faqchat2} alt="img" className="faqchat2Img" />
            </div>
          </div>
        </div>
      </div>
      <NewHomeFooter />
    </>
  );
};

export default FAQSection;
