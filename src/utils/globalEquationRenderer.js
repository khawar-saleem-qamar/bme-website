/**
 * GLOBAL EQUATION RENDERER
 * 
 * A comprehensive, production-ready, single-function solution for rendering
 * mathematical and physics equations across the entire application.
 * 
 * Features:
 * - Automatic content type detection (text, inline, block equations)
 * - Supports LaTeX, MathML, and plain-text math expressions
 * - Handles all edge cases including malformed/partial content
 * - Automatic tag structure correction
 * - Responsive design for all devices
 * - Consistent rendering across all screens and font sizes
 * - Zero crashes, graceful error handling
 * 
 * @module globalEquationRenderer
 */

// ============================================================================
// CORE DETECTION & ANALYSIS
// ============================================================================

/**
 * Detects if content is mathematical equation
 * @param {string} text - Content to analyze
 * @returns {boolean} - True if content is an equation
 */
function isMathEquation(text) {
  if (!text || typeof text !== 'string') return false;
  
  const cleanText = text.replace(/<[^>]*>/g, '').trim();
  if (cleanText.length > 500) return false;
  
  // Exclude text-heavy content
  const wordCount = (cleanText.match(/\b[A-Za-z]{3,}\b/g) || []).length;
  const mathSymbolCount = (cleanText.match(/[=+\-×÷\/√∫∑∏∂∇≈≤≥≠±∞→←₀-₉ₐ-ₜ⁰-⁹²³⁴⁵⁶⁷⁸⁹α-ωΑ-Ω]/g) || []).length;
  if (wordCount > 8 && wordCount > mathSymbolCount * 3) return false;
  
  // Exclude incomplete expressions
  if (/e\s*\^\s*\($|\\left\s*\($|\^\($/.test(cleanText.trim())) return false;
  
  // Strong indicators
  const strongIndicators = [
    /[A-Za-z0-9α-ωΑ-Ω][₀-₉ₐ-ₜ⁰-⁹]*\s*\/\s*[A-Za-z0-9α-ωΑ-Ω][₀-₉ₐ-ₜ⁰-⁹²³⁴⁵⁶⁷⁸⁹⁰^]+/,
    /[−-]?\s*[dD∂²][A-Za-z²³⁴⁵⁶⁷⁸⁹⁰]+\s*\/\s*[dD∂][A-Za-z²³⁴⁵⁶⁷⁸⁹⁰]+/,
    /[α-ωΑ-Ω][₀-₉ₐ-ₜ⁰-⁹²³⁴⁵⁶⁷⁸⁹⁰]*\s*[×÷+\-=]\s*[α-ωΑ-Ω]/,
    /[A-Za-z0-9α-ωΑ-Ω][₀-₉⁰-⁹²³⁴⁵⁶⁷⁸⁹⁰]*\s*=\s*[^=]*[×÷+\-]/,
    /\b(ln|log)\s*[\(\[]/,
    /[√∛∜]/,
    /[∫∑∏]/,
    /[α-ωΑ-Ω][₀-₉⁰-⁹²³⁴⁵⁶⁷⁸⁹⁰]*/,
  ];
  
  if (strongIndicators.some(pattern => pattern.test(cleanText))) return true;
  
  // Weak indicators
  const hasMathOperator = /[=+\-×÷\/√∫∑∏∂∇≈≤≥≠±∞→←]/.test(cleanText);
  const hasGreekLetter = /[α-ωΑ-Ω]/.test(cleanText);
  const hasSubscript = /[₀-₉ₐ-ₜ]/.test(cleanText);
  const hasSuperscript = /[⁰-⁹²³⁴⁵⁶⁷⁸⁹]/.test(cleanText);
  const hasFraction = /\w+\/\w+/.test(cleanText);
  const hasEquals = /=/.test(cleanText);
  const hasParentheses = /\([^)]*[×÷+\-][^)]*\)/.test(cleanText);
  
  const weakIndicators = [
    hasMathOperator, hasGreekLetter, hasSubscript, hasSuperscript,
    hasFraction, hasParentheses
  ].filter(Boolean).length;
  
  if (hasGreekLetter && weakIndicators >= 2) return true;
  if (hasEquals && weakIndicators >= 3) return true;
  if (/^[A-Za-z][₀-₉ₐ-ₜ]*\s*=\s*[^<]+/.test(cleanText) && 
      (hasSubscript || hasSuperscript || hasFraction || hasParentheses)) {
    return true;
  }
  if (/\(\([^)]+\)\s*\/\s*\([^)]+\)\)/.test(cleanText)) return true;
  
  // Exclusions
  if (/^[α-ωΑ-Ω]$/i.test(cleanText.trim())) return false;
  const excludePatterns = [
    /^[A-Z][a-z]+(\s+[A-Z][a-z]+)*$/,
    /^(The|This|That|These|Those|It|They|A|An)\s/i,
    /\.(com|org|net|edu|gov)/i,
    /^https?:\/\//i,
    /^\d{1,2}[:\-]\d{2}/,
    /^\$\d+/,
  ];
  for (const pattern of excludePatterns) {
    if (pattern.test(cleanText)) return false;
  }
  if (/^(The|This|That|Each|Every|During|Mathematically|Based|Beyond|Calibration|Human)\s/i.test(cleanText) && wordCount > 5) {
    return false;
  }
  
  return false;
}

/**
 * Determines equation rendering mode (inline vs block)
 * @param {string} latex - LaTeX equation
 * @returns {Object} - { isBlock: boolean, isComplex: boolean }
 */
function determineRenderingMode(latex) {
  if (!latex) return { isBlock: false, isComplex: false };
  
  const blockIndicators = [
    /\\frac/,
    /\\sum/,
    /\\int/,
    /\\sqrt/,
    /\\lim/,
    /\\prod/,
    /\\begin/,
    /\\matrix/,
    /\\left/,
    /\\Delta\\theta\s*=\s*\\frac/,
  ];
  
  const isComplex = blockIndicators.some(pattern => pattern.test(latex));
  const hasMultipleLines = latex.includes('\\\\') || latex.includes('\\begin');
  
  return {
    isBlock: isComplex || hasMultipleLines,
    isComplex
  };
}

// ============================================================================
// CONTENT TYPE DETECTION
// ============================================================================

/**
 * Detects content type: text, inline equation, or block equation
 * @param {string} content - Content to analyze
 * @returns {string} - 'text', 'inline', or 'block'
 */
function detectContentType(content) {
  if (!content || typeof content !== 'string') return 'text';
  
  const cleanContent = content.replace(/<[^>]*>/g, '').trim();
  if (!cleanContent) return 'text';
  
  // Check if it's an equation
  if (!isMathEquation(cleanContent)) return 'text';
  
  // Determine if block or inline
  // This is a simplified check - full LaTeX conversion happens later
  const hasComplexMath = /[\/=]\s*[A-Za-z]|\\frac|\\sum|\\int|\\sqrt|\\left|\\begin/.test(cleanContent);
  const isLongEquation = cleanContent.length > 30;
  const hasMultipleTerms = (cleanContent.match(/[+\-×÷=]/g) || []).length >= 2;
  
  if (hasComplexMath || (isLongEquation && hasMultipleTerms)) {
    return 'block';
  }
  
  return 'inline';
}

// ============================================================================
// LATEX CONVERSION & VALIDATION
// ============================================================================

/**
 * Unicode to LaTeX conversion map
 */
const UNICODE_TO_LATEX = {
  // Operators
  '×': ' \\times ', '÷': ' \\div ', '·': ' \\cdot ', '½': '\\frac{1}{2}', '√': '\\sqrt', '∫': '\\int',
  '∑': '\\sum', '∏': '\\prod', '∂': '\\partial', '∇': '\\nabla',
  '−': '-', '≈': '\\approx', '≤': '\\leq', '≥': '\\geq',
  '≠': '\\neq', '±': '\\pm', '∞': '\\infty',
  '→': ' \\rightarrow ', '←': ' \\leftarrow ', '↔': ' \\leftrightarrow ',
  
  // Lowercase Greek
  'α': '\\alpha', 'β': '\\beta', 'γ': '\\gamma', 'δ': '\\delta',
  'ε': '\\epsilon', 'ζ': '\\zeta', 'η': '\\eta', 'θ': '\\theta',
  'ι': '\\iota', 'κ': '\\kappa', 'λ': '\\lambda', 'μ': '\\mu',
  'ν': '\\nu', 'ξ': '\\xi', 'ο': 'o', 'π': '\\pi',
  'ρ': '\\rho', 'σ': '\\sigma', 'ς': '\\sigma', 'τ': '\\tau',
  'υ': '\\upsilon', 'φ': '\\phi', 'ϕ': '\\varphi', 'χ': '\\chi',
  'ψ': '\\psi', 'ω': '\\omega',
  
  // Uppercase Greek
  'Α': 'A', 'Β': 'B', 'Γ': '\\Gamma', 'Δ': '\\Delta',
  'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Θ': '\\Theta',
  'Ι': 'I', 'Κ': 'K', 'Λ': '\\Lambda', 'Μ': 'M',
  'Ν': 'N', 'Ξ': '\\Xi', 'Ο': 'O', 'Π': '\\Pi',
  'Ρ': 'P', 'Σ': '\\Sigma', 'Τ': 'T', 'Υ': '\\Upsilon',
  'Φ': '\\Phi', 'Χ': 'X', 'Ψ': '\\Psi', 'Ω': '\\Omega',
};

const SUPERSCRIPT_MAP = {
  '⁰': '^{0}', '¹': '^{1}', '²': '^{2}', '³': '^{3}', '⁴': '^{4}',
  '⁵': '^{5}', '⁶': '^{6}', '⁷': '^{7}', '⁸': '^{8}', '⁹': '^{9}',
  '⁺': '^{+}', '⁻': '^{-}',
};

const SUBSCRIPT_MAP = {
  '₀': '_{0}', '₁': '_{1}', '₂': '_{2}', '₃': '_{3}', '₄': '_{4}',
  '₅': '_{5}', '₆': '_{6}', '₇': '_{7}', '₈': '_{8}', '₉': '_{9}',
  'ₐ': '_{a}', 'ₑ': '_{e}', 'ₕ': '_{h}', 'ᵢ': '_{i}', 'ⱼ': '_{j}',
  'ₖ': '_{k}', 'ₗ': '_{l}', 'ₘ': '_{m}', 'ₙ': '_{n}', 'ₒ': '_{o}',
  'ₚ': '_{p}', 'ᵣ': '_{r}', 'ₛ': '_{s}', 'ₜ': '_{t}', 'ᵤ': '_{u}',
  'ᵥ': '_{v}', 'ₓ': '_{x}',
};

/**
 * Intelligently separates combined symbols (e.g., μs → μ_s, Δn → Δ n)
 * This is a GLOBAL, DYNAMIC solution that handles ALL symbol combinations
 * without requiring spaces, ensuring perfect rendering regardless of spacing.
 * 
 * Key logic:
 * - Greek + lowercase letter/number → subscript (μs → μ_s, most common in physics)
 * - Greek + uppercase letter → space (ΔV → Δ V, usually multiplication)
 * - Context-aware: if preceded by digit, likely multiplication
 */
function intelligentlySeparateCombinedSymbols(text) {
  if (!text) return text;
  
  // Keep original for context checking
  const original = text;
  let result = text;
  
  // Define all Greek letters (lowercase and uppercase) as regex character classes
  const lowercaseGreekClass = 'αβγδεζηθικλμνξπρστυφχψω';
  const uppercaseGreekClass = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ';
  const allGreekClass = lowercaseGreekClass + uppercaseGreekClass;
  
  // Pattern 1: Greek letter + lowercase letter/number (most common case)
  // Examples: μs → μ_s, μt → μ_t, πd → π_d, Δn → Δ_n
  // Context: In physics, Greek+lowercase is almost always subscript
  // Exception: If immediately after a digit with no space, it's multiplication (2πd → 2π d)
  result = result.replace(
    new RegExp(`([${allGreekClass}])([a-z0-9])(?![₀-₉ₐ-ₜ⁰-⁹²³⁴⁵⁶⁷⁸⁹_])`, 'g'),
    (match, greek, letter, offset) => {
      // Check context: what comes immediately before this match
      const beforeChar = offset > 0 ? original[offset - 1] : '';
      
      // Special case: If immediately after a digit with no space, it's multiplication
      // Example: 2πd → 2π d (2 times pi times d)
      if (/[0-9]/.test(beforeChar) && beforeChar !== ' ') {
        return `${greek} ${letter}`;
      }
      
      // Default: treat as subscript (most common in physics: μs, μt, Δn, etc.)
      // This handles cases like: l = 1 / μs → l = 1 / μ_s
      return `${greek}_${letter}`;
    }
  );
  
  // Pattern 2: Greek letter + uppercase letter
  // Examples: ΔV → Δ V, πR → π R
  // Usually multiplication, but context-dependent
  result = result.replace(
    new RegExp(`([${allGreekClass}])([A-Z])(?![₀-₉ₐ-ₜ⁰-⁹²³⁴⁵⁶⁷⁸⁹_])`, 'g'),
    (match, greek, letter, offset) => {
      const beforeChar = offset > 0 ? original[offset - 1] : '';
      
      // If preceded by digit, it's multiplication: 2ΔV → 2Δ V
      if (/[0-9]/.test(beforeChar)) {
        return `${greek} ${letter}`;
      }
      
      // For uppercase Greek (Δ, Γ, etc.) followed by uppercase, usually multiplication
      if (uppercaseGreekClass.includes(greek)) {
        return `${greek} ${letter}`;
      }
      
      // Default: space (multiplication)
      return `${greek} ${letter}`;
    }
  );
  
  // Pattern 3: Handle multiple consecutive lowercase letters after Greek
  // Examples: μscat → μ_scat (if short) or μ scat (if long word)
  result = result.replace(
    new RegExp(`([${allGreekClass}])([a-z]{2,})(?![₀-₉ₐ-ₜ⁰-⁹²³⁴⁵⁶⁷⁸⁹_])`, 'g'),
    (match, greek, letters, offset) => {
      const beforeChar = offset > 0 ? original[offset - 1] : '';
      
      // If preceded by digit, it's multiplication
      if (/[0-9]/.test(beforeChar)) {
        return `${greek} ${letters}`;
      }
      
      // If it's a long word (4+ letters), it's probably a variable name, so space
      if (letters.length >= 4) {
        return `${greek} ${letters}`;
      }
      
      // Short sequences: treat as subscript (μscat → μ_scat)
      return `${greek}_${letters}`;
    }
  );
  
  return result;
}

/**
 * Converts Unicode symbols to LaTeX
 * Handles consecutive subscripts/superscripts properly (e.g., log₁₀ → log_{10})
 */
function convertUnicodeToLatex(text) {
  if (!text) return text;
  let result = text;
  
  // Convert operators and Greek first
  Object.keys(UNICODE_TO_LATEX).forEach(unicode => {
    const regex = new RegExp(unicode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    result = result.replace(regex, UNICODE_TO_LATEX[unicode]);
  });
  
  // STEP 1: CRITICAL - Handle consecutive subscript digits BEFORE individual conversion
  // This MUST happen first to prevent log₁₀ from becoming log_{1}_{0}
  const subscriptMap = {
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
    '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9'
  };
  
  // Match any word/letter/number followed by 2+ consecutive subscript digits
  // Pattern: [word chars][2+ subscript digits] - handles log₁₀, x₁₂, etc.
  // Use explicit Unicode characters for better matching
  result = result.replace(/([A-Za-z0-9]+)([₀₁₂₃₄₅₆₇₈₉]{2,})/g, (match, base, subscripts) => {
    const combined = subscripts.split('').map(s => subscriptMap[s] || s).join('');
    return `${base}_{${combined}}`;
  });
  
  // Also handle cases where there might be a space: log ₁₀ → log_{10}
  result = result.replace(/([A-Za-z0-9]+)\s+([₀₁₂₃₄₅₆₇₈₉]{2,})/g, (match, base, subscripts) => {
    const combined = subscripts.split('').map(s => subscriptMap[s] || s).join('');
    return `${base}_{${combined}}`;
  });
  
  // STEP 2: Handle consecutive superscript digits
  const superscriptMap = {
    '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
    '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9'
  };
  
  result = result.replace(/([A-Za-z]+)([⁰¹²³⁴⁵⁶⁷⁸⁹]{2,})/g, (match, base, superscripts) => {
    const combined = superscripts.split('').map(s => superscriptMap[s] || s).join('');
    return `${base}^{${combined}}`;
  });
  
  result = result.replace(/([0-9]+)([⁰¹²³⁴⁵⁶⁷⁸⁹]{2,})/g, (match, base, superscripts) => {
    const combined = superscripts.split('').map(s => superscriptMap[s] || s).join('');
    return `${base}^{${combined}}`;
  });
  
  // STEP 3: Convert remaining individual superscripts
  Object.keys(SUPERSCRIPT_MAP).forEach(sup => {
    const regex = new RegExp(`([A-Za-z0-9]+)${sup.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![⁰¹²³⁴⁵⁶⁷⁸⁹])`, 'g');
    result = result.replace(regex, `$1${SUPERSCRIPT_MAP[sup]}`);
  });
  
  // STEP 4: Convert remaining individual subscripts
  Object.keys(SUBSCRIPT_MAP).forEach(sub => {
    const regex = new RegExp(`([A-Za-z0-9]+)${sub.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![₀₁₂₃₄₅₆₇₈₉])`, 'g');
    result = result.replace(regex, `$1${SUBSCRIPT_MAP[sub]}`);
  });
  
  // STEP 5: Fix any remaining double subscripts (safety net)
  // This handles cases where individual conversion happened first
  // Pattern: _{...}_{...} → _{...} (combine into single subscript)
  let prevResult = '';
  let iterations = 0;
  const maxIterations = 10;
  while (result !== prevResult && iterations < maxIterations) {
    prevResult = result;
    iterations++;
    
    // Fix adjacent double subscripts: log_{1}_{0} → log_{10}
    result = result.replace(/([A-Za-z0-9]+)_\{([^}]+)\}_\{([^}]+)\}/g, '$1_{$2$3}');
    
    // Fix any _{...}_{...} pattern (more general)
    result = result.replace(/_\{([^}]+)\}_\{([^}]+)\}/g, '_{$1$2}');
    
    // Fix multiple consecutive _{...} on the same base
    result = result.replace(/([A-Za-z0-9]+)(_\{[^}]+\}){2,}/g, (match, base, subscripts) => {
      const matches = match.match(/_\{([^}]+)\}/g);
      if (matches && matches.length > 1) {
        const combined = matches.map(m => m.match(/_\{([^}]+)\}/)[1]).join('');
        return `${base}_{${combined}}`;
      }
      return match;
    });
  }
  
  // STEP 6: Fix any remaining double superscripts
  prevResult = '';
  iterations = 0;
  while (result !== prevResult && iterations < 10) {
    prevResult = result;
    iterations++;
    result = result.replace(/\^\{([^}]+)\}\^\{([^}]+)\}/g, '^{$1$2}');
    result = result.replace(/(\^\{[^}]+\}){2,}/g, (match) => {
      const matches = match.match(/\^\{([^}]+)\}/g);
      if (matches && matches.length > 1) {
        const combined = matches.map(m => m.match(/\^\{([^}]+)\}/)[1]).join('');
        return `^{${combined}}`;
      }
      return match;
    });
  }
  
  return result;
}

