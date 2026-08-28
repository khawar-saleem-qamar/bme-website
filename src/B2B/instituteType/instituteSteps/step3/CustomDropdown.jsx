import { useState, useRef, useEffect, useLayoutEffect } from "react";
import "./CustomDropdown.css";

const DESIGN_WIDTH = 1750;

export default function CustomDropdown({
  value = "",
  onChange,
  options = [],
  placeholder = "Select...",
  disabled = false,
  name = "",
  id = "",
  className = "",
  searchable = true,
  dropUp = false, // when true, menu opens above the input
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);
  const justOpenedRef = useRef(false);

  // Scaling logic
  useLayoutEffect(() => {
    const updateScale = () => {
      const scaleFactor = window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty(
        "--scale",
        String(scaleFactor),
      );
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  // Get the display value for the selected option
  const getDisplayValue = () => {
    if (!value) return "";
    const option = options.find(
      (opt) => (opt.value !== undefined ? opt.value : opt) === value,
    );
    return option ? option.label || option : "";
  };

  const displayValue = getDisplayValue();

  // Reset search when options change or dropdown closes
  // Also close dropdown if value becomes invalid (e.g., when options change)
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm("");
    } else {
      // If dropdown is open and value is no longer valid, close it
      if (
        value &&
        !options.find(
          (opt) => (opt.value !== undefined ? opt.value : opt) === value,
        )
      ) {
        setIsOpen(false);
        setSearchTerm("");
      }
    }
  }, [isOpen, options, value]);

  // Filter options based on search term
  const filteredOptions = searchable
    ? options.filter((option) => {
        const optionLabel = option.label || option;
        const optionValue = option.value !== undefined ? option.value : option;
        const searchLower = searchTerm.toLowerCase();
        return (
          optionLabel.toLowerCase().includes(searchLower) ||
          String(optionValue).toLowerCase().includes(searchLower)
        );
      })
    : options;

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      // Ignore clicks if dropdown was just opened in this event cycle
      if (justOpenedRef.current) {
        return;
      }
      // Check if click is outside the dropdown
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchTerm("");
      }
    };

    let timeoutId;

    // Attach the outside-click listener after a short delay so the click that opened
    // the dropdown is never seen by this listener (avoids first-click glitch).
    timeoutId = setTimeout(() => {
      document.addEventListener("click", handleClickOutside, true);
    }, 150);

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      document.removeEventListener("click", handleClickOutside, true);
    };
  }, [isOpen]);

  // Focus input when dropdown opens
  useEffect(() => {
    if (isOpen && searchable && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen, searchable]);

  const handleSelect = (optionValue, optionLabel) => {
    const syntheticEvent = {
      target: {
        name: name,
        value: optionValue,
      },
    };
    onChange(syntheticEvent);
    setIsOpen(false);
    setSearchTerm("");
  };

  const handleInputKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const newIsOpen = !isOpen;
      setIsOpen(newIsOpen);
      if (newIsOpen) {
        // Mark that dropdown was just opened to prevent immediate close
        justOpenedRef.current = true;
        // Reset the flag after the current event cycle
        setTimeout(() => {
          justOpenedRef.current = false;
        }, 0);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
      setSearchTerm("");
    }
  };

  return (
    <div
      ref={dropdownRef}
      className={`custom-dropdown-wrapper ${className} ${disabled ? "disabled" : ""}`}
    >
      <div
        className={`custom-dropdown-input ${isOpen ? "open" : ""} ${disabled ? "disabled" : ""}`}
        onMouseDown={(e) => {
          // Open on mousedown so the dropdown is open before the same gesture becomes a "click"
          if (disabled) return;
          e.preventDefault();
          e.stopPropagation();
          if (justOpenedRef.current) {
            justOpenedRef.current = false;
            return;
          }
          const newIsOpen = !isOpen;
          setIsOpen(newIsOpen);
          if (newIsOpen) {
            justOpenedRef.current = true;
            setTimeout(() => { justOpenedRef.current = false; }, 200);
          }
        }}
        onClick={(e) => {
          // Prevent the opening click from bubbling to document (outside-close listener)
          e.stopPropagation();
        }}
        onKeyDown={handleInputKeyDown}
        tabIndex={disabled ? -1 : 0}
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <input
          ref={inputRef}
          type="text"
          readOnly={!searchable || !isOpen}
          value={isOpen && searchable ? searchTerm : displayValue}
          onChange={(e) => {
            if (isOpen && searchable) {
              setSearchTerm(e.target.value);
            }
          }}
          placeholder={!displayValue ? placeholder : ""}
          className="custom-dropdown-input-field"
          disabled={disabled}
          onFocus={(e) => {
            if (!disabled && !isOpen) {
              e.stopPropagation();
              setIsOpen(true);
              justOpenedRef.current = true;
              setTimeout(() => { justOpenedRef.current = false; }, 200);
            }
          }}
        />
        <span className="custom-dropdown-arrow">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="var(--secondColor, #4a90e2)"
            width="20"
            height="20"
          >
            <polygon
              points={
                isOpen
                  ? "12,6.5 19.2,13.7 17.8,15.1 12,9.3 6.2,15.1 4.8,13.7"
                  : "12,17.5 4.8,10.3 6.2,8.9 12,14.7 17.8,8.9 19.2,10.3"
              }
            />
          </svg>
        </span>
      </div>

      {isOpen && !disabled && (
        <div className={`custom-dropdown-menu ${dropUp ? "custom-dropdown-menu-up" : ""}`}>
          {searchable && (
            <div className="custom-dropdown-search">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search..."
                className="custom-dropdown-search-input"
                autoFocus
              />
            </div>
          )}
          <div className="custom-dropdown-options">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option, index) => {
                const optionValue =
                  option.value !== undefined ? option.value : option;
                const optionLabel = option.label || option;
                const isSelected = value === optionValue;

                return (
                  <div
                    key={optionValue || index}
                    className={`custom-dropdown-option ${isSelected ? "selected" : ""}`}
                    onClick={() => handleSelect(optionValue, optionLabel)}
                    role="option"
                    aria-selected={isSelected}
                  >
                    {optionLabel}
                  </div>
                );
              })
            ) : (
              <div className="custom-dropdown-no-options">No options found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
