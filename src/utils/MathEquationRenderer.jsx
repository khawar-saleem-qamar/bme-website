/**
 * MathEquationRenderer - Legacy Component
 * 
 * This file now uses the GlobalEquationRenderer for all equation rendering.
 * The old implementation has been replaced with the new global renderer to ensure
 * consistent, bug-free rendering across the entire application.
 * 
 * @module MathEquationRenderer
 */

import React from 'react';
// Import from globalEquationRenderer.js to avoid case-sensitivity issues
import { GlobalEquationRenderer } from './globalEquationRenderer';

/**
 * Component that processes HTML and renders math equations using MathJax
 * Ensures all equations (simple and complex) render perfectly
 * Preserves text spacing and formatting
 * 
 * @deprecated This component now uses GlobalEquationRenderer internally.
 * Consider using GlobalEquationRenderer directly for better performance.
 * 
 * @param {Object} props - Component props
 * @param {string} props.html - HTML content to render
 * @param {boolean} props.isPhysicsTopic - Whether content contains physics equations
 * @returns {JSX.Element} - Rendered component
 */
export function MathProcessedHTML({ html, isPhysicsTopic = false }) {
  // Use the new global renderer for all rendering
  // This ensures all edge cases are handled by the comprehensive global function
  return <GlobalEquationRenderer html={html} isPhysicsTopic={isPhysicsTopic} />;
}