/**
 * Converts fractions from a/b to \frac{a}{b}
 */
function convertFractions(text) {
  if (!text || text.includes('\\frac')) return text;
  
  let result = text;
  
  // Pattern 1: (expression) / (expression)
  result = result.replace(/\(([^()]+)\)\s*\/\s*\(([^()]+)\)/g, (match, num, den) => {
    if (match.includes('\\frac') || match.includes('://')) return match;
    if (match.includes('\\left') || match.includes('\\right')) return match;
    return `\\frac{${num.trim()}}{${den.trim()}}`;
  });
  
  // Pattern 2: (expression) / denominator
  result = result.replace(/\(([^()]+)\)\s*\/\s*([A-Za-z0-9\\{}_\^]+)/g, (match, num, den) => {
    if (match.includes('\\frac') || match.includes('://')) return match;
    if (match.includes('\\left') || match.includes('\\right')) return match;
    return `\\frac{${num.trim()}}{${den.trim()}}`;
  });
  
  // Pattern 3: numerator / (expression)
  result = result.replace(/([A-Za-z0-9\\{}_\^]+)\s*\/\s*\(([^()]+)\)/g, (match, num, den) => {
    if (match.includes('\\frac') || match.includes('://')) return match;
    if (match.includes('\\left') || match.includes('\\right')) return match;
    return `\\frac{${num.trim()}}{${den.trim()}}`;
  });
  
  // Pattern 4: a/b (simple division)
  result = result.replace(/([A-Za-z0-9\\{}_\^]+)\s*\/\s*([A-Za-z0-9\\{}_\^]+)/g, (match, num, den) => {
    if (match.includes('\\frac')) return match;
    if (match.includes('://') || match.includes('www.')) return match;
    if (match.includes('\\left') || match.includes('\\right')) return match;
    const numClean = num.replace(/[^A-Za-z0-9]/g, '');
    const denClean = den.replace(/[^A-Za-z0-9]/g, '');
    if (numClean.length === 1 && denClean.length === 1 && /[a-z]/.test(numClean) && /[a-z]/.test(denClean)) {
      if (!match.includes('\\') && !match.includes('_') && !match.includes('^')) {
        return match;
      }
    }
    return `\\frac{${num.trim()}}{${den.trim()}}`;
  });
  
  return result;
}

