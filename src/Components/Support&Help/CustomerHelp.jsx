import "./CustomerHelp.css";
import logo from "../../assets/MainLogo.png";
import {useState, useRef} from "react";
import send_icon from '../../assets/send.svg'
import verticaldots from '../../assets/dots_vertical.svg'
import circles from '../../assets/circles.svg'
import icon from '../../assets/biomedica_icon.svg'
const CustomerHelp = () => {
    const [messages, setMessages] = useState([
        { text: "You are very welcome. If you have any more questions in the future or need assistance with anything else, feel free to reach out.", type: "reply" },
    { text: "Happy Studying!", type: "reply" }
    ])
    const [inputText, setInputText] = useState("");
    const chatEndRef = useRef(null);

    // useEffect(() => {
    //     chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    //   }, [messages]);

      const handleSendMessage = () => {
        if (inputText.trim() === "") return;
    
        // Add user message
        setMessages((prevMessages) => [...prevMessages, { text: inputText, type: "user" }]);
        setInputText("");
      };
    
      const handleKeyDown = (event) => {
        if (event.key === "Enter") {
          handleSendMessage();
        }
      };
  return (
    <div className="customer-help-container">
        <div className="customer-help-container-nav">
            <div className="circles">
                <img className="skipopen" src={circles} alt="circles" height={212} width={204}   />
            </div>
            <div className="right-side">
                <img src={logo} alt="logo" height={79} width={69} className="rightSideImgfaq" />
                <h3><span>BME</span>ssentia
                <span>.</span></h3>
                <div className="dots">
                    <img className="skipopen dotsIcon" src={verticaldots} alt="dots" height={40} width={40} />
                </div>
            </div>
        </div>
        <div className="customer-help-container-chat">

<div className="chat-messages">
          {messages.map((msg, index) => (
            <div key={index} className={msg.type === "user" ? "chat-message-container-community-help" : "reply_message"}>
              {msg.type === "reply" && (
                <div className="chat-reply-image-faq">
                  <img src={icon} alt="bot-icon" height={30} width={26} />
                </div>
              )}
              <div className={msg.type === "user" ? "user_messages" : "chat-reply-container-community-help"}>
                <p>{msg.text}</p>
              </div>
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>
          
        <div className="customer-help-container-message">
            <div className="message-box">
                <input type="text" placeholder="Type your message here" 
                 value={inputText}
                 onChange={(e) => setInputText(e.target.value)}
                 onKeyDown={handleKeyDown}
                />
            </div>
            <div className="send-message-customer-help" onClick={handleSendMessage}>
                <img className="skipopen" src={send_icon} alt="send" />
            </div>
        </div>
        </div>
    </div>
  )
}

export default CustomerHelp
