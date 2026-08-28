/**
 * ═══════════════════════════════════════════════════════════════════════════
 * OPTIMIZED EQUATION RENDERER - React Component
 * ═══════════════════════════════════════════════════════════════════════════
 * 
 * High-performance React component for rendering mathematical equations.
 * 
 * Features:
 * - Memoized rendering (prevents unnecessary re-renders)
 * - Lazy initialization (only loads MathJax when needed)
 * - Automatic content processing
 * - Zero UI impact (preserves all existing styles)
 * - Production-grade error handling
 * 
 * @version 2.0.0
 */

import React, { useEffect, useRef, useMemo, memo } from 'react';
import { renderEquations, isPhysicsTopic } from './intelligentEquationEngine';

/**
 * OptimizedEquationRenderer Component
 * 
 * Efficiently renders HTML content with mathematical equations.
 * Uses memoization to prevent unnecessary re-renders.
 * 
 * @param {Object} props - Component props
 * @param {string} props.html - HTML content to render
 * @param {string} props.deviceTopic - Device topic identifier
 * @param {string} props.topicTitle - Topic title
 * @param {string} props.className - Optional CSS class name
 * @param {Object} props.style - Optional inline styles
 */
const OptimizedEquationRenderer = memo(function OptimizedEquationRenderer({
  html,
  deviceTopic,
  topicTitle,
  className = '',
  style = {},
}) {
  const containerRef = useRef(null);
  
  // Memoize physics detection
  const isPhysics = useMemo(() => {
    return isPhysicsTopic(deviceTopic, topicTitle);
  }, [deviceTopic, topicTitle]);
  
  useEffect(() => {
    if (!html || !isPhysics || !containerRef.current) {
      return;
    }

    const processContent = async () => {
      try {
        await renderEquations(containerRef.current, { isPhysics });
      } catch (error) {
        console.error('Failed to render equations:', error);
      }
    };

    const timeoutId = setTimeout(processContent, 50);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [html, isPhysics]);
  
  // Default styles that ensure proper rendering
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
      style={defaultStyle}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

/**
 * Backward compatibility export
 * Allows existing code to continue working without changes
 */
export const MathProcessedHTML = OptimizedEquationRenderer;

export default OptimizedEquationRenderer;


