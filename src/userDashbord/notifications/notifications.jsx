import { useRef, useEffect, useState } from "react";
import { FaArrowCircleLeft } from "react-icons/fa";

import "./notifications.css";
import search from "../../assets/dashboardSearch_white.svg";
import teamImg from "../../assets/BMEIcon.svg";
import person from "../../assets/person.png";

export default function NoficationsComp() {
  const sidebarRef = useRef(null);
  const mainChatRef = useRef(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [activeChat, setActiveChat] = useState(false); // Controls sidebar/chat visibility
  const [selectedConversationId, setSelectedConversationId] = useState(null); // Tracks selected conversation

  const notifications = [
    {
      image: teamImg,
      name: "BMEssentia",
      content:
        "Sed commodo aliquam dui ac porta. Fusce ipsum felis, imperdiet at posuere ac, viverra at mauris. Maecenas tincidunt ligula a sem vestibulum pharetra. Maecenas auctor tortor lacus, nec laoreet nisi porttitor vel. Etiam tincidunt metus vel dui interdum sollicitudin. Mauris sem ante, vestibulum nec orci vitae, aliquam mollis lacus. Sed et condimentum arcu, id molestie tellus. Nulla facilisi. Nam scelerisque vitae justo a convallis. Morbi urna ipsum, placerat quis commodo quis, egestas elementum leo. Donec convallis mollis enim. Aliquam id mi quam. Phasellus nec fringilla elit.         Nulla mauris tellus, feugiat quis pharetra sed, gravida ac dui. Sed iaculis, metus faucibus elementum tincidunt, turpis mi viverra velit, pellentesque tristique neque mi eget nulla. Proin luctus elementum neque et pharetra.                                           Nulla mauris tellus, feugiat quis pharetra sed, gravida ac dui. Sed iaculis, metus faucibus elementum tincidunt, turpis mi viverra velit, pellentesque tristique neque mi eget nulla. Proin luctus elementum neque et pharetra.",
      time: "12-5-2025",
    },
    {
      image: person,
      name: "John Doe",
      content:
        "Lorem ipsum dolor sit amet consectetur, adipisicing elit. Voluptatum voluptatibus earum praesentium, ipsum reiciendis exercitationem in autem odio dolore, atque nesciunt illo vero dicta incidunt nemo animi nobis! Velit, nisi aliquam dolorem voluptas voluptates esse quae? Sequi quidem esse est.",
      time: "11-5-2025",
    },
    {
      image: teamImg,
      name: "BMEssentia",
      content:
        "Sed commodo aliquam dui ac porta. Fusce ipsum felis, imperdiet at posuere ac, viverra at mauris. Maecenas tincidunt ligula a sem vestibulum pharetra. Maecenas auctor tortor lacus, nec laoreet nisi porttitor vel. Etiam tincidunt metus vel dui interdum sollicitudin. Mauris sem ante, vestibulum nec orci vitae, aliquam mollis lacus. Sed et condimentum arcu, id molestie tellus. Nulla facilisi. Nam scelerisque vitae justo a convallis. Morbi urna ipsum, placerat quis commodo quis, egestas elementum leo. Donec convallis mollis enim. Aliquam id mi quam. Phasellus nec fringilla elit.         Nulla mauris tellus, feugiat quis pharetra sed, gravida ac dui. Sed iaculis, metus faucibus elementum tincidunt, turpis mi viverra velit, pellentesque tristique neque mi eget nulla. Proin luctus elementum neque et pharetra.                                           Nulla mauris tellus, feugiat quis pharetra sed, gravida ac dui. Sed iaculis, metus faucibus elementum tincidunt, turpis mi viverra velit, pellentesque tristique neque mi eget nulla. Proin luctus elementum neque et pharetra.",
      time: "12-5-2025",
    },
    {
      image: teamImg,
      name: "BMEssentia",
      content:
        "Sed commodo aliquam dui ac porta. Fusce ipsum felis, imperdiet at posuere ac, viverra at mauris. Maecenas tincidunt ligula a sem vestibulum pharetra. Maecenas auctor tortor lacus, nec laoreet nisi porttitor vel. Etiam tincidunt metus vel dui interdum sollicitudin. Mauris sem ante, vestibulum nec orci vitae, aliquam mollis lacus. Sed et condimentum arcu, id molestie tellus. Nulla facilisi. Nam scelerisque vitae justo a convallis. Morbi urna ipsum, placerat quis commodo quis, egestas elementum leo. Donec convallis mollis enim. Aliquam id mi quam. Phasellus nec fringilla elit.         Nulla mauris tellus, feugiat quis pharetra sed, gravida ac dui. Sed iaculis, metus faucibus elementum tincidunt, turpis mi viverra velit, pellentesque tristique neque mi eget nulla. Proin luctus elementum neque et pharetra.                                           Nulla mauris tellus, feugiat quis pharetra sed, gravida ac dui. Sed iaculis, metus faucibus elementum tincidunt, turpis mi viverra velit, pellentesque tristique neque mi eget nulla. Proin luctus elementum neque et pharetra.",
      time: "12-5-2025",
    },
  ];

  // Handle conversation selection
  const handleConversationSelect = (conversationId) => {
    setSelectedConversationId(conversationId);
    setActiveChat(true); // Show chat on mobile when a conversation is selected
  };

  // Handle back button in MainChat
  const handleBack = () => {
    setActiveChat(false); // Show sidebar again
    setSelectedConversationId(null); // Optionally clear selected conversation
  };
  return (
    <div className="notficationsMain">
      <div
        className={`notificationsLeft ${activeChat ? "hide-sidebar" : ""}`}
        ref={sidebarRef}
      >
        <div className="notificationsLeftHeading">All Notifications</div>

        <div className="notificationsLeftSearchBar">
          <img src={search} alt="Search Icon" />
          <input type="text" placeholder="Search by Name" />
        </div>
        <div
          onSelect={() => setActiveChat(true)}
          onConversationSelect={handleConversationSelect}
        >
          <div className="notificationsLeftList">
            {notifications.map((notification, index) => (
              <div
                key={index}
                className={`notificationLeftTile ${selectedIndex === index ? "selectedNotification" : ""}`}
                onClick={() => {
                  setSelectedIndex(index);
                  handleConversationSelect(index);
                }}
              >
                <img src={notification.image} alt="" />
                <div className="notificationLeftTileMessage">
                  <div className="notificaitonLeftTileHeading">
                    <p>{notification.name}</p>
                    <p>{notification.time}</p>
                  </div>
                  <div className="notificationTileLeftPreview">
                    <p>
                      {notification.content.split(" ").slice(0, 6).join(" ")}...
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div
        className={`notificationRightOpenedBox ${activeChat ? "show-chat" : ""}`}
        ref={mainChatRef}
      >
        {activeChat && (
          <div className="notificationTopBar">
            <button className="chat-back-button2" onClick={handleBack}>
              <FaArrowCircleLeft className="backBtnChat2" />
            </button>
          </div>
        )}
        {selectedIndex !== null && (
          <div className="notificationContent">
            <p>{notifications[selectedIndex].content}</p>
          </div>
        )}
      </div>
    </div>
  );
}