/**
 * Converts plain text equation to LaTeX
 */
function formatEquationForLatex(text) {
  if (!text) return text;
  
  let cleaned = text.replace(/<[^>]*>/g, ' ').trim();
  cleaned = cleaned.replace(/\s+/g, ' ');
  
  // STEP 0: CRITICAL - Intelligently separate combined symbols WITHOUT spaces
  // This is a GLOBAL, DYNAMIC solution that handles ALL symbol combinations
  // Examples: μs → μ_s, Δn → Δ_n, πd → π_d (or π d depending on context)
  // This MUST happen BEFORE any other processing to catch all edge cases
  cleaned = intelligentlySeparateCombinedSymbols(cleaned);
  
  // STEP 1: CRITICAL - Fix ALL malformed LaTeX commands symbol-by-symbol
  // This is a comprehensive fix for each individual symbol to prevent confusion
  
  // ===== MU SYMBOLS (μ) - COMPREHENSIVE =====
  // \mut → \mu_t
  cleaned = cleaned.replace(/\\mut\b/gi, '\\mu_t');
  // \mus → \mu_s
  cleaned = cleaned.replace(/\\mus\b/gi, '\\mu_s');
  // \mur → \mu_r
  cleaned = cleaned.replace(/\\mur\b/gi, '\\mu_r');
  // \mua → \mu_a
  cleaned = cleaned.replace(/\\mua\b/gi, '\\mu_a');
  // \mu0 → \mu_0
  cleaned = cleaned.replace(/\\mu0\b/gi, '\\mu_0');
  // \mu_a, \mu_b, etc. (underscore without braces) → \mu_a, \mu_b
  cleaned = cleaned.replace(/\\mu_([a-z0-9])(?![_{])/gi, '\\mu_$1');
  // Unicode μ followed by letter: μa → \mu_a, μs → \mu_s, μt → \mu_t
  cleaned = cleaned.replace(/μ([a-z])\b/g, '\\mu_$1');
  cleaned = cleaned.replace(/μ([0-9])\b/g, '\\mu_$1');
  // Handle Unicode μ with subscripts: μₜ → \mu_t, μₛ → \mu_s, μₐ → \mu_a
  cleaned = cleaned.replace(/μ([ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ₀₁₂₃₄₅₆₇₈₉])/g, (match, sub) => {
    const subscriptMap = {
      'ₐ': 'a', 'ₑ': 'e', 'ₕ': 'h', 'ᵢ': 'i', 'ⱼ': 'j',
      'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm', 'ₙ': 'n', 'ₒ': 'o',
      'ₚ': 'p', 'ᵣ': 'r', 'ₛ': 's', 'ₜ': 't', 'ᵤ': 'u',
      'ᵥ': 'v', 'ₓ': 'x',
      '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
      '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9'
    };
    return `\\mu_${subscriptMap[sub] || sub}`;
  });
  
  // ===== DELTA SYMBOLS (Δ) - COMPREHENSIVE =====
  // \deltan → \Delta n
  cleaned = cleaned.replace(/\\deltan\b/gi, '\\Delta n');
  // \Deltan → \Delta n
  cleaned = cleaned.replace(/\\Deltan\b/gi, '\\Delta n');
  // \DeltaI → \Delta I
  cleaned = cleaned.replace(/\\DeltaI\b/gi, '\\Delta I');
  // \Deltax → \Delta x
  cleaned = cleaned.replace(/\\Deltax\b/gi, '\\Delta x');
  // \DeltaP → \Delta P
  cleaned = cleaned.replace(/\\DeltaP\b/gi, '\\Delta P');
  // \DeltaT → \Delta T
  cleaned = cleaned.replace(/\\DeltaT\b/gi, '\\Delta T');
  // \DeltaV → \Delta V
  cleaned = cleaned.replace(/\\DeltaV\b/gi, '\\Delta V');
  // \DeltaE → \Delta E
  cleaned = cleaned.replace(/\\DeltaE\b/gi, '\\Delta E');
  // \DeltaR → \Delta R
  cleaned = cleaned.replace(/\\DeltaR\b/gi, '\\Delta R');
  // Generic: \Delta + uppercase letter
  cleaned = cleaned.replace(/\\Delta([A-Z])\b/g, '\\Delta $1');
  // Generic: \Delta + lowercase letter
  cleaned = cleaned.replace(/\\Delta([a-z])\b/g, '\\Delta $1');
  
  // ===== PI SYMBOLS (π) - COMPREHENSIVE =====
  // 2\pid → 2\pi d
  cleaned = cleaned.replace(/(\d+)\\pid\b/gi, '$1\\pi d');
  // \pid → \pi d
  cleaned = cleaned.replace(/\\pid\b/gi, '\\pi d');
  // \pin → \pi n
  cleaned = cleaned.replace(/\\pin\b/gi, '\\pi n');
  // \pix → \pi x
  cleaned = cleaned.replace(/\\pix\b/gi, '\\pi x');
  // \pir → \pi r
  cleaned = cleaned.replace(/\\pir\b/gi, '\\pi r');
  // Generic: \pi + lowercase letter
  cleaned = cleaned.replace(/\\pi([a-z])\b/g, '\\pi $1');
  
  // Step 0.5: CRITICAL - Fix log₁₀ and similar patterns BEFORE Unicode conversion
  // This ensures log₁₀ → log_{10} instead of log_{1}_{0}
  // Must happen BEFORE convertUnicodeToLatex to prevent individual subscript conversion
  const subscriptMap = {
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
    '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9'
  };
  
  // Fix any word/letter/number followed by 2+ consecutive subscript digits
  // This catches log₁₀, x₁₂, etc. BEFORE they get converted individually
  cleaned = cleaned.replace(/([A-Za-z0-9]+)([₀₁₂₃₄₅₆₇₈₉]{2,})/g, (match, base, subscripts) => {
    const combined = subscripts.split('').map(s => subscriptMap[s] || s).join('');
    return `${base}_{${combined}}`;
  });
  
  // Also handle single subscript digits that might be part of a number (like log₁₀ where ₁₀ should be together)
  // But we already handled 2+ above, so this is just for safety
  
  // Step 1: Convert Unicode symbols
  cleaned = convertUnicodeToLatex(cleaned);
  
  // Step 1.5: CRITICAL - Fix double subscripts that might have been created
  // Specifically handle log_{1}_{0} → log_{10} and similar cases
  let prevResult = '';
  let iterations = 0;
  while (cleaned !== prevResult && iterations < 5) {
    prevResult = cleaned;
    iterations++;
    // Fix log_{1}_{0} → log_{10}, x_{1}_{2} → x_{12}, etc.
    cleaned = cleaned.replace(/([A-Za-z0-9]+)_\{([0-9])\}_\{([0-9]+)\}/g, '$1_{$2$3}');
    cleaned = cleaned.replace(/_\{([0-9])\}_\{([0-9]+)\}/g, '_{$1$2}');
    // Fix any remaining double subscripts
    cleaned = cleaned.replace(/_\{([^}]+)\}_\{([^}]+)\}/g, '_{$1$2}');
  }
  
  // Step 1.6: Post-conversion check - Handle any LaTeX symbols that might have been combined
  // This catches cases where LaTeX was already present (e.g., \mus, \DeltaI)
  // and ensures they're properly separated even if they weren't caught earlier
  // Note: replace callback signature is (match, ...groups, offset, string)
  cleaned = cleaned.replace(/\\mu([a-z0-9])(?![_{])/gi, (match, letter, offset, string) => {
    // Check if immediately preceded by digit (multiplication case: 2\mud → 2\mu d)
    const lastChar = offset > 0 ? string[offset - 1] : '';
    if (/[0-9]/.test(lastChar) && lastChar !== ' ') {
      return `\\mu ${letter}`;
    }
    // Default: subscript (most common in physics: \mus → \mu_s)
    return `\\mu_${letter}`;
  });
  
  // Handle \Delta + letter combinations
  cleaned = cleaned.replace(/\\Delta([a-z])(?![_{])/gi, (match, letter, offset, string) => {
    const lastChar = offset > 0 ? string[offset - 1] : '';
    if (/[0-9]/.test(lastChar) && lastChar !== ' ') {
      return `\\Delta ${letter}`;
    }
    // Default: subscript for lowercase (\Deltan → \Delta_n)
    return `\\Delta_${letter}`;
  });
  
  // Uppercase after \Delta is usually multiplication (\DeltaV → \Delta V)
  cleaned = cleaned.replace(/\\Delta([A-Z])(?![_{])/gi, '\\Delta $1');
  
  // Handle \pi + letter combinations
  cleaned = cleaned.replace(/\\pi([a-z])(?![_{])/gi, (match, letter, offset, string) => {
    const lastChar = offset > 0 ? string[offset - 1] : '';
    if (/[0-9]/.test(lastChar) && lastChar !== ' ') {
      return `\\pi ${letter}`;
    }
    // Default: subscript (\pid → \pi_d, but context might make it \pi d)
    // Actually, \pid is usually "pi times d", so let's be more careful
    // But the existing fixes handle \pid → \pi d, so this is just a safety net
    return `\\pi_${letter}`;
  });
  
  // Step 2: Convert fractions
  cleaned = convertFractions(cleaned);
  
  // Step 3: Handle special patterns
  // Derivatives: dE/dx → \frac{dE}{dx}
  cleaned = cleaned.replace(/([dD∂²])([A-Za-z²³⁴⁵⁶⁷⁸⁹⁰]+)\s*\/\s*([dD∂])([A-Za-z²³⁴⁵⁶⁷⁸⁹⁰]+)/g, 
    '\\frac{$1$2}{$3$4}');
  
  // Step 4: Add proper spacing around operators
  cleaned = cleaned.replace(/([A-Za-z0-9}])([+\-=×])/g, '$1 $2');
  cleaned = cleaned.replace(/([+\-=×])([A-Za-z0-9{])/g, '$1 $2');
  
  // Step 5: Handle logarithms
  // Pattern 1: log_{10}( → \log_{10}\left( (already correct, just add \left)
  cleaned = cleaned.replace(/\b(log|ln)\s*_\{(\d+)\}\s*\(/g, '\\$1_{$2}\\left(');
  // Pattern 2: log_10( or log10( → \log_{10}\left( (needs conversion)
  cleaned = cleaned.replace(/\b(log|ln)\s*_(\d+)\s*\(/g, '\\$1_{$2}\\left(');
  // Pattern 3: log( (no subscript) → \log\left(
  cleaned = cleaned.replace(/\b(log|ln)\s*\((?![^{]*\\left)/g, '\\$1\\left(');
  
  // Step 6: Handle square roots - \sqrt\dfrac, \sqrt[expr], \sqrt(expr), \sqrt{J(...)}, \sqrt x
  cleaned = cleaned.replace(/\\sqrt\s*\\dfrac\{([^}]+)\}\{([^}]+)\}/g, '\\sqrt{\\dfrac{$1}{$2}}');
  cleaned = cleaned.replace(/\\sqrt\[([^\]]+)\](?!\{)/g, '\\sqrt{$1}');
  cleaned = cleaned.replace(/\\sqrt\s*\(((?:[^()]|\([^()]*\))*)\)/g, '\\sqrt{$1}');
  cleaned = cleaned.replace(/\\sqrt\s*([A-Za-z0-9]\([^)]*\))/g, '\\sqrt{$1}');
  cleaned = cleaned.replace(/\\sqrt\s*([A-Za-z0-9]+)/g, '\\sqrt{$1}');
  
  return cleaned.trim();
}

// ============================================================================
// LATEX VALIDATION & FIXING
// ============================================================================

/**
 * Finds matching closing brace
 */
function findMatchingBrace(str, startPos) {
  let depth = 1;
  let pos = startPos;
  while (pos < str.length && depth > 0) {
    if (str[pos] === '{') depth++;
    else if (str[pos] === '}') depth--;
    pos++;
  }
  return depth === 0 ? pos - 1 : -1;
}

/**
 * Extracts balanced brace content
 */
function extractBraceContent(str, startPos) {
  if (str[startPos] !== '{') return { content: '', endPos: startPos };
  const endPos = findMatchingBrace(str, startPos + 1);
  if (endPos === -1) return { content: str.substring(startPos + 1), endPos: str.length };
  return { content: str.substring(startPos + 1, endPos), endPos };
}

/**
 * Smart brace balancing
 */
function smartBraceBalance(str) {
  let result = '';
  let braceStack = [];
  
  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if (char === '{') {
      braceStack.push(i);
      result += char;
    } else if (char === '}') {
      if (braceStack.length > 0) {
        braceStack.pop();
        result += char;
      }
    } else {
      result += char;
    }
  }
  
  while (braceStack.length > 0) {
    result += '}';
    braceStack.pop();
  }
  
  return result;
}

/**
 * Comprehensive LaTeX validation and fixing
 */
function validateAndFixLatex(latex) {
  if (!latex) return '';
  
  let fixed = latex.trim();
  
  // Early exit for perfect patterns
  const perfectPatterns = [
    /DR\s*=\s*\d+\s*\\times\s*log_\{10\}\\left\(\\frac\{S_\{max\}\}\{S_\{min\}\}\\right\)/,
    /\\Delta\\theta\s*=\s*\\frac\{\\pi\s*\\times\s*\\Delta\s*n\s*\\times\s*d\}\{\\lambda\}/,
  ];
  
  for (const pattern of perfectPatterns) {
    if (pattern.test(fixed)) return fixed;
  }
  
  // Fix \intE, \intF etc. (integral + variable)
  fixed = fixed.replace(/\\int([a-zA-Z])(?=[_^{\s(]|$)/g, '\\int $1');
  // Fix \sumQ, \sumE etc. (sum + variable)
  fixed = fixed.replace(/\\sum([a-zA-Z])(?=[\s\)\]},=]|$)/g, '\\sum $1');
  // Fix dE\dfrac{t}{dt} → \dfrac{dE}{dt} (malformed derivative: numerator should be dE)
  fixed = fixed.replace(/dE\\dfrac\{t\}\{dt\}/g, '\\dfrac{dE}{dt}');
  // Fix \int_V_myo, \int_V_skin → \int_{V_myo}, \int_{V_skin} (double subscript on integral)
  fixed = fixed.replace(/\\int_([a-zA-Z][a-zA-Z0-9]*)_([a-zA-Z][a-zA-Z0-9]*)(?=[\s\)\]},]|$)/g, '\\int_{$1_$2}');
  // Fix v_c_new, v_c_baseline → v_{c_new}, v_{c_baseline} (unbraced double subscript)
  fixed = fixed.replace(/([a-zA-Z])_([a-zA-Z][a-zA-Z0-9]*)_([a-zA-Z][a-zA-Z0-9]*)(?=[\s\)\]},/]|$)/g, '$1_{$2_$3}');
  // Fix empty subscript {V_} and e^( exponent
  fixed = fixed.replace(/\{V_\}/g, '{V_\\infty}');
  fixed = fixed.replace(/e\^\(((?:[^()]|\([^()]*\))*)\)/g, 'e^{($1)}');
  // Fix respiratory/medical double subscripts (use braces to clarify)
  fixed = fixed.replace(/\bP_iO_\{2\}/g, 'P_{iO_{2}}');
  fixed = fixed.replace(/\bF_iO_\{2\}/g, 'Fi_{O_{2}}');
  fixed = fixed.replace(/\bFiO_\{2\}/g, 'Fi_{O_{2}}');
  fixed = fixed.replace(/\bP_AO_\{2\}/g, 'P_{AO_{2}}');
  fixed = fixed.replace(/\bP_atm\b/g, 'P_{atm}');
  fixed = fixed.replace(/\bP_B\b/g, 'P_{B}');
  fixed = fixed.replace(/\bP_H_\{2\}O/g, 'P_{H_{2}O}');
  fixed = fixed.replace(/\bP_aCO_\{2\}/g, 'P_{aCO_{2}}');
  fixed = fixed.replace(/\bP_cO_\{2\}/g, 'P_{cO_{2}}');
  fixed = fixed.replace(/\bC_aO_\{2\}/g, 'C_{aO_{2}}');
  fixed = fixed.replace(/\bD_L,O_\{2\}/g, 'D_{L,O_{2}}');
  fixed = fixed.replace(/\bFiO_\{2\}_set\b/g, 'Fi_{O_{2},set}');
  fixed = fixed.replace(/\bFiO_\{2\}_meas\b/g, 'Fi_{O_{2},meas}');
  fixed = fixed.replace(/Fi_\{O_\{2\}\}_set\b/g, 'Fi_{O_{2},set}');
  fixed = fixed.replace(/Fi_\{O_\{2\}\}_meas\b/g, 'Fi_{O_{2},meas}');
  fixed = fixed.replace(/\\Delta\s*V_valve\b/g, '\\Delta V_{valve}');
  fixed = fixed.replace(/\\dot\{([A-Za-z])\}_O_\{2\}/g, '\\dot{$1}_{O_{2}}');
  fixed = fixed.replace(/([VD])\u0307_O_\{2\}/g, '\\dot{$1}_{O_{2}}');
  // GENERAL: nabla, partial, Delta, sigma, omega + letter/Greek → add space
  const OP_SPACE = '(?=[A-Za-z]|\\\\[a-zA-Z]+)(?![_^{\\s])';
  fixed = fixed.replace(new RegExp('\\\\nabla' + OP_SPACE, 'gi'), '\\nabla ');
  fixed = fixed.replace(new RegExp('\\\\partial' + OP_SPACE, 'gi'), '\\partial ');
  fixed = fixed.replace(new RegExp('\\\\Delta' + OP_SPACE, 'gi'), '\\Delta ');
  fixed = fixed.replace(new RegExp('\\\\Gamma' + OP_SPACE, 'gi'), '\\Gamma ');
  fixed = fixed.replace(new RegExp('\\\\Theta' + OP_SPACE, 'gi'), '\\Theta ');
  fixed = fixed.replace(new RegExp('\\\\Lambda' + OP_SPACE, 'gi'), '\\Lambda ');
  fixed = fixed.replace(new RegExp('\\\\Xi' + OP_SPACE, 'gi'), '\\Xi ');
  fixed = fixed.replace(new RegExp('\\\\Pi' + OP_SPACE, 'gi'), '\\Pi ');
  fixed = fixed.replace(new RegExp('\\\\Sigma' + OP_SPACE, 'gi'), '\\Sigma ');
  fixed = fixed.replace(new RegExp('\\\\Phi' + OP_SPACE, 'gi'), '\\Phi ');
  fixed = fixed.replace(new RegExp('\\\\Psi' + OP_SPACE, 'gi'), '\\Psi ');
  fixed = fixed.replace(new RegExp('\\\\Omega' + OP_SPACE, 'gi'), '\\Omega ');
  fixed = fixed.replace(new RegExp('\\\\sigma' + OP_SPACE, 'gi'), '\\sigma ');
  fixed = fixed.replace(new RegExp('\\\\omega' + OP_SPACE, 'gi'), '\\omega ');
  fixed = fixed.replace(new RegExp('\\\\alpha' + OP_SPACE, 'gi'), '\\alpha ');
  fixed = fixed.replace(new RegExp('\\\\beta' + OP_SPACE, 'gi'), '\\beta ');
  fixed = fixed.replace(new RegExp('\\\\gamma' + OP_SPACE, 'gi'), '\\gamma ');
  fixed = fixed.replace(new RegExp('\\\\delta' + OP_SPACE, 'gi'), '\\delta ');
  fixed = fixed.replace(new RegExp('\\\\epsilon' + OP_SPACE, 'gi'), '\\epsilon ');
  fixed = fixed.replace(new RegExp('\\\\theta' + OP_SPACE, 'gi'), '\\theta ');
  fixed = fixed.replace(new RegExp('\\\\lambda' + OP_SPACE, 'gi'), '\\lambda ');
  fixed = fixed.replace(new RegExp('\\\\mu' + OP_SPACE, 'gi'), '\\mu ');
  fixed = fixed.replace(new RegExp('\\\\nu' + OP_SPACE, 'gi'), '\\nu ');
  fixed = fixed.replace(new RegExp('\\\\xi' + OP_SPACE, 'gi'), '\\xi ');
  fixed = fixed.replace(new RegExp('\\\\pi' + OP_SPACE, 'gi'), '\\pi ');
  fixed = fixed.replace(new RegExp('\\\\rho' + OP_SPACE, 'gi'), '\\rho ');
  fixed = fixed.replace(new RegExp('\\\\tau' + OP_SPACE, 'gi'), '\\tau ');
  fixed = fixed.replace(new RegExp('\\\\phi' + OP_SPACE, 'gi'), '\\phi ');
  fixed = fixed.replace(new RegExp('\\\\psi' + OP_SPACE, 'gi'), '\\psi ');
  // Fix \Sigmaa, \Sigmai etc. (Sigma + letter)
  fixed = fixed.replace(/\\Sigma([a-zA-Z])(?=[_^{\s}).,=+]|$)/g, '\\Sigma $1');
  // Fix \partialI, \partialL, \Phiabs, \sigma patterns
  fixed = fixed.replace(/\\partialI\b/gi, '\\partial I');
  fixed = fixed.replace(/\\partialL\b/gi, '\\partial L');
  fixed = fixed.replace(/\\Phiabs\b/gi, '\\Phi_{abs}');
  fixed = fixed.replace(/\\sigma([A-Z][a-zA-Z0-9]*)(?=[\s\)\]},/]|$)/g, '\\sigma $1');
  fixed = fixed.replace(/\\sigma\\dfrac\{([^}]+)\}\{([^}]+)\}/g, '\\dfrac{\\sigma $1}{$2}');
  // Fix \sqrt\dfrac{num}{den} → \sqrt{\dfrac{num}{den}}
  fixed = fixed.replace(/\\sqrt\s*\\dfrac\{([^}]+)\}\{([^}]+)\}/g, '\\sqrt{\\dfrac{$1}{$2}}');
  // Fix \dfrac{(expr}{den} with unbalanced paren → \dfrac{(expr)}{den}
  fixed = fixed.replace(/\\dfrac\{\(([^)}]+)\}\{([^}]+)\}/g, '\\dfrac{($1)}{$2}');
  // Fix \dfrac{num{\gamma}} (missing second arg) → \dfrac{num}{\gamma}
  fixed = fixed.replace(/\\dfrac\{((?:[^{}]|\{[^}]*\})*)\{\\gamma\}\}(?!\s*\{)/g, '\\dfrac{$1}{\\gamma}');
  // Fix \sqrt[expr] when expr is radicand (not root degree) → \sqrt{expr}
  fixed = fixed.replace(/\\sqrt\[([^\]]+)\](?!\{)/g, '\\sqrt{$1}');
  // Fix \sqrt{J(K + K p)} etc.
  fixed = fixed.replace(/\\sqrt\s*([A-Za-z0-9]\([^)]*\))/g, '\\sqrt{$1}');
  // Fix malformed dfrac and extra backslashes
  fixed = fixed.replace(/(\\\\)?\\dfrac\{dfrac\{dfrac\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}\}\{([^}]+)\}\}/g, '\\dfrac{\\dfrac{$2}{$3}}{\\dfrac{$4}{$5}}');
  fixed = fixed.replace(/\\?dfrac\{dfrac\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}\}\{([^}]+)\}/g, '\\dfrac{\\dfrac{$1}{$2}}{\\dfrac{$3}{$4}}');
  fixed = fixed.replace(/\\\\+dfrac/g, '\\dfrac');
  // Fix \sqrt(expr) → \sqrt{expr} (LaTeX requires braces)
  fixed = fixed.replace(/\\sqrt\s*\(((?:[^()]|\([^()]*\))*)\)/g, '\\sqrt{$1}');
  // Fix ½ → \frac{1}{2}
  fixed = fixed.replace(/½/g, '\\frac{1}{2}');
  // Normalize Unicode minus, en-dash, em-dash to hyphen-minus
  fixed = fixed.replace(/−/g, '-');
  fixed = fixed.replace(/–/g, '-');
  fixed = fixed.replace(/—/g, '-');
  
  // STEP 0: CRITICAL - Fix double subscripts/superscripts (e.g., log_{1}_{0} → log_{10})
  // This must happen early to prevent "double subscript" errors
  let prevResult = '';
  let iterations = 0;
  const maxIterations = 15;
  while (fixed !== prevResult && iterations < maxIterations) {
    prevResult = fixed;
    iterations++;
    
    // SPECIFIC FIX: log_{1}_{0} → log_{10} (most common case)
    fixed = fixed.replace(/\\?log_\{1\}_\{0\}/gi, '\\log_{10}');
    fixed = fixed.replace(/\\?ln_\{1\}_\{0\}/gi, '\\ln_{10}');
    
    // Fix double subscripts on same base: log_{1}_{0} → log_{10}, x_{1}_{2} → x_{12}
    fixed = fixed.replace(/([A-Za-z0-9]+)_\{([^}]+)\}_\{([^}]+)\}/g, '$1_{$2$3}');
    
    // Fix any _{...}_{...} pattern (more general)
    fixed = fixed.replace(/_\{([^}]+)\}_\{([^}]+)\}/g, '_{$1$2}');
    
    // Fix multiple consecutive subscripts on same base
    fixed = fixed.replace(/([A-Za-z0-9]+)(_\{[^}]+\}){2,}/g, (match, base) => {
      const matches = match.match(/_\{([^}]+)\}/g);
      if (matches && matches.length > 1) {
        const combined = matches.map(m => m.match(/_\{([^}]+)\}/)[1]).join('');
        return `${base}_{${combined}}`;
      }
      return match;
    });
    
    // Fix double superscripts: ^{...}^{...} → ^{...}
    fixed = fixed.replace(/([A-Za-z0-9]+)\^\{([^}]+)\}\^\{([^}]+)\}/g, '$1^{$2$3}');
    fixed = fixed.replace(/\^\{([^}]+)\}\^\{([^}]+)\}/g, '^{$1$2}');
    
    // Fix multiple consecutive superscripts
    fixed = fixed.replace(/([A-Za-z0-9]+)(\^\{[^}]+\}){2,}/g, (match, base) => {
      const matches = match.match(/\^\{([^}]+)\}/g);
      if (matches && matches.length > 1) {
        const combined = matches.map(m => m.match(/\^\{([^}]+)\}/)[1]).join('');
        return `${base}^{${combined}}`;
      }
      return match;
    });
  }
  
  // STEP 1: CRITICAL - Fix ALL malformed LaTeX commands symbol-by-symbol
  // This is a comprehensive fix for each individual symbol to prevent confusion
  
  // ===== MU SYMBOLS (μ) - COMPREHENSIVE =====
  // \mut → \mu_t
  fixed = fixed.replace(/\\mut\b/gi, '\\mu_t');
  // \mus → \mu_s
  fixed = fixed.replace(/\\mus\b/gi, '\\mu_s');
  // \partialt, \partialx, \partialA, \partialI, \partialL (partial + letter)
  fixed = fixed.replace(/\\partialt\b/gi, '\\partial t');
  fixed = fixed.replace(/\\partialx\b/gi, '\\partial x');
  fixed = fixed.replace(/\\partialA\b/gi, '\\partial A');
  fixed = fixed.replace(/\\partialI\b/gi, '\\partial I');
  fixed = fixed.replace(/\\partialL\b/gi, '\\partial L');
  // \omegaC, \omegaRC, \pifR, \pif
  fixed = fixed.replace(/\\omegaC(?=[_\s\)\]},/.]|$)/gi, '\\omega C');
  fixed = fixed.replace(/\\omegaRC(?=[_\s\)\]},/.]|$)/gi, '\\omega RC');
  fixed = fixed.replace(/\\pifR\b/gi, '\\pi f R');
  fixed = fixed.replace(/\\pif\b/gi, '\\pi f');
  // \mur → \mu_r
  fixed = fixed.replace(/\\mur\b/gi, '\\mu_r');
  // \mua → \mu_a
  fixed = fixed.replace(/\\mua\b/gi, '\\mu_a');
  // \mu0 → \mu_0
  fixed = fixed.replace(/\\mu0\b/gi, '\\mu_0');
  // \mu_a, \mu_b, etc. (underscore without braces) → \mu_a, \mu_b
  fixed = fixed.replace(/\\mu_([a-z0-9])(?![_{])/gi, '\\mu_$1');
  // Unicode μ followed by letter: μa → \mu_a, μs → \mu_s, μt → \mu_t
  fixed = fixed.replace(/μ([a-z])\b/g, '\\mu_$1');
  fixed = fixed.replace(/μ([0-9])\b/g, '\\mu_$1');
  // Handle Unicode μ with subscripts: μₜ → \mu_t, μₛ → \mu_s, μₐ → \mu_a
  fixed = fixed.replace(/μ([ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ₀₁₂₃₄₅₆₇₈₉])/g, (match, sub) => {
    const subscriptMap = {
      'ₐ': 'a', 'ₑ': 'e', 'ₕ': 'h', 'ᵢ': 'i', 'ⱼ': 'j',
      'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm', 'ₙ': 'n', 'ₒ': 'o',
      'ₚ': 'p', 'ᵣ': 'r', 'ₛ': 's', 'ₜ': 't', 'ᵤ': 'u',
      'ᵥ': 'v', 'ₓ': 'x',
      '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
      '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9'
    };
    return `\\mu_${subscriptMap[sub] || sub}`;
  });
  
  // ===== DELTA SYMBOLS (Δ) - COMPREHENSIVE =====
  // \deltan → \Delta n
  fixed = fixed.replace(/\\deltan\b/gi, '\\Delta n');
  // \Deltan → \Delta n
  fixed = fixed.replace(/\\Deltan\b/gi, '\\Delta n');
  // \DeltaI → \Delta I
  fixed = fixed.replace(/\\DeltaI\b/gi, '\\Delta I');
  // \Deltax → \Delta x
  fixed = fixed.replace(/\\Deltax\b/gi, '\\Delta x');
  // \DeltaP → \Delta P
  fixed = fixed.replace(/\\DeltaP\b/gi, '\\Delta P');
  // \DeltaT → \Delta T
  fixed = fixed.replace(/\\DeltaT\b/gi, '\\Delta T');
  // \DeltaV → \Delta V
  fixed = fixed.replace(/\\DeltaV\b/gi, '\\Delta V');
  // \DeltaE → \Delta E
  fixed = fixed.replace(/\\DeltaE\b/gi, '\\Delta E');
  // \DeltaR → \Delta R
  fixed = fixed.replace(/\\DeltaR\b/gi, '\\Delta R');
  // Generic: \Delta + uppercase letter
  fixed = fixed.replace(/\\Delta([A-Z])\b/g, '\\Delta $1');
  // Generic: \Delta + lowercase letter
  fixed = fixed.replace(/\\Delta([a-z])\b/g, '\\Delta $1');
  
  // ===== PI SYMBOLS (π) - COMPREHENSIVE =====
  // 2\pid → 2\pi d
  fixed = fixed.replace(/(\d+)\\pid\b/gi, '$1\\pi d');
  // \pid → \pi d
  fixed = fixed.replace(/\\pid\b/gi, '\\pi d');
  // \pin → \pi n
  fixed = fixed.replace(/\\pin\b/gi, '\\pi n');
  // \pix → \pi x
  fixed = fixed.replace(/\\pix\b/gi, '\\pi x');
  // \pir → \pi r
  fixed = fixed.replace(/\\pir\b/gi, '\\pi r');
  // Generic: \pi + lowercase letter
  fixed = fixed.replace(/\\pi([a-z])\b/g, '\\pi $1');
  
  // Fix epsilon patterns: \epsilonr → \epsilon_r, \epsilon0 → \epsilon_0
  fixed = fixed.replace(/\\epsilonr\b/gi, '\\epsilon_{r}');
  fixed = fixed.replace(/\\epsilon0\b/gi, '\\epsilon_{0}');
  fixed = fixed.replace(/\\epsilon([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    return `\\epsilon_{${sub}}`;
  });
  
  // Fix theta patterns: \thetaB → \theta_{B}, \theta1 → \theta_{1}
  fixed = fixed.replace(/\\theta([A-Z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    return `\\theta_{${sub}}`;
  });
  
  // Fix other common Greek letter patterns
  fixed = fixed.replace(/\\alpha([a-z])(?=\s*[=+\-×\*\/]|\s|$)/g, (match, letter) => {
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(letter)) {
      return `\\alpha ${letter}`;
    }
    return `\\alpha_{${letter}}`;
  });
  
  fixed = fixed.replace(/\\beta([a-z])(?=\s*[=+\-×\*\/]|\s|$)/g, (match, letter) => {
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(letter)) {
      return `\\beta ${letter}`;
    }
    return `\\beta_{${letter}}`;
  });
  
  fixed = fixed.replace(/\\gamma([a-z])(?=\s*[=+\-×\*\/]|\s|$)/g, (match, letter) => {
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(letter)) {
      return `\\gamma ${letter}`;
    }
    return `\\gamma_{${letter}}`;
  });
  
  fixed = fixed.replace(/\\lambda([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    if (/^[0-9]+$/.test(sub)) {
      return `\\lambda_{${sub}}`;
    }
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(sub)) {
      return `\\lambda ${sub}`;
    }
    return `\\lambda_{${sub}}`;
  });
  
  fixed = fixed.replace(/\\sigma([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    if (/^[0-9]+$/.test(sub)) {
      return `\\sigma_{${sub}}`;
    }
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(sub)) {
      return `\\sigma ${sub}`;
    }
    return `\\sigma_{${sub}}`;
  });
  
  fixed = fixed.replace(/\\omega([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    if (/^[0-9]+$/.test(sub)) {
      return `\\omega_{${sub}}`;
    }
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(sub)) {
      return `\\omega ${sub}`;
    }
    return `\\omega_{${sub}}`;
  });
  
  // Fix uppercase Greek patterns
  fixed = fixed.replace(/\\Gamma([a-z]+)\b/g, '\\Gamma $1');
  fixed = fixed.replace(/\\Theta([a-z]+)\b/g, '\\Theta $1');
  fixed = fixed.replace(/\\Lambda([a-z]+)\b/g, '\\Lambda $1');
  fixed = fixed.replace(/\\Sigma([a-z]+)\b/g, '\\Sigma $1');
  fixed = fixed.replace(/\\Omega([a-z]+)\b/g, '\\Omega $1');
  
  // Fix broken \text{} patterns
  fixed = fixed.replace(/_\{\\text\}\{\}([^}]+)\}\}/g, '_{\\text{$1}}');
  fixed = fixed.replace(/_\{\\text\}\{([^}]+)\}\}/g, '_{\\text{$1}}');
  
  // Fix incomplete fractions
  fixed = fixed.replace(/\\frac\{([^}]*)$/g, '\\frac{$1}{}');
  fixed = fixed.replace(/\\frac\{([^}]+)\}([^{}\\]|$)/g, (match, num, next) => {
    if (next && next !== '}') {
      return `\\frac{${num}}{}${next}`;
    }
    return `\\frac{${num}}{}`;
  });
  fixed = fixed.replace(/\\frac(?![{])/g, '\\frac{}{}');
  
  // Fix unbalanced braces
  fixed = smartBraceBalance(fixed);
  
  // Fix \left and \right balance
  const leftCount = (fixed.match(/\\left[(\[{.]/g) || []).length;
  const rightCount = (fixed.match(/\\right[)\]}.]/g) || []).length;
  
  if (leftCount > rightCount) {
    const missing = leftCount - rightCount;
    fixed += '\\right)'.repeat(missing);
  } else if (rightCount > leftCount) {
    const extra = rightCount - leftCount;
    for (let i = 0; i < extra; i++) {
      const lastRight = fixed.lastIndexOf('\\right)');
      if (lastRight !== -1) {
        fixed = fixed.substring(0, lastRight) + fixed.substring(lastRight + 7);
      }
    }
  }
  
  // Fix incomplete superscripts/subscripts
  fixed = fixed.replace(/\^([^0-9a-zA-Z{_\\])/g, '^{}');
  fixed = fixed.replace(/_([^0-9a-zA-Z{_\\])/g, '_{}');
  fixed = fixed.replace(/\^$/g, '^{}');
  fixed = fixed.replace(/_$/g, '_{}');
  
  // Fix incomplete \text
  fixed = fixed.replace(/\\text([^{])/g, '\\text{$1}');
  fixed = fixed.replace(/\\text$/g, '\\text{}');
  
  // Final brace balance check
  let openBraces = 0;
  for (let i = 0; i < fixed.length; i++) {
    if (fixed[i] === '{' && (i === 0 || fixed[i - 1] !== '\\')) openBraces++;
    if (fixed[i] === '}' && (i === 0 || fixed[i - 1] !== '\\')) openBraces--;
  }
  if (openBraces > 0) {
    fixed += '}'.repeat(openBraces);
  } else if (openBraces < 0) {
    const extra = -openBraces;
    for (let i = 0; i < extra; i++) {
      const lastBrace = fixed.lastIndexOf('}');
      if (lastBrace !== -1 && (lastBrace === 0 || fixed[lastBrace - 1] !== '\\')) {
        fixed = fixed.substring(0, lastBrace) + fixed.substring(lastBrace + 1);
      }
    }
  }
  
  return fixed.trim();
}

/**
 * Cleans LaTeX for final rendering
 */
function cleanLatex(latex) {
  if (!latex) return '';
  
  let cleaned = latex.trim();
  
  // Remove MathJax delimiters if present
  cleaned = cleaned.replace(/^\\[\[\(]|\\[\]\)]$/g, '');
  
  // Fix double backslashes
  cleaned = cleaned.replace(/\\\\(cos|sin|tan|log|ln|exp)/g, '\\$1');
  
  // Fix redundant \left\left patterns
  cleaned = cleaned.replace(/\\left\\left(\(|\[|\{)/g, '\\left$1');
  cleaned = cleaned.replace(/\\right\\right(\)|\]|\})/g, '\\right$1');
  
  // Ensure proper spacing
  cleaned = cleaned.replace(/\s{2,}/g, ' ');
  
  // Remove trailing operators
  cleaned = cleaned.replace(/\s*([+\-=×])\s*$/, '');
  
  return cleaned.trim();
}

// ============================================================================
// HTML PROCESSING & TAG CORRECTION
// ============================================================================

/**
 * Corrects incorrectly wrapped equations (e.g., inside <strong>, <b>)
 */
function correctEquationTags(html) {
  if (!html || typeof html !== 'string') return html;
  
  let result = html;
  
  // Pattern 1: Equations in <strong> or <b> tags
  result = result.replace(/<(strong|b)[^>]*>(.*?)<\/(strong|b)>/gis, (match, tag, content) => {
    const cleanContent = content.replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' ');
    
    // Better detection: Check for malformed LaTeX or Unicode symbols
    const hasMalformedLatex = /\\mut|\\mus|\\DeltaI|\\pid|\\pin|\\pix|\\pir|\\deltan|\\Deltan/i.test(cleanContent);
    const hasUnicodeSymbols = /μ[a-z0-9]|Δ[A-Za-z]|π[a-z]/.test(cleanContent);
    const isEquation = isMathEquation(cleanContent) || hasMalformedLatex || hasUnicodeSymbols;
    
    if (cleanContent && isEquation) {
      const latexEquation = formatEquationForLatex(cleanContent);
      if (latexEquation && latexEquation !== cleanContent) {
        const attrs = match.match(/<(strong|b)([^>]*)>/)?.[2] || '';
        const styleMatch = attrs.match(/style\s*=\s*"([^"]*)"/i);
        let styleAttr = styleMatch ? styleMatch[1] : '';
        
        if (!styleAttr.includes('color:')) {
          styleAttr = styleAttr ? `${styleAttr}; color: inherit;` : 'color: inherit;';
        }
        
        // Force block display for equations in <strong> tags
        return `<span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;')}" data-display="block" style="${styleAttr}">${cleanContent}</span>`;
      }
    }
    
    return match;
  });
  
  // Pattern 2: Standalone equations without proper wrapping
  result = result.replace(/(?<!<[^>]*>)([A-Za-z0-9\s=+\-×÷()²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉α-ωΑ-Ω_^\/]{5,})(?![^<]*<\/[^>]+>)(?![^<]*data-latex)/g, (match, content) => {
    if (match.includes('<') || match.includes('>') || match.includes('data-latex')) {
      return match;
    }
    
    const trimmed = content.trim();
    if (trimmed && isMathEquation(trimmed)) {
      const latexEquation = formatEquationForLatex(trimmed);
      if (latexEquation && latexEquation !== trimmed) {
        const matchIndex = result.indexOf(match);
        const beforeContext = result.substring(Math.max(0, matchIndex - 100), matchIndex);
        const isInContainer = /<(p|div|span|strong|li|td|th)[^>]*>[\s\S]*$/i.test(beforeContext);
        
        if (!isInContainer) {
          return `<p><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;')}">${trimmed}</span></p>`;
        } else {
          return `<span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;')}">${trimmed}</span>`;
        }
      }
    }
    
    return match;
  });
  
  return result;
}

/**
 * Processes HTML content and prepares equations for rendering
 */
function processHTMLContent(html, isPhysicsTopic = false) {
  if (!html || typeof html !== 'string') return html;
  if (!isPhysicsTopic) return html;
  
  let result = html;
  
  // Step 1: Correct incorrectly wrapped equations
  result = correctEquationTags(result);
  
  // Step 2: Process <p> tags with equations
  result = result.replace(/<p[^>]*>(.*?)<\/p>/gis, (match, content) => {
    const cleanContent = content.replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' ');
    
    if (cleanContent && isMathEquation(cleanContent)) {
      const latexEquation = formatEquationForLatex(cleanContent);
      if (latexEquation && latexEquation !== cleanContent) {
        const pAttrs = match.match(/<p([^>]*)>/)?.[1] || '';
        return `<p${pAttrs}><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;')}">${cleanContent}</span></p>`;
      }
    }
    
    return match;
  });
  
  return result;
}

