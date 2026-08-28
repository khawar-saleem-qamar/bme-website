import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaChevronDown, FaPlus, FaSearch } from "react-icons/fa";
import "./CustomSelectDropdown.css";

const OTHER_OPTION = "Other";

const CustomSelectDropdown = ({
  name,
  value = "",
  onChange,
  options = [],
  placeholder = "Select an option",
  className = "input-classname",
  disabled = false,
  searchable = true,
  allowOther = true,
  otherLabel = "Other (add custom)",
  otherInputPlaceholder,
}) => {
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const searchRef = useRef(null);
  const otherInputRef = useRef(null);

  const isKnownOption = options.includes(value);
  const isOtherSelected =
    allowOther &&
    (value === OTHER_OPTION || (Boolean(value) && !isKnownOption));

  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showOtherInput, setShowOtherInput] = useState(isOtherSelected);
  const [otherText, setOtherText] = useState(
    isOtherSelected && value !== OTHER_OPTION ? value : ""
  );
  const [popoverStyle, setPopoverStyle] = useState({});

  useEffect(() => {
    const known = options.includes(value);
    const otherMode =
      allowOther && (value === OTHER_OPTION || (Boolean(value) && !known));
    setShowOtherInput(otherMode);
    setOtherText(otherMode && value !== OTHER_OPTION ? value : "");
  }, [value, options, allowOther]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return undefined;

    const updatePosition = () => {
      const rect = triggerRef.current.getBoundingClientRect();
      const popoverWidth = Math.min(420, Math.max(rect.width, 260));
      const estimatedHeight = 320;
      const gap = 8;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;

      let left = rect.left;
      if (left + popoverWidth > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - popoverWidth - 8);
      }

      setPopoverStyle({
        position: "fixed",
        top: openUp
          ? Math.max(8, rect.top - estimatedHeight - gap)
          : rect.bottom + gap,
        left,
        width: popoverWidth,
        zIndex: 3000,
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const handleOutsideClick = (event) => {
      const clickedTrigger =
        wrapperRef.current && wrapperRef.current.contains(event.target);
      const clickedPopover =
        popoverRef.current && popoverRef.current.contains(event.target);
      if (!clickedTrigger && !clickedPopover) {
        setOpen(false);
        setSearchQuery("");
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        setSearchQuery("");
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchable && searchRef.current) {
      searchRef.current.focus();
    }
  }, [open, searchable]);

  useEffect(() => {
    if (showOtherInput && otherInputRef.current) {
      otherInputRef.current.focus();
    }
  }, [showOtherInput]);

  const listOptions = useMemo(() => {
    return options.filter((option) => option !== OTHER_OPTION);
  }, [options]);

  const filteredOptions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return listOptions;
    return listOptions.filter((option) =>
      option.toLowerCase().includes(query)
    );
  }, [listOptions, searchQuery]);

  const trimmedQuery = searchQuery.trim();
  const exactMatch = listOptions.some(
    (option) => option.toLowerCase() === trimmedQuery.toLowerCase()
  );
  const canAddCustomFromSearch =
    allowOther && trimmedQuery.length > 0 && !exactMatch;

  const emitChange = (nextValue) => {
    if (typeof onChange === "function") {
      onChange({
        target: {
          name,
          value: nextValue,
        },
      });
    }
  };

  const selectCustomValue = (customValue) => {
    const next = (customValue || "").trim();
    setShowOtherInput(true);
    setOtherText(next);
    emitChange(next);
    setOpen(false);
    setSearchQuery("");
  };

  const handleSelect = (option) => {
    if (option === OTHER_OPTION && allowOther) {
      setShowOtherInput(true);
      setOtherText("");
      emitChange("");
      setOpen(false);
      setSearchQuery("");
      return;
    }

    setShowOtherInput(false);
    setOtherText("");
    emitChange(option);
    setOpen(false);
    setSearchQuery("");
  };

  const handleOtherTextChange = (event) => {
    const next = event.target.value;
    setOtherText(next);
    emitChange(next);
  };

  const displayValue = showOtherInput
    ? otherText || otherLabel
    : value || "";

  const dropdown = open
    ? createPortal(
        <div
          className="custom-select-dropdown__popover"
          role="listbox"
          ref={popoverRef}
          style={popoverStyle}
        >
          {searchable && (
            <div className="custom-select-dropdown__search">
              <FaSearch className="custom-select-dropdown__search-icon" />
              <input
                ref={searchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search or type to add..."
                className="custom-select-dropdown__search-input"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canAddCustomFromSearch) {
                    e.preventDefault();
                    selectCustomValue(trimmedQuery);
                  }
                }}
              />
            </div>
          )}

          <div className="custom-select-dropdown__list">
            {filteredOptions.map((option) => {
              const selected = option === value;
              return (
                <button
                  key={option}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`custom-select-dropdown__option ${
                    selected ? "is-selected" : ""
                  }`}
                  onClick={() => handleSelect(option)}
                >
                  {option}
                </button>
              );
            })}

            {canAddCustomFromSearch && (
              <button
                type="button"
                role="option"
                className="custom-select-dropdown__option is-add-custom"
                onClick={() => selectCustomValue(trimmedQuery)}
              >
                <FaPlus aria-hidden="true" />
                <span>Add “{trimmedQuery}”</span>
              </button>
            )}

            {allowOther && (
              <button
                type="button"
                role="option"
                aria-selected={showOtherInput}
                className={`custom-select-dropdown__option is-other ${
                  showOtherInput ? "is-selected" : ""
                }`}
                onClick={() => handleSelect(OTHER_OPTION)}
              >
                <FaPlus aria-hidden="true" />
                <span>{otherLabel}</span>
              </button>
            )}

            {!filteredOptions.length && !canAddCustomFromSearch && (
              <div className="custom-select-dropdown__empty">
                No results found
              </div>
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <div className="custom-select-dropdown" ref={wrapperRef}>
      <button
        type="button"
        ref={triggerRef}
        className={`custom-select-dropdown__trigger ${className}`}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span
          className={
            displayValue
              ? "custom-select-dropdown__value"
              : "custom-select-dropdown__placeholder"
          }
        >
          {displayValue || placeholder}
        </span>
        <FaChevronDown
          className={`custom-select-dropdown__chevron ${open ? "is-open" : ""}`}
          aria-hidden="true"
        />
      </button>

      {showOtherInput && (
        <input
          ref={otherInputRef}
          type="text"
          className={`custom-select-dropdown__other-input ${className}`}
          value={otherText}
          onChange={handleOtherTextChange}
          placeholder={
            otherInputPlaceholder ||
            `Enter custom ${placeholder.toLowerCase()}`
          }
        />
      )}

      {dropdown}
    </div>
  );
};

export default CustomSelectDropdown;
