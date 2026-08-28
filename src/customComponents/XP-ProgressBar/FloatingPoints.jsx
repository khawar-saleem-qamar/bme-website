// src/components/EPProgressBar/FloatingPoints.jsx
import React, { useEffect, useState } from "react";

let showPointsCallback = null;

// Call this from ANY component to show +X EP
export const showFloatingPoints = (points, position = null) => {
  if (!showPointsCallback || points <= 0) return;

  const defaultPos = {
    x: window.innerWidth > 768 ? window.innerWidth - 220 : window.innerWidth / 2,
    y: 140,
  };
  const pos = position || defaultPos;

  showPointsCallback(points, pos);
};

const FloatingPoints = () => {
  const [items, setItems] = useState([]);

  useEffect(() => {
    showPointsCallback = (points, pos) => {
      const id = Date.now() + Math.random();
      const spread = points > 100 ? 160 : points > 50 ? 120 : 80;

      const newItem = {
        id,
        points,
        x: pos.x + (Math.random() - 0.5) * spread,
        y: pos.y,
      };

      setItems(prev => [...prev, newItem]);

      setTimeout(() => {
        setItems(prev => prev.filter(item => item.id !== id));
      }, 2200);
    };
  }, []);

  return (
    <div className="floating-points-container">
      {items.map(item => (
        <div
          key={item.id}
          className="floating-points-item"
          style={{
            left: `${item.x}px`,
            top: `${item.y}px`,
            animation: "floatUpPoints 2.2s cubic-bezier(0.16, 1, 0.3, 1) forwards",
            fontSize: item.points > 100 ? "3.2rem" : item.points > 50 ? "2.9rem" : "2.6rem",
          }}
        >
          +{item.points} EP
        </div>
      ))}
    </div>
  );
};

export default FloatingPoints;