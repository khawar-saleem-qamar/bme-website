import "./courseSearchBar.css";
import { useState } from "react";

export default function SearchBar({ placeholder, onSearch }) {
  const [searchQuery, setSearchQuery] = useState("");

  const handleInputChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    onSearch(query); // Call the onSearch callback with the query
  };

  const handleSearchClick = () => {
    onSearch(searchQuery); // Trigger search on button click
  };

  return (
    <div className="courseSearchBarMain">
      <div className="courseSearchBar">
        <div className="searchBar">
          <input
            type="text"
            placeholder={placeholder}
            value={searchQuery}
            onChange={handleInputChange}
          />
          <button onClick={handleSearchClick}>
            <svg
              width="33"
              height="33"
              viewBox="0 0 33 33"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M14.85 0C6.64858 0 0 6.64858 0 14.85C0 23.0515 6.64858 29.7 14.85 29.7C18.3563 29.7 21.5787 28.4848 24.1192 26.4527L30.1833 32.5168C30.8276 33.1611 31.8724 33.1611 32.5168 32.5168C33.1611 31.8724 33.1611 30.8276 32.5168 30.1833L26.4527 24.1192C28.4848 21.5787 29.7 18.3563 29.7 14.85C29.7 6.64858 23.0515 0 14.85 0Z"
                fill="white"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}