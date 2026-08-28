/**
 * ═══════════════════════════════════════════════════════════════════════════
 * useEquationRenderer Hook
 * ═══════════════════════════════════════════════════════════════════════════
 * 
 * A unified React hook for seamless equation rendering integration.
 * 
 * Features:
 * - Automatic content processing
 * - Performance optimization with memoization
 * - Lazy loading of MathJax
 * - Error handling and recovery
 * - Zero configuration needed
 * 
 * Usage:
 * ```jsx
 * const { processedHTML, isReady } = useEquationRenderer(rawHTML, {
 *   deviceTopic: 'physics',
 *   topicTitle: 'Physics Equations'
 * });
 * ```
 * 
 * @version 2.0.0
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  renderEquations, 
  isPhysicsTopic as checkIsPhysicsTopic,
  processHTMLContent 
} from '../utils/intelligentEquationEngine';

/**
 * useEquationRenderer Hook
 * 
 * @param {string} html - Raw HTML content
 * @param {Object} options - Configuration options
 * @param {string} options.deviceTopic - Device topic identifier
 * @param {string} options.topicTitle - Topic title
 * @param {boolean} options.autoRender - Auto-render equations (default: true)
 * @returns {Object} - { processedHTML, isReady, error, retry }
 */
export function useEquationRenderer(html, options = {}) {
  const {
    deviceTopic = '',
    topicTitle = '',
    autoRender = true,
  } = options;
  
  const [processedHTML, setProcessedHTML] = useState(html);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState(null);
  
  // Memoize physics detection
  const isPhysics = useMemo(() => {
    return checkIsPhysicsTopic(deviceTopic, topicTitle);
  }, [deviceTopic, topicTitle]);
  
  // Memoize content hash for change detection
  const contentHash = useMemo(() => {
    if (!html) return '';
    return `${html.substring(0, 50)}_${html.length}`;
  }, [html]);
  
  // Process content
  useEffect(() => {
    if (!html) {
      setProcessedHTML('');
      setIsReady(true);
      return;
    }
    
    // If not physics, just pass through
    if (!isPhysics) {
      setProcessedHTML(html);
      setIsReady(true);
      return;
    }
    
    let mounted = true;
    
    const process = async () => {
      try {
        setError(null);
        const processed = await processHTMLContent(html, isPhysics);
        
        if (mounted) {
          setProcessedHTML(processed);
          setIsReady(true);
        }
      } catch (err) {
        console.error('Equation processing error:', err);
        if (mounted) {
          setError(err);
          setProcessedHTML(html); // Fallback to original
          setIsReady(true);
        }
      }
    };
    
    process();
    
    return () => {
      mounted = false;
    };
  }, [html, isPhysics, contentHash]);
  
  // Retry function
  const retry = useCallback(() => {
    setIsReady(false);
    setError(null);
    // Trigger re-process by updating state
    setProcessedHTML('');
  }, []);
  
  return {
    processedHTML,
    isReady,
    error,
    retry,
    isPhysics,
  };
}

/**
 * useEquationContainer Hook
 * 
 * For direct DOM manipulation scenarios.
 * Returns a ref to attach to a container element.
 * 
 * @param {Object} options - Configuration options
 * @returns {Object} - { containerRef, isReady, error }
 */
export function useEquationContainer(options = {}) {
  const {
    deviceTopic = '',
    topicTitle = '',
  } = options;
  
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState(null);
  const containerRef = useCallback((node) => {
    if (!node) return;
    
    const isPhysics = checkIsPhysicsTopic(deviceTopic, topicTitle);
    if (!isPhysics) {
      setIsReady(true);
      return;
    }
    
    renderEquations(node, { isPhysics })
      .then(() => {
        setIsReady(true);
      })
      .catch((err) => {
        console.error('Equation rendering error:', err);
        setError(err);
        setIsReady(true);
      });
  }, [deviceTopic, topicTitle]);
  
  return {
    containerRef,
    isReady,
    error,
  };
}

export default useEquationRenderer;


