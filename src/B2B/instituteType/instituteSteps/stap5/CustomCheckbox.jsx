import React, { useState, useEffect } from "react";
import "./CustomCheckbox.css";

const DESIGN_WIDTH = 1750;

const CustomCheckbox = ({
  label,
  checked = false,
  onChange,
  defaultChecked = false,
  layoutClassName = "", // For row/column layout control
  labelClassName = "", // For custom label styling
}) => {
  const [isChecked, setIsChecked] = useState(defaultChecked);

  // Scaling logic
  useEffect(() => {
    const updateScale = () => {
      if (window.innerWidth <= 800) {
        document.documentElement.style.removeProperty("--scale");
        return;
      }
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

  const handleClick = () => {
    const newValue = !isChecked;
    setIsChecked(newValue);
    if (onChange) {
      onChange(newValue);
    }
  };

  return (
    <div
      className={`institute_check_box_checked_mained ${layoutClassName}`.trim()}
      onClick={handleClick}
    >
      <div className="institute_check_box_checked">
        {isChecked && <div className="institue_checked_fill"></div>}
      </div>
      <div className={`institute_paragraph_text ${labelClassName}`.trim()}>
        {label}
      </div>
    </div>
  );
};

export default CustomCheckbox;
