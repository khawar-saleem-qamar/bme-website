import React, { useState, useEffect, useRef } from 'react';
import { debounce } from 'lodash';
import CustomScrollArea from '../../B2B/CustomScrollArea/CustomScrollArea';
import { restoreDocumentScroll } from '../../utils/restoreDocumentScroll';
import './ProductTour.css';

const ProductTour = ({
  steps,
  onComplete,
  onStepChange,
  overlayZIndex,
  /** When true, step copy uses CustomScrollArea (theme thumb via --secondColor when content exceeds max height). */
  useCustomScrollArea = false,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const arrowRef = useRef(null);
  const tooltipRef = useRef(null);
  const prevTargetRef = useRef(null);
  const scrollableParentRef = useRef(null);

  const currentStepData = steps[currentStep];

  // Soft lock while tour is visible. Always clear fully on close — never
  // re-apply a previous "hidden" (that stuck scroll after Soft signup resume).
  useEffect(() => {
    if (!isVisible) {
      restoreDocumentScroll();
      return undefined;
    }
    document.body.style.overflow = "hidden";
    return () => {
      restoreDocumentScroll();
    };
  }, [isVisible]);

  // Function to find the nearest scrollable parent of an element
  const findScrollableParent = (element) => {
    let parent = element?.parentElement;
    while (parent) {
      const style = window.getComputedStyle(parent);
      const isScrollable =
        style.overflowY === 'scroll' ||
        style.overflowY === 'auto' ||
        style.overflowX === 'scroll' ||
        style.overflowX === 'auto';
      if (isScrollable && (parent.scrollHeight > parent.clientHeight || parent.scrollWidth > parent.clientWidth)) {
        return parent;
      }
      parent = parent.parentElement;
    }
    return window; // Default to window if no scrollable parent is found
  };

  // Function to check if an element is in the viewport or scrollable container
  const isElementInView = (element, scrollableParent) => {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    if (scrollableParent === window) {
      return (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= window.innerHeight &&
        rect.right <= window.innerWidth
      );
    } else {
      const parentRect = scrollableParent.getBoundingClientRect();
      return (
        rect.top >= parentRect.top &&
        rect.left >= parentRect.left &&
        rect.bottom <= parentRect.bottom &&
        rect.right <= parentRect.right
      );
    }
  };

  // Function to scroll to the target element smoothly
  const scrollToTarget = (targetElement) => {
    if (!targetElement) {
      console.warn('No target element found for scrolling');
      return;
    }

    const scrollableParent = findScrollableParent(targetElement);
    scrollableParentRef.current = scrollableParent;

    // Check if the element is already in view
    if (isElementInView(targetElement, scrollableParent)) {
      console.log('Target element is already in view, skipping scroll');
      return;
    }

    if (scrollableParent === window) {
      // Scroll the entire page - CENTER the element in viewport
      const targetRect = targetElement.getBoundingClientRect();
      const absoluteTop = targetRect.top + window.scrollY;
      const targetCenter = absoluteTop + (targetRect.height / 2);
      const viewportCenter = window.innerHeight / 2;
      
      window.scrollTo({
        top: targetCenter - viewportCenter,
        behavior: 'smooth',
      });
    } else {
      // Scroll within the parent container
      const parentRect = scrollableParent.getBoundingClientRect();
      const targetRect = targetElement.getBoundingClientRect();
      const relativeTop = targetRect.top - parentRect.top + scrollableParent.scrollTop;
      const scrollOffset = relativeTop - scrollableParent.clientHeight / 2 + targetRect.height / 2;
      
      scrollableParent.scrollTo({
        top: scrollOffset,
        behavior: 'smooth',
      });
    }
  };

  // Function to position the tooltip and arrow
  const positionTooltip = () => {
    const isCompletePage = currentStepData.completePage || false;
    const tooltip = tooltipRef.current;
    const arrow = arrowRef.current;

    if (!tooltip) return;

    const tooltipWidth = tooltip.offsetWidth || 360;
    const tooltipHeight = tooltip.offsetHeight || 200;

    if (isCompletePage) {
      // Position tooltip in the center of the viewport
      const centerX = (window.innerWidth / 2) - (tooltipWidth / 2);
      const centerY = (window.innerHeight / 2) - (tooltipHeight / 2);

      tooltip.style.left = `${centerX}px`;
      tooltip.style.top = `${centerY}px`;
      tooltip.classList.add('active');

      // Hide arrow
      if (arrow) {
        arrow.style.opacity = '0';
      }
    } else {
      const targetElement = document.querySelector(currentStepData.selector);
      if (!targetElement) {
        console.warn(`Element with selector ${currentStepData.selector} not found`);
        return;
      }

      if (!arrow) return;

      const rect = targetElement.getBoundingClientRect();
      const arrowSize = 30;
      const padding = 16;
      const arrowInset = 10;

      let position = currentStepData.position || 'top';

      // Get arrow position (independent from tooltip alignment)
      // For backward compatibility: if arrowPosition is not specified, use arrowAlignment
      let arrowPosition = currentStepData.arrowPosition || currentStepData.arrowAlignment || 'center';
      
      // Legacy support: convert old arrowAlignment to new arrowPosition
      let alignment = arrowPosition;
      const isHorizontal = position === 'top' || position === 'bottom';
      if (isHorizontal) {
        if (arrowPosition === 'left') {
          alignment = 'start';
        } else if (arrowPosition === 'right') {
          alignment = 'end';
        } else if (arrowPosition !== 'center') {
          alignment = 'center';
        }
      } else {
        if (arrowPosition === 'top') {
          alignment = 'start';
        } else if (arrowPosition === 'bottom') {
          alignment = 'end';
        } else if (arrowPosition !== 'center') {
          alignment = 'center';
        }
      }

      let tooltipX, tooltipY, arrowX, arrowY, arrowRotation;
      let arrowRelativeX = 0;
      let arrowRelativeY = 0;

      // Set base positions based on main position
      switch (position) {
        case 'top':
          tooltipY = rect.top - tooltipHeight - arrowSize - padding;
          arrowY = rect.top - arrowSize - padding / 2;
          arrowRotation = 180;
          break;
        case 'bottom':
          tooltipY = rect.bottom + arrowSize + padding;
          arrowY = rect.bottom + padding / 2;
          arrowRotation = 0;
          break;
        case 'left':
          tooltipX = rect.left - tooltipWidth - arrowSize - padding;
          arrowX = rect.left - arrowSize - padding / 2;
          arrowRotation = 90;
          break;
        case 'right':
          tooltipX = rect.right + arrowSize + padding;
          arrowX = rect.right + padding / 2;
          arrowRotation = -90;
          break;
        default:
          tooltipY = rect.top - tooltipHeight - arrowSize - padding;
          arrowY = rect.top - arrowSize - padding / 2;
          arrowRotation = 180;
      }

      const isHorizontalPosition = position === 'top' || position === 'bottom';

      if (isHorizontalPosition) {
        // For horizontal positions (top/bottom), arrow position determines horizontal placement
        if (alignment === 'center') {
          tooltipX = rect.left + (rect.width - tooltipWidth) / 2;
          arrowX = rect.left + rect.width / 2 - arrowSize / 2;
        } else if (alignment === 'start') {
          // Arrow at left side of target element
          tooltipX = rect.left - arrowInset;
          arrowX = rect.left + arrowInset;
        } else if (alignment === 'end') {
          // Arrow at right side of target element
          tooltipX = rect.right - tooltipWidth + arrowInset;
          arrowX = rect.right - arrowInset - arrowSize;
        } else {
          tooltipX = rect.left + (rect.width - tooltipWidth) / 2;
          arrowX = rect.left + rect.width / 2 - arrowSize / 2;
        }
        arrowRelativeX = arrowX - tooltipX;
        arrowRelativeY = arrowY - tooltipY;
      } else {
        // For vertical positions (left/right), arrow position determines vertical placement
        if (alignment === 'center') {
          tooltipY = rect.top + (rect.height - tooltipHeight) / 2;
          arrowY = rect.top + rect.height / 2 - arrowSize / 2;
        } else if (alignment === 'start') {
          // Arrow at top side of target element
          tooltipY = rect.top - arrowInset;
          arrowY = rect.top + arrowInset;
        } else if (alignment === 'end') {
          // Arrow at bottom side of target element
          tooltipY = rect.bottom - tooltipHeight + arrowInset;
          arrowY = rect.bottom - arrowInset - arrowSize;
        } else {
          tooltipY = rect.top + (rect.height - tooltipHeight) / 2;
          arrowY = rect.top + rect.height / 2 - arrowSize / 2;
        }
        arrowRelativeX = arrowX - tooltipX;
        arrowRelativeY = arrowY - tooltipY;
      }

      // Clamp tooltip to viewport boundaries
      let clampedTooltipX = Math.max(padding, Math.min(tooltipX, window.innerWidth - tooltipWidth - padding));
      let clampedTooltipY = Math.max(padding, Math.min(tooltipY, window.innerHeight - tooltipHeight - padding));

      // Calculate final arrow position (arrow stays pointing to target element)
      let finalArrowX = arrowX;
      let finalArrowY = arrowY;

      // Check for overlap with the target element
      let overlaps = false;
      switch (position) {
        case 'left':
          overlaps = clampedTooltipX + tooltipWidth >= rect.left;
          break;
        case 'right':
          overlaps = clampedTooltipX <= rect.right;
          break;
        case 'top':
          overlaps = clampedTooltipY + tooltipHeight >= rect.top;
          break;
        case 'bottom':
          overlaps = clampedTooltipY <= rect.bottom;
          break;
      }

      // Apply styles
      tooltip.style.left = `${clampedTooltipX}px`;
      tooltip.style.top = `${clampedTooltipY}px`;
      tooltip.classList.add('active');

      arrow.style.left = `${finalArrowX}px`;
      arrow.style.top = `${finalArrowY}px`;
      arrow.style.transform = `rotate(${arrowRotation}deg)`;
      arrow.style.opacity = '1';

      // Highlight target element. Do not override absolute/fixed/sticky — inline `relative`
      // breaks bottom/right anchoring and hit targets (e.g. global chatbot FAB).
      const computedPos = window.getComputedStyle(targetElement).position;
      const isAlreadyPositioned =
        computedPos === 'absolute' ||
        computedPos === 'fixed' ||
        computedPos === 'sticky';
      if (!isAlreadyPositioned) {
        targetElement.style.position = 'relative';
      }
      targetElement.style.transition = 'box-shadow 0.3s ease';
      targetElement.style.boxShadow = '0 0 10px 2px rgba(59, 130, 246, 0.5)';
    }
  };

  useEffect(() => {
    if (!currentStepData) return;

    // Run first so parents can mount the step target (e.g. open a panel) before we query the DOM.
    onStepChange?.(currentStep);

    let cancelled = false;
    let retryTimeout = null;
    let scrollTimeout = null;
    const MAX_TARGET_RETRIES = 30;

    const cleanupListenersRef = { current: null };

    const runCleanup = () => {
      if (cleanupListenersRef.current) {
        cleanupListenersRef.current();
        cleanupListenersRef.current = null;
      }
    };

    const attach = (attempt) => {
      if (cancelled) return;

      const isCompletePage = currentStepData.completePage || false;
      const scrollFromTop = currentStepData.scrollFromTop || false;
      let targetElement = null;
      let scrollableParent;

      if (!isCompletePage) {
        targetElement = document.querySelector(currentStepData.selector);
        if (!targetElement) {
          if (attempt < MAX_TARGET_RETRIES) {
            retryTimeout = window.setTimeout(
              () => attach(attempt + 1),
              attempt === 0 ? 0 : 50,
            );
          } else {
            console.warn(`Element with selector ${currentStepData.selector} not found`);
          }
          return;
        }
        scrollableParent = findScrollableParent(targetElement);
      } else {
        scrollableParent = window;
      }

      scrollableParentRef.current = scrollableParent;

      runCleanup();

      // Scroll to the target or percentage
      if (scrollFromTop && currentStepData.scrollPercentage !== undefined) {
        const totalScrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
        const scrollPosition = (currentStepData.scrollPercentage / 100) * totalScrollableHeight;
        window.scrollTo({
          top: scrollPosition,
          behavior: 'smooth',
        });
      } else if (!isCompletePage) {
        scrollToTarget(targetElement);
      } else {
        const totalScrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
        const scrollPosition = (currentStepData.scrollPercentage / 100) * totalScrollableHeight;
        window.scrollTo({
          top: scrollPosition,
          behavior: 'smooth',
        });
      }

      scrollTimeout = setTimeout(() => {
        positionTooltip();
      }, 600);

      const debouncedPositionTooltip = debounce(positionTooltip, 100);

      const handleScroll = () => {
        debouncedPositionTooltip();
      };

      if (scrollableParent === window) {
        window.addEventListener('scroll', handleScroll);
      } else {
        scrollableParent.addEventListener('scroll', handleScroll);
      }
      window.addEventListener('resize', debouncedPositionTooltip);

      prevTargetRef.current = targetElement;

      cleanupListenersRef.current = () => {
        if (scrollTimeout != null) {
          clearTimeout(scrollTimeout);
          scrollTimeout = null;
        }
        window.removeEventListener('resize', debouncedPositionTooltip);
        window.removeEventListener('scroll', handleScroll);
        if (scrollableParent && scrollableParent !== window) {
          scrollableParent.removeEventListener('scroll', handleScroll);
        }
        if (prevTargetRef.current) {
          prevTargetRef.current.style.zIndex = '';
          prevTargetRef.current.style.boxShadow = '';
          prevTargetRef.current.style.position = '';
          prevTargetRef.current.style.transition = '';
        }
      };
    };

    attach(0);

    return () => {
      cancelled = true;
      if (retryTimeout != null) clearTimeout(retryTimeout);
      runCleanup();
    };
  }, [currentStep, currentStepData, onStepChange]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      restoreDocumentScroll();
      setIsVisible(false);
      onComplete?.();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    restoreDocumentScroll();
    setIsVisible(false);
    onComplete?.();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowRight') handleNext();
    if (e.key === 'ArrowLeft' && currentStep > 0) handlePrevious();
    if (e.key === 'Escape') handleSkip();
  };

  if (!isVisible || !currentStepData) return null;

  return (
    <div
      className="product-tour-overlay"
      style={overlayZIndex != null ? { zIndex: overlayZIndex } : undefined}
      role="dialog"
      aria-labelledby="tour-title"
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      <div ref={arrowRef} className="tour-arrow" aria-hidden="true">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2L22 12L12 22L2 12L12 2Z" fill="#3b82f6" stroke="#1e3a8a" strokeWidth="2" />
        </svg>
      </div>
      <div
        ref={tooltipRef}
        className={`tour-tooltip${useCustomScrollArea ? ' tour-tooltip--custom-scroll' : ''}`}
        role="region"
        aria-live="polite"
      >
        <h3 id="tour-title" className="tour-title">{currentStepData.title}</h3>
        {useCustomScrollArea ? (
          <CustomScrollArea
            outerClassName="product-tour-scroll-outer"
            scrollClassName="product-tour-scroll"
            trackPadding={12}
            thumbColor="var(--secondColor)"
            thumbHoverColor="color-mix(in srgb, var(--secondColor), #ffffff 22%)"
          >
            <p className="tour-description tour-description--in-scroll-area">
              {currentStepData.description}
            </p>
          </CustomScrollArea>
        ) : (
          <p className="tour-description">{currentStepData.description}</p>
        )}
        {/* <div className="tour-progress">
          Step {currentStep + 1} of {steps.length}
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
            ></div>
          </div>
        </div> */}
        <div className="tour-buttons">
          {currentStep > 0 && (
            <button
              className="tour-button"
              onClick={handlePrevious}
              aria-label="Go to previous step"
            >
              Previous
            </button>
          )}
          <button
            className="tour-button primary"
            onClick={handleNext}
            aria-label={currentStep === steps.length - 1 ? 'Finish tour' : 'Go to next step'}
          >
            {currentStep === steps.length - 1 ? 'Finish' : 'Next'}
          </button>
          <button
            className="tour-button skip"
            onClick={handleSkip}
            aria-label="Skip tour"
          >
            Skip Tour
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductTour;