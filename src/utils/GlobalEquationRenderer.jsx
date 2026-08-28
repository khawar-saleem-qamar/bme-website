/**
 * GLOBAL EQUATION RENDERER - React Component
 * 
 * React wrapper for the global equation renderer function.
 * Handles all equation rendering scenarios with zero configuration needed.
 * 
 * @module GlobalEquationRenderer
 */

import React, { useEffect, useRef } from 'react';
import { renderEquations } from './globalEquationRenderer';
import './mathEquationStyles.css';

/**
 * GlobalEquationRenderer Component
 * 
 * Automatically detects and renders all mathematical/physics equations in content.
 * Handles all edge cases, malformed content, and ensures perfect rendering.
 * 
 * @param {Object} props - Component props
 * @param {string} props.html - HTML content to render
 * @param {boolean} props.isPhysicsTopic - Whether content contains physics equations (default: false)
 * @param {Function} props.onError - Optional error callback
 * @param {string} props.className - Optional CSS class name
 * @param {Object} props.style - Optional inline styles
 * @returns {JSX.Element} - Rendered component
 * 
 * @example
 * <GlobalEquationRenderer 
 *   html={contentHTML} 
 *   isPhysicsTopic={true} 
 * />
 */
export function GlobalEquationRenderer({
  html,
  isPhysicsTopic = false,
  onError = null,
  className = 'math-content-wrapper',
  style = {},
}) {
  const containerRef = useRef(null);
  const renderedRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || !html) return;
    
    // Prevent double rendering
    if (renderedRef.current) return;
    
    const processContent = async () => {
      try {
        await renderEquations(containerRef.current, {
          isPhysicsTopic,
          autoRender: true,
          onError: (error) => {
            console.error('Equation rendering error:', error);
            if (onError) onError(error);
          },
        });
        renderedRef.current = true;
      } catch (error) {
        console.error('Failed to render equations:', error);
        if (onError) onError(error);
      }
    };
    
    // Small delay to ensure DOM is ready
    const timeoutId = setTimeout(() => {
      processContent();
    }, 50);
    
    return () => {
      clearTimeout(timeoutId);
      renderedRef.current = false;
    };
  }, [html, isPhysicsTopic, onError]);

  // Reset rendered flag when content changes
  useEffect(() => {
    renderedRef.current = false;
  }, [html]);

  const defaultStyle = {
    whiteSpace: 'normal',
    wordSpacing: 'normal',
    letterSpacing: 'normal',
    lineHeight: 'normal',
    ...style,
  };

  return (
    <div
      ref={containerRef}
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
      style={defaultStyle}
    />
  );
}

/**
 * Backward compatibility: Export as MathProcessedHTML
 * This maintains compatibility with existing code
 */
export const MathProcessedHTML = GlobalEquationRenderer;

export default GlobalEquationRenderer;