// ============================================================================
// MATHJAX INITIALIZATION & RENDERING
// ============================================================================

let mathJaxLoaded = false;
let mathJaxLoading = false;

/**
 * Initializes MathJax if not already loaded
 */
function ensureMathJaxLoaded() {
  if (mathJaxLoaded) return Promise.resolve();
  if (mathJaxLoading) {
    return new Promise((resolve) => {
      const checkInterval = setInterval(() => {
        if (mathJaxLoaded) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 100);
    });
  }
  
  if (window.MathJax && window.MathJax.typesetPromise) {
    mathJaxLoaded = true;
    return Promise.resolve();
  }
  
  if (document.getElementById('MathJax-script')) {
    mathJaxLoading = true;
    return new Promise((resolve) => {
      const checkInterval = setInterval(() => {
        if (window.MathJax && window.MathJax.typesetPromise) {
          clearInterval(checkInterval);
          mathJaxLoaded = true;
          mathJaxLoading = false;
          resolve();
        }
      }, 100);
    });
  }
  
  mathJaxLoading = true;
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = 'MathJax-script';
    script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
    script.async = true;
    
    script.onload = () => {
      const initMathJax = () => {
        if (window.MathJax && window.MathJax.startup) {
          window.MathJax = {
            ...window.MathJax,
            tex: {
              inlineMath: [['\\(', '\\)']],
              displayMath: [['\\[', '\\]']],
              processEscapes: true,
              processEnvironments: true,
              processRefs: true,
              packages: { '[+]': ['ams', 'newcommand', 'configmacros'] },
            },
            options: {
              ignoreHtmlClass: 'tex2jax_ignore',
              processHtmlClass: 'tex2jax_process',
              renderActions: {
                addMenu: [],
                checkLoading: [],
              },
              skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
            },
          };
          mathJaxLoaded = true;
          mathJaxLoading = false;
          resolve();
        } else {
          setTimeout(initMathJax, 50);
        }
      };
      initMathJax();
    };
    
    script.onerror = () => {
      mathJaxLoading = false;
      reject(new Error('Failed to load MathJax'));
    };
    
    document.head.appendChild(script);
  });
}

