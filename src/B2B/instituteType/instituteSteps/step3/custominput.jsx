// CustomInput.jsx
import { useState, useLayoutEffect } from "react";
import "./custominput.css";
import PropTypes from "prop-types";
import CustomDropdown from "./CustomDropdown";

const DESIGN_WIDTH = 1750;

export default function CustomInput({
  label = "",
  labelPosition = "top", // "top", "bottom", "left", "right"
  labelAlign = "left", // "left", "center", "right" - NEW PROP
  type = "text",
  isDropdown = false,
  width = "100%",
  height = "100px",
  value,
  onChange,
  placeholder = "",
  options = [], // for dropdown
  name = "",
  id = "",
  className = "",
  required = false,
  disabled = false,
  searchable = true, // Enable search for dropdowns
  dropUp = false, // Open dropdown above the input
  ...rest
}) {
  const inputId =
    id || name || `custom-input-${Math.random().toString(36).substr(2, 9)}`;

  const wrapperStyle = {
    "--input-width": width,
    "--input-height": height,
  };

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

  // Check if component should be controlled or uncontrolled
  const isControlled = value !== undefined && onChange !== undefined;

  // Internal state for uncontrolled mode - initialize with empty string or first option if no placeholder
  const [internalValue, setInternalValue] = useState("");

  const handleChange = (e) => {
    const newValue = e.target.value;
    if (!isControlled) {
      setInternalValue(newValue);
    }
    if (onChange) {
      onChange(e);
    }
  };

  // Get the current value to display
  const currentValue = isControlled ? value || "" : internalValue;

  return (
    <div
      className={`custom-input-wrapper label-${labelPosition} ${className}`}
      style={wrapperStyle}
    >
      {label && (
        <label
          htmlFor={inputId}
          className={`custom-input-label label-align-${labelAlign}`}
        >
          {label}
          {required && <span className="required-star">*</span>}
        </label>
      )}

      <div className="input-container">
        {isDropdown ? (
          <CustomDropdown
            id={inputId}
            name={name}
            value={currentValue}
            onChange={handleChange}
            options={options}
            placeholder={placeholder}
            disabled={disabled}
            searchable={searchable}
            dropUp={dropUp}
            className={className}
            {...rest}
          />
        ) : (
          <input
            id={inputId}
            type={type}
            name={name}
            {...(isControlled ? { value, onChange } : {})}
            className="custom-input"
            style={{ height }}
            disabled={disabled}
            required={required}
            {...rest}
          />
        )}
      </div>
    </div>
  );
}

CustomInput.propTypes = {
  label: PropTypes.node, // ✅ Changed from PropTypes.string to PropTypes.node (accepts JSX)
  labelPosition: PropTypes.oneOf(["top", "bottom", "left", "right"]),
  labelAlign: PropTypes.oneOf(["left", "center", "right"]), // ✅ NEW PROP
  type: PropTypes.string,
  isDropdown: PropTypes.bool,
  width: PropTypes.string,
  height: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func,
  placeholder: PropTypes.string,
  options: PropTypes.arrayOf(
    PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.shape({
        value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
        label: PropTypes.string,
      }),
    ]),
  ),
  name: PropTypes.string,
  id: PropTypes.string,
  className: PropTypes.string,
  required: PropTypes.bool,
  disabled: PropTypes.bool,
  dropUp: PropTypes.bool,
};
