import "./ViewProfile.css";

const friendsData = [
  {
    id: 1,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 2,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 3,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 1,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 2,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 3,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 1,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 2,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 3,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 1,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 2,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
  {
    id: 3,
    name: "Olivia Grace",
    profession: "Medical Engineer",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    isFriend: true,
  },
];

const ViewProfileCards = () => {
  return (
    <div className="profiles-friend">
      {friendsData.map((friend) => (
        <div key={friend.id} className="friend-card-friend-profile">
          <div className="friend-card-container">
            {/* Profile Image */}
            <img
              src={friend.avatar}
              alt={friend.name}
              className="friend-avatar-friend-profile"
            />

            {/* Name & Profession */}
            <div className="friend-info-profile">
              <h4>{friend.name}</h4>
              <p>{friend.profession}</p>
            </div>

            {/* Buttons */}
            <div className="friend-actions-profile">
              <button className="view-profile-friend">View Profile</button>
            </div>
          </div>
          <button className="add-friend-friend">Add Friend</button>
        </div>
      ))}
    </div>
  );
};

export default ViewProfileCards;