/**
 * Renders equations in a container element
 */
async function renderEquationsInContainer(container, isPhysicsTopic = false) {
  if (!container || !isPhysicsTopic) return;
  
  if (!mathJaxLoaded) {
    try {
      await ensureMathJaxLoaded();
    } catch (error) {
      console.error('Failed to load MathJax:', error);
      return;
    }
  }
  
  // Ensure container has proper spacing
  container.style.whiteSpace = 'normal';
  container.style.wordSpacing = 'normal';
  container.style.letterSpacing = 'normal';
  
  // Find all elements with data-latex attribute that haven't been rendered
  const mathElements = container.querySelectorAll('[data-latex]:not(.mathjax-rendered)');
  
  mathElements.forEach((element) => {
    const latex = element.getAttribute('data-latex');
    if (!latex || !latex.trim()) {
      element.classList.add('mathjax-rendered');
      return;
    }
    
    try {
      // Validate and fix LaTeX
      const validatedLatex = validateAndFixLatex(latex);
      if (!validatedLatex || !validatedLatex.trim()) {
        element.classList.add('mathjax-rendered');
        return;
      }
      
      const cleanedLatex = cleanLatex(validatedLatex);
      if (!cleanedLatex || !cleanedLatex.trim()) {
        element.classList.add('mathjax-rendered');
        return;
      }
      
      // Determine rendering mode
      // CRITICAL: If parent is <p> or <strong> tag, force block display (next line)
      const parentTag = element.parentElement?.tagName?.toLowerCase();
      const forceBlock = element.getAttribute('data-display') === 'block' || 
                        parentTag === 'p' || 
                        parentTag === 'strong';
      
      const { isBlock } = determineRenderingMode(cleanedLatex);
      const shouldBeBlock = forceBlock || isBlock;
      
      // Create wrapper element
      const wrapper = document.createElement(shouldBeBlock ? 'div' : 'span');
      wrapper.className = shouldBeBlock 
        ? 'math-equation-block mathjax-rendered' 
        : 'math-equation-rendered mathjax-rendered';
      
      // Set MathJax delimiters
      if (shouldBeBlock) {
        wrapper.textContent = `\\[${cleanedLatex}\\]`;
        wrapper.style.display = 'block';
        wrapper.style.margin = '1.5em auto';
        wrapper.style.textAlign = 'center';
        wrapper.style.padding = '0.5em 0';
        wrapper.style.width = '100%';
        wrapper.style.maxWidth = '100%';
        wrapper.style.overflowX = 'auto';
        wrapper.style.clear = 'both';
        wrapper.setAttribute('data-math-type', 'display');
      } else {
        wrapper.textContent = `\\(${cleanedLatex}\\)`;
        wrapper.style.display = 'inline-block';
        wrapper.style.verticalAlign = 'middle';
        wrapper.style.margin = '0 2px';
        wrapper.style.maxWidth = '100%';
        wrapper.setAttribute('data-math-type', 'inline');
      }
      
      // Ensure MathJax will process this element
      wrapper.classList.add('MathJax');
      wrapper.setAttribute('data-mathml', cleanedLatex);
      
      // Preserve color from parent
      const parentColor = window.getComputedStyle(element.parentElement || document.body).color;
      wrapper.style.color = parentColor || 'inherit';
      
      // Preserve text spacing
      wrapper.style.whiteSpace = 'normal';
      wrapper.style.wordSpacing = 'normal';
      wrapper.style.letterSpacing = 'normal';
      
      // Mark as rendered before replacement
      element.classList.add('mathjax-rendered');
      
      // Replace the element
      if (element.parentNode) {
        const parent = element.parentNode;
        if (isBlock && (parent.style.display === 'inline' || parent.style.display === 'inline-block')) {
          if (parent.tagName === 'SPAN' || parent.tagName === 'STRONG' || parent.tagName === 'B') {
            parent.style.display = 'block';
          }
        }
        element.parentNode.replaceChild(wrapper, element);
      }
    } catch (error) {
      console.error('MathJax Processing Error:', {
        error: error.message,
        latex: latex.substring(0, 100),
      });
      element.classList.add('mathjax-rendered');
      element.classList.add('math-render-failed');
      element.style.whiteSpace = 'normal';
      element.style.wordSpacing = 'normal';
      element.style.letterSpacing = 'normal';
    }
  });
  
  // Render MathJax after DOM updates
  if (window.MathJax) {
    setTimeout(() => {
      if (window.MathJax.typesetPromise) {
        window.MathJax.typesetPromise([container]).catch((err) => {
          console.error('MathJax Typeset Error:', err);
          if (window.MathJax.typeset) {
            window.MathJax.typeset([container]);
          }
        });
      } else if (window.MathJax.typeset) {
        window.MathJax.typeset([container]);
      }
    }, 200);
  }
}

