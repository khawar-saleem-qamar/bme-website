/**
 * Unified Equation Processing System
 * Comprehensive validation and rendering logic for mathematical/physics equations
 * 
 * Features:
 * - Detects mathematical/physics equations
 * - Validates and fixes CSS styling in <strong> tags
 * - Automatically wraps standalone equations in <p> tags
 * - Ensures consistent rendering across all equation types
 * - Preserves plain text content unchanged
 */

// Import functions from mathEquationConverter
// Note: These will be available after the exports are added to mathEquationConverter.js
import { isMathEquation, formatEquationForLatex } from './mathEquationConverter';

/**
 * Validates and ensures proper CSS styling for equations in <strong> tags
 * @param {string} htmlContent - HTML content with potential equations
 * @returns {string} - HTML with validated styling
 */
function validateStrongTagStyling(htmlContent) {
  if (!htmlContent || typeof htmlContent !== 'string') return htmlContent;
  
  // Find all <strong> tags and validate their styling
  return htmlContent.replace(/<strong[^>]*>(.*?)<\/strong>/gis, (match, content) => {
    const cleanContent = content.replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' ');
    
    // Check if content is an equation
    if (cleanContent && isMathEquation(cleanContent)) {
      // Extract existing attributes
      const strongMatch = match.match(/<strong([^>]*)>/);
      const existingAttrs = strongMatch ? strongMatch[1] : '';
      
      // Check if style attribute exists
      const hasStyle = /style\s*=/i.test(existingAttrs);
      
      // If no style, add default styling for equations
      // If style exists, ensure it includes proper display properties
      let finalAttrs = existingAttrs;
      
      if (!hasStyle) {
        // Add default styling for equation display
        finalAttrs += ' style="display: inline-block; color: inherit;"';
      } else {
        // Validate existing style - ensure it has proper display
        const styleMatch = existingAttrs.match(/style\s*=\s*"([^"]*)"/i);
        if (styleMatch) {
          const existingStyle = styleMatch[1];
          // Ensure color: inherit is present for proper rendering
          if (!existingStyle.includes('color:') && !existingStyle.includes('color :')) {
            finalAttrs = existingAttrs.replace(/style\s*=\s*"([^"]*)"/i, `style="$1; color: inherit;"`);
          }
        }
      }
      
      return `<strong${finalAttrs}>${content}</strong>`;
    }
    
    return match;
  });
}

/**
 * Main unified equation processor
 * Handles all equation detection, validation, wrapping, and rendering preparation
 * @param {string} htmlContent - Raw HTML content
 * @param {boolean} isPhysicsTopic - Whether this is a physics topic
 * @returns {string} - Processed HTML with equations properly formatted
 */
export function unifiedEquationProcessor(htmlContent, isPhysicsTopic = false) {
  if (!htmlContent || typeof htmlContent !== 'string') {
    return htmlContent;
  }
  
  // Only process physics topics
  if (!isPhysicsTopic) {
    return htmlContent;
  }
  
  let result = htmlContent;
  
  // STEP 1: Validate and fix <strong> tag styling for equations
  result = validateStrongTagStyling(result);
  
  // STEP 2: Process <strong> tags with equations - ensure proper rendering
  result = result.replace(/<strong[^>]*>(.*?)<\/strong>/gis, (match, content) => {
    const cleanContent = content.replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' ');
    
    // Detect if content is an equation
    if (cleanContent && isMathEquation(cleanContent)) {
      const latexEquation = formatEquationForLatex(cleanContent);
      
      if (latexEquation && latexEquation !== cleanContent) {
        // Extract attributes and ensure proper styling
        const styleMatch = match.match(/style="([^"]*)"/);
        let styleAttr = styleMatch ? styleMatch[1] : '';
        
        // Ensure color: inherit is present
        if (!styleAttr.includes('color:') && !styleAttr.includes('color :')) {
          styleAttr = styleAttr ? `${styleAttr}; color: inherit;` : 'color: inherit;';
        }
        
        const strongAttrs = match.match(/<strong([^>]*)>/)?.[1] || '';
        const finalStyleAttr = ` style="${styleAttr}"`;
        
        return `<strong${strongAttrs}><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}"${finalStyleAttr}>${cleanContent}</span></strong>`;
      }
    }
    
    return match;
  });
  
  // STEP 3: Process <p> tags with equations
  result = result.replace(/<p[^>]*>(.*?)<\/p>/gis, (match, content) => {
    const cleanContent = content.replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' ');
    
    // Check if entire content is an equation
    if (cleanContent && isMathEquation(cleanContent)) {
      const latexEquation = formatEquationForLatex(cleanContent);
      
      if (latexEquation && latexEquation !== cleanContent) {
        const pAttrs = match.match(/<p([^>]*)>/)?.[1] || '';
        return `<p${pAttrs}><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${cleanContent}</span></p>`;
      }
    }
    
    // Handle nested <strong> tags inside <p>
    if (content.includes('<strong>')) {
      let processed = content.replace(/<strong[^>]*>(.*?)<\/strong>/gis, (strongMatch, strongContent) => {
        const strongText = strongContent.replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' ');
        
        if (strongText && isMathEquation(strongText)) {
          const latexEquation = formatEquationForLatex(strongText);
          if (latexEquation && latexEquation !== strongText) {
            const strongAttrs = strongMatch.match(/<strong([^>]*)>/)?.[1] || '';
            const styleMatch = strongMatch.match(/style="([^"]*)"/);
            let styleAttr = styleMatch ? styleMatch[1] : '';
            
            // Ensure color: inherit
            if (!styleAttr.includes('color:') && !styleAttr.includes('color :')) {
              styleAttr = styleAttr ? `${styleAttr}; color: inherit;` : 'color: inherit;';
            }
            
            return `<strong${strongAttrs}><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}" style="${styleAttr}">${strongText}</span></strong>`;
          }
        }
        return strongMatch;
      });
      
      return `<p${match.match(/<p([^>]*)>/)?.[1] || ''}>${processed}</p>`;
    }
    
    return match;
  });
  
  // STEP 4: Wrap standalone equations in <p> tags if not already wrapped
  // This ensures all equations are properly contained
  result = result.replace(/(?<!<[^>]*>)([A-Za-z0-9\s=+\-×÷()²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉α-ωΑ-Ω_^\/]{5,})(?![^<]*<\/[^>]+>)(?![^<]*data-latex)/g, (match, content) => {
    // Skip if already inside a tag or already processed
    if (match.includes('<') || match.includes('>') || match.includes('data-latex')) {
      return match;
    }
    
    const trimmed = content.trim();
    
    // Check if this looks like an equation
    if (trimmed && isMathEquation(trimmed)) {
      const latexEquation = formatEquationForLatex(trimmed);
      if (latexEquation && latexEquation !== trimmed) {
        // Check if it's already in a container by looking at context
        const matchIndex = result.indexOf(match);
        const beforeContext = result.substring(Math.max(0, matchIndex - 100), matchIndex);
        const isInContainer = /<(p|div|span|strong|li|td|th)[^>]*>[\s\S]*$/i.test(beforeContext);
        
        if (!isInContainer) {
          // Wrap in <p> tag for proper rendering
          return `<p><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${trimmed}</span></p>`;
        } else {
          // Just add the span wrapper
          return `<span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${trimmed}</span>`;
        }
      }
    }
    
    return match;
  });
  
  return result;
}
