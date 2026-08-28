import "./contactUs.css";
import logo from "../../assets/MainLogo.png";

export default function ContactUsDashbord() {
    const contactText = [
        "We’d love to hear from you! Whether you have questions about our courses, need support with the app or platform, or want to share feedback—our team at BMEssentia L.L.C. is here to help.",
        "General Inquiries & Support\nIf you need assistance with using the BMEssentia platform or app, have a technical issue, or just want to say hello, reach out to us via email and we’ll get back to you within 24–48 hours.\n",
        "Email: <span class='contact-link'>bmessentia.sup@gmail.com</span>",
        "Registered Business Address:\nBMEssentia L.L.C.\nMeydan Free Zone\nDubai, United Arab Emirates",
        "Business Hours:\nSunday to Thursday — 9:00 AM to 6:00 PM (Gulf Standard Time)\nClosed on Fridays and Saturdays",
        "Stay Connected\nFollow us on our social channels and stay updated with new courses, expert content, and community news\n",
        "Instagram: <span class='contact-link'>@bmessentia</span>"
    ];

    return (
        <>
            <div className="privacyPolicyMain">
                <div className="privacyPolicyLogo">
                    <img src={logo} alt="" />
                </div>
                <div className="privacyPolicyHeading" style={{ marginTop: "26px" }}>
                    Contact Us
                </div>
                <div className="aboutUsDashboardTexts">
                    {contactText.map((text, index) => (
                        <p key={index} dangerouslySetInnerHTML={{ __html: text }} />
                    ))}
                </div>
            </div>
        </>
    );
}