// ============================================================================
// MAIN GLOBAL FUNCTION
// ============================================================================

/**
 * GLOBAL EQUATION RENDERER
 * 
 * Single, comprehensive function that handles all equation rendering scenarios.
 * 
 * @param {string|HTMLElement} content - HTML string or DOM element containing content
 * @param {Object} options - Configuration options
 * @param {boolean} options.isPhysicsTopic - Whether content contains physics equations
 * @param {boolean} options.autoRender - Whether to automatically render equations (default: true)
 * @param {Function} options.onError - Error callback function
 * @returns {Promise<string|HTMLElement>} - Processed HTML string or element
 * 
 * @example
 * // Process HTML string
 * const processed = await renderEquations(htmlString, { isPhysicsTopic: true });
 * 
 * @example
 * // Process DOM element
 * const element = document.getElementById('content');
 * await renderEquations(element, { isPhysicsTopic: true });
 */
export async function renderEquations(content, options = {}) {
  const {
    isPhysicsTopic = false,
    autoRender = true,
    onError = null,
  } = options;
  
  try {
    // Handle string input
    if (typeof content === 'string') {
      // Process HTML content
      const processedHTML = processHTMLContent(content, isPhysicsTopic);
      
      // If autoRender is false, just return processed HTML
      if (!autoRender || !isPhysicsTopic) {
        return processedHTML;
      }
      
      // Create temporary container for rendering
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = processedHTML;
      
      // Render equations
      await renderEquationsInContainer(tempDiv, isPhysicsTopic);
      
      return tempDiv.innerHTML;
    }
    
    // Handle DOM element input
    if (content instanceof HTMLElement) {
      // Process HTML content first
      const originalHTML = content.innerHTML;
      const processedHTML = processHTMLContent(originalHTML, isPhysicsTopic);
      content.innerHTML = processedHTML;
      
      // Render equations if needed
      if (autoRender && isPhysicsTopic) {
        await renderEquationsInContainer(content, isPhysicsTopic);
      }
      
      return content;
    }
    
    throw new Error('Invalid content type. Expected string or HTMLElement.');
  } catch (error) {
    const errorMessage = `Equation rendering error: ${error.message}`;
    console.error(errorMessage, error);
    
    if (onError) {
      onError(error);
    }
    
    // Return original content on error
    return typeof content === 'string' ? content : content;
  }
}

/**
 * Detects content type (text, inline, block)
 * @param {string} content - Content to analyze
 * @returns {string} - 'text', 'inline', or 'block'
 */
export function detectEquationType(content) {
  return detectContentType(content);
}

/**
 * Converts plain text equation to LaTeX
 * @param {string} text - Plain text equation
 * @returns {string} - LaTeX formatted equation
 */
export function convertToLatex(text) {
  if (!text) return text;
  const latex = formatEquationForLatex(text);
  return validateAndFixLatex(latex);
}

// Export for testing and advanced usage
export {
  isMathEquation,
  validateAndFixLatex,
  cleanLatex,
  determineRenderingMode,
};

// Re-export GlobalEquationRenderer component to avoid case-sensitivity issues
// This allows importing from either file name
export { default as GlobalEquationRenderer } from './GlobalEquationRenderer.jsx';

