import { useState } from "react";
import "./toggleSwitch.css";

export default function ToggleSwitch({ onToggle, disabled = false }) {
  const [isChecked, setIsChecked] = useState(false);

  const handleToggle = () => {
    if (disabled) return;
    const newCheckedState = !isChecked;
    setIsChecked(newCheckedState);
    onToggle?.(newCheckedState);
  };

  return (
    <div className="container" style={{ pointerEvents: disabled ? "none" : undefined, opacity: disabled ? 0.55 : undefined }}>
      <label className="switch">
        <input
          className="togglesw"
          type="checkbox"
          checked={isChecked}
          onChange={handleToggle}
          disabled={disabled}
        />
        <div className="indicator left"></div>
        <div className="indicator right"></div>
        <div className="button"></div>
      </label>
    </div>
  );
}