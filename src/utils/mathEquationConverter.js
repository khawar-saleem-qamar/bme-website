/**
 * Advanced Math Equation Converter - Intelligent Pattern Recognition
 * Extracts, analyzes, and converts math equations to LaTeX format
 * Preserves all non-mathematical text exactly as-is
 */

/**
 * Comprehensive equation pattern detection
 * Returns true if text contains mathematical equations
 */
export function isMathEquation(text) {
  if (!text || typeof text !== 'string') return false;
  
  // Remove HTML tags for detection
  const cleanText = text.replace(/<[^>]*>/g, '').trim();
  
  // Must be reasonably short (equations are usually concise)
  if (cleanText.length > 500) return false;
  
  // EXCLUDE text-heavy content that contains too many words (sentences with equations mixed in)
  // If content has more words than math symbols, it's likely prose with math, not a pure equation
  const wordCount = (cleanText.match(/\b[A-Za-z]{3,}\b/g) || []).length;
  const mathSymbolCount = (cleanText.match(/[=+\-×÷\/√∫∑∏∂∇≈≤≥≠±∞→←₀-₉ₐ-ₜ⁰-⁹²³⁴⁵⁶⁷⁸⁹α-ωΑ-Ω]/g) || []).length;
  // If there are many more words than math symbols (like 5+ words to 1-2 symbols), it's prose
  if (wordCount > 8 && wordCount > mathSymbolCount * 3) return false;
  
  // EXCLUDE incomplete expressions - if it ends with incomplete structures, don't treat as equation
  if (/e\s*\^\s*\($|\\left\s*\($|\^\($/.test(cleanText.trim())) return false;
  
  // STRONG INDICATORS: These patterns strongly suggest mathematical content
  const strongIndicators = [
    // Fractions with superscripts/subscripts
    /[A-Za-z0-9α-ωΑ-Ω][₀-₉ₐ-ₜ⁰-⁹]*\s*\/\s*[A-Za-z0-9α-ωΑ-Ω][₀-₉ₐ-ₜ⁰-⁹²³⁴⁵⁶⁷⁸⁹⁰^]+/,
    // Derivatives: dE/dx, ∂E/∂x, d²y/dx²
    /[−-]?\s*[dD∂²][A-Za-z²³⁴⁵⁶⁷⁸⁹⁰]+\s*\/\s*[dD∂][A-Za-z²³⁴⁵⁶⁷⁸⁹⁰]+/,
    // Complex expressions with operators and Greek
    /[α-ωΑ-Ω][₀-₉ₐ-ₜ⁰-⁹²³⁴⁵⁶⁷⁸⁹⁰]*\s*[×÷+\-=]\s*[α-ωΑ-Ω]/,
    // Equations with equals and multiple terms
    /[A-Za-z0-9α-ωΑ-Ω][₀-₉⁰-⁹²³⁴⁵⁶⁷⁸⁹⁰]*\s*=\s*[^=]*[×÷+\-]/,
    // Logarithms: ln(), log()
    /\b(ln|log)\s*[\(\[]/,
    // Square roots
    /[√∛∜]/,
    // Integrals and sums
    /[∫∑∏]/,
    // Greek letters in mathematical context
    /[α-ωΑ-Ω][₀-₉⁰-⁹²³⁴⁵⁶⁷⁸⁹⁰]*/,
    // CRITICAL: Malformed LaTeX commands (these indicate math content)
    /\\mut\b|\\mus\b|\\mur\b|\\mu0\b|\\deltan\b|\\Deltan\b|\\epsilonr\b|\\epsilon0\b|\\theta[A-Z0-9]+\b/i,
    // Unicode mu followed by letter/number (μa, μs, μt, μ0, etc.)
    /μ[a-z0-9]\b/,
  ];
  
  // Check for strong indicators
  const hasStrongIndicator = strongIndicators.some(pattern => pattern.test(cleanText));
  if (hasStrongIndicator) return true;
  
  // WEAK INDICATORS: Need multiple to confirm
  const hasMathOperator = /[=+\-×÷\/√∫∑∏∂∇≈≤≥≠±∞→←]/.test(cleanText);
  const hasGreekLetter = /[α-ωΑ-Ω]/.test(cleanText);
  const hasSubscript = /[₀-₉ₐ-ₜ]/.test(cleanText);
  const hasSuperscript = /[⁰-⁹²³⁴⁵⁶⁷⁸⁹]/.test(cleanText);
  const hasFraction = /\w+\/\w+/.test(cleanText);
  const hasEquals = /=/.test(cleanText);
  const hasParentheses = /\([^)]*[×÷+\-][^)]*\)/.test(cleanText);
  
  // Count weak indicators
  const weakIndicators = [
    hasMathOperator,
    hasGreekLetter,
    hasSubscript,
    hasSuperscript,
    hasFraction,
    hasParentheses,
  ].filter(Boolean).length;
  
  // Greek letter + any other indicator = likely math
  if (hasGreekLetter && weakIndicators >= 2) return true;
  
  // Equals sign + multiple indicators = likely equation
  if (hasEquals && weakIndicators >= 3) return true;
  
  // CRITICAL: Variable = expression pattern (very common in physics)
  // Examples: R = ..., v = ..., E = ..., etc.
  if (/^[A-Za-z][₀-₉ₐ-ₜ]*\s*=\s*[^<]+/.test(cleanText) && (hasSubscript || hasSuperscript || hasFraction || hasParentheses)) {
    return true;
  }
  
  // Pattern with double parentheses and division (Fresnel's equation pattern)
  if (/\(\([^)]+\)\s*\/\s*\([^)]+\)\)/.test(cleanText)) {
    return true;
  }
  
  // Exclude single Greek letters or simple text
  if (/^[α-ωΑ-Ω]$/i.test(cleanText.trim())) return false;
  
  // Exclude common non-equation patterns
  const excludePatterns = [
    /^[A-Z][a-z]+(\s+[A-Z][a-z]+)*$/,  // Just words
    /^(The|This|That|These|Those|It|They|A|An)\s/i,  // Sentences starting with common words
    /\.(com|org|net|edu|gov)/i,  // URLs
    /^https?:\/\//i,  // URLs
    /^\d{1,2}[:\-]\d{2}/,  // Time
    /^\$\d+/,  // Currency
  ];
  
  for (const pattern of excludePatterns) {
    if (pattern.test(cleanText)) return false;
  }
  
  // EXCLUDE: Text that starts with common sentence starters and has many words
  // Pattern like "The optical geometry follows..." should not be treated as equation
  if (/^(The|This|That|Each|Every|During|Mathematically|Based|Beyond|Calibration|Human)\s/i.test(cleanText) && wordCount > 5) {
    return false;
  }
  
  // EXCLUDE: Content that has multiple capital words at start (sentence-like)
  // Like "T_{\text{he}} optical geometry follows..." 
  if (/^[A-Z]_{\\text\{[^}]+\}}[a-z]+\s+[A-Z]/.test(cleanText) && wordCount > 4) {
    return false;
  }
  
  return false;
}

/**
 * Analyze equation type and return metadata
 */
function analyzeEquationType(text) {
  const types = [];
  
  if (/[dD∂].*\/.*[dD∂]/.test(text)) types.push('derivative');
  if (/[∫]/.test(text)) types.push('integral');
  if (/\w+\/\w+/.test(text)) types.push('fraction');
  if (/[α-ωΑ-Ω]/.test(text)) types.push('greek');
  if (/[₀-₉ₐ-ₜ]/.test(text)) types.push('subscript');
  if (/[⁰-⁹²³⁴⁵⁶⁷⁸⁹]/.test(text)) types.push('superscript');
  if (/\b(ln|log|sin|cos|tan|exp)\b/.test(text)) types.push('function');
  if (/[∑∏]/.test(text)) types.push('summation');
  if (/[√∛∜]/.test(text)) types.push('root');
  if (/[×].*[×]|[+].*[+]/.test(text)) types.push('polynomial');
  
  return {
    types,
    isComplex: types.length >= 2 || types.includes('derivative') || types.includes('integral'),
    needsDisplayMode: types.includes('fraction') || types.includes('derivative') || types.includes('integral'),
  };
}

/**
 * Comprehensive Unicode to LaTeX converter
 */
function convertUnicodeToLatex(text) {
  if (!text) return text;
  
  const unicodeMap = {
    // Math operators
    '×': ' \\times ',
    '÷': ' \\div ',
    '√': '\\sqrt',
    '∫': '\\int',
    '∑': '\\sum',
    '∏': '\\prod',
    '∂': '\\partial',
    '∇': '\\nabla',
    '−': '-',
    '≈': '\\approx',
    '≤': '\\leq',
    '≥': '\\geq',
    '≠': '\\neq',
    '±': '\\pm',
    '∞': '\\infty',
    '→': ' \\rightarrow ',
    '←': ' \\leftarrow ',
    '↔': ' \\leftrightarrow ',
    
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
  
  let result = text;
  Object.keys(unicodeMap).forEach(unicode => {
    const regex = new RegExp(unicode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    result = result.replace(regex, unicodeMap[unicode]);
  });
  
  return result;
}

/**
 * Convert superscripts to LaTeX
 */
function convertSuperscripts(text) {
  if (!text) return text;
  
  const superscriptMap = {
    '⁰': '^{0}', '¹': '^{1}', '²': '^{2}', '³': '^{3}', '⁴': '^{4}',
    '⁵': '^{5}', '⁶': '^{6}', '⁷': '^{7}', '⁸': '^{8}', '⁹': '^{9}',
    '⁺': '^{+}', '⁻': '^{-}',
  };
  
  let result = text;
  Object.keys(superscriptMap).forEach(sup => {
    const regex = new RegExp(sup.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    result = result.replace(regex, superscriptMap[sup]);
  });
  
  return result;
}

/**
 * Convert subscripts to LaTeX
 */
function convertSubscripts(text) {
  if (!text) return text;
  
  const subscriptMap = {
    '₀': '_{0}', '₁': '_{1}', '₂': '_{2}', '₃': '_{3}', '₄': '_{4}',
    '₅': '_{5}', '₆': '_{6}', '₇': '_{7}', '₈': '_{8}', '₉': '_{9}',
    'ₐ': '_{a}', 'ₑ': '_{e}', 'ₕ': '_{h}', 'ᵢ': '_{i}', 'ⱼ': '_{j}',
    'ₖ': '_{k}', 'ₗ': '_{l}', 'ₘ': '_{m}', 'ₙ': '_{n}', 'ₒ': '_{o}',
    'ₚ': '_{p}', 'ᵣ': '_{r}', 'ₛ': '_{s}', 'ₜ': '_{t}', 'ᵤ': '_{u}',
    'ᵥ': '_{v}', 'ₓ': '_{x}',
  };
  
  let result = text;
  Object.keys(subscriptMap).forEach(sub => {
    const regex = new RegExp(sub.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    result = result.replace(regex, subscriptMap[sub]);
  });
  
  return result;
}

/**
 * Advanced equation formatter with intelligent pattern recognition
 */
export function formatEquationForLatex(text) {
  if (!text) return text;
  
  // LOG: Check if this is DR equation
  if (text.includes('DR') || text.includes('log') || text.includes('Smax') || text.includes('Smin')) {
    console.error('🔍 [FORMATTER] Input text:', text.substring(0, 200));
  }
  
  // Remove HTML tags
  let cleaned = text.replace(/<[^>]*>/g, ' ').trim();
  
  // Normalize whitespace
  cleaned = cleaned.replace(/\s+/g, ' ');
  
  // STEP 0: CRITICAL - Fix ALL malformed LaTeX commands symbol-by-symbol
  // This is a comprehensive fix for each individual symbol to prevent confusion
  
  // ===== MU SYMBOLS =====
  // \mut → \mu_{t}
  cleaned = cleaned.replace(/\\mut\b/gi, '\\mu_{t}');
  // \mus → \mu_{s}
  cleaned = cleaned.replace(/\\mus\b/gi, '\\mu_{s}');
  // \mur → \mu_{r}
  cleaned = cleaned.replace(/\\mur\b/gi, '\\mu_{r}');
  // \mu0 → \mu_{0}
  cleaned = cleaned.replace(/\\mu0\b/gi, '\\mu_{0}');
  // \mu_a, \mu_b, etc. (underscore without braces) → \mu_{a}, \mu_{b}
  cleaned = cleaned.replace(/\\mu_([a-z0-9])(?![_{])/gi, '\\mu_{$1}');
  // Unicode μ followed by letter: μa → \mu_{a}, μs → \mu_{s}, μt → \mu_{t}
  cleaned = cleaned.replace(/μ([a-z])\b/g, '\\mu_{$1}');
  cleaned = cleaned.replace(/μ([0-9])\b/g, '\\mu_{$1}');
  
  // ===== DELTA SYMBOLS =====
  // \deltan → \Delta n
  cleaned = cleaned.replace(/\\deltan\b/gi, '\\Delta n');
  // \Deltan → \Delta n
  cleaned = cleaned.replace(/\\Deltan\b/gi, '\\Delta n');
  // \DeltaI → \Delta I (Delta followed by uppercase I)
  cleaned = cleaned.replace(/\\DeltaI\b/gi, '\\Delta I');
  // \Deltax → \Delta x
  cleaned = cleaned.replace(/\\Deltax\b/gi, '\\Delta x');
  // \DeltaP → \Delta P
  cleaned = cleaned.replace(/\\DeltaP\b/gi, '\\Delta P');
  // \DeltaT → \Delta T
  cleaned = cleaned.replace(/\\DeltaT\b/gi, '\\Delta T');
  // \DeltaV → \Delta V
  cleaned = cleaned.replace(/\\DeltaV\b/gi, '\\Delta V');
  
  // ===== PI SYMBOLS =====
  // 2\pid → 2\pi d (pi followed by d)
  cleaned = cleaned.replace(/(\d+)\\pid\b/gi, '$1\\pi d');
  // \pid → \pi d
  cleaned = cleaned.replace(/\\pid\b/gi, '\\pi d');
  // \pin → \pi n
  cleaned = cleaned.replace(/\\pin\b/gi, '\\pi n');
  // \pix → \pi x
  cleaned = cleaned.replace(/\\pix\b/gi, '\\pi x');
  
  // ===== EPSILON SYMBOLS =====
  // \epsilonr → \epsilon_{r}
  cleaned = cleaned.replace(/\\epsilonr\b/gi, '\\epsilon_{r}');
  // \epsilon0 → \epsilon_{0}
  cleaned = cleaned.replace(/\\epsilon0\b/gi, '\\epsilon_{0}');
  
  // ===== THETA SYMBOLS =====
  // \thetaB → \theta_{B}
  cleaned = cleaned.replace(/\\thetaB\b/gi, '\\theta_{B}');
  // \theta1 → \theta_{1}
  cleaned = cleaned.replace(/\\theta1\b/gi, '\\theta_{1}');
  // \theta2 → \theta_{2}
  cleaned = cleaned.replace(/\\theta2\b/gi, '\\theta_{2}');
  // General \theta followed by letter/number
  cleaned = cleaned.replace(/\\theta([A-Z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    return `\\theta_{${sub}}`;
  });
  
  // ===== LAMBDA SYMBOLS =====
  // \lambdan → \lambda n
  cleaned = cleaned.replace(/\\lambdan\b/gi, '\\lambda n');
  // \lambda0 → \lambda_{0}
  cleaned = cleaned.replace(/\\lambda0\b/gi, '\\lambda_{0}');
  
  // ===== ALPHA SYMBOLS =====
  // \alphan → \alpha n
  cleaned = cleaned.replace(/\\alphan\b/gi, '\\alpha n');
  
  // ===== BETA SYMBOLS =====
  // \betan → \beta n
  cleaned = cleaned.replace(/\\betan\b/gi, '\\beta n');
  
  // ===== GAMMA SYMBOLS =====
  // \gamman → \gamma n
  cleaned = cleaned.replace(/\\gamman\b/gi, '\\gamma n');
  
  // ===== SIGMA SYMBOLS =====
  // \sigman → \sigma n
  cleaned = cleaned.replace(/\\sigman\b/gi, '\\sigma n');
  // \sigma0 → \sigma_{0}
  cleaned = cleaned.replace(/\\sigma0\b/gi, '\\sigma_{0}');
  
  // ===== OMEGA SYMBOLS =====
  // \omegan → \omega n
  cleaned = cleaned.replace(/\\omegan\b/gi, '\\omega n');
  // \omega0 → \omega_{0}
  cleaned = cleaned.replace(/\\omega0\b/gi, '\\omega_{0}');
  
  // LOG: After initial cleaning
  if (text.includes('DR') || text.includes('log')) {
    console.error('📝 [FORMATTER] After initial clean:', cleaned.substring(0, 200));
  }
  
  // Analyze equation type
  const analysis = analyzeEquationType(cleaned);
  
  // STEP 1: Convert non-Greek symbols first (operators)
  const operators = {
    '×': ' \\times ',
    '÷': ' \\div ',
    '√': '\\sqrt',
    '∫': '\\int',
    '∑': '\\sum',
    '∏': '\\prod',
    '∂': '\\partial',
    '∇': '\\nabla',
    '−': '-',
    '≈': '\\approx',
    '≤': '\\leq',
    '≥': '\\geq',
    '≠': '\\neq',
    '±': '\\pm',
    '∞': '\\infty',
    '→': ' \\rightarrow ',
    '←': ' \\leftarrow ',
  };
  
  Object.keys(operators).forEach(op => {
    const regex = new RegExp(op.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    cleaned = cleaned.replace(regex, operators[op]);
  });
  
  // STEP 1.9: CRITICAL - Handle Fresnel's equation with Unicode subscripts BEFORE conversion
  // R = ((n₁ − n₂) / (n₁ + n₂))²
  // This catches the equation before subscripts are converted
  // Pattern allows Unicode subscripts (₁₂₃) in the content and handles double parentheses
  // Also handles: R = ( (n₁ - n₂) / (n₁ + n₂) )² (with extra spaces)
  // Pattern uses balanced parentheses matching to handle nested structures
  cleaned = cleaned.replace(
    /R\s*=\s*\(?\s*\(\(([^()]+)\)\s*\/\s*\(([^()]+)\)\)\s*\)?\s*([²³⁴⁵⁶⁷⁸⁹]|\^[0-9]+|\^\{[0-9]+\})?/gi,
    (match, num, den, exp) => {
      if (match.includes('\\frac')) return match;
      const numClean = num.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      const denClean = den.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      if (!numClean || !denClean) {
        // Empty in pre-subscript pattern - skipping
        return match;
      }
      let result = `R = \\left(\\frac{${numClean}}{${denClean}}\\right)`;
      if (exp) {
        if (exp === '²') result += '^{2}';
        else if (exp === '³') result += '^{3}';
        else if (exp === '⁴') result += '^{4}';
        else result += exp;
      }
      // Fresnel pattern (pre-subscript) matched
      return result;
    }
  );
  
  // Also handle single parentheses version: R = ((...) / (...))²
  cleaned = cleaned.replace(
    /R\s*=\s*\(?\s*\(([^()]+)\)\s*\/\s*\(([^()]+)\)\s*\)?\s*([²³⁴⁵⁶⁷⁸⁹]|\^[0-9]+|\^\{[0-9]+\})?/gi,
    (match, num, den, exp) => {
      if (match.includes('\\frac')) return match;
      // Skip if it was already processed by the double parentheses pattern above
      if (match.includes('\\left')) return match;
      const numClean = num.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      const denClean = den.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      if (!numClean || !denClean) {
        return match;
      }
      let result = `R = \\left(\\frac{${numClean}}{${denClean}}\\right)`;
      if (exp) {
        if (exp === '²') result += '^{2}';
        else if (exp === '³') result += '^{3}';
        else if (exp === '⁴') result += '^{4}';
        else result += exp;
      }
      // Fresnel pattern (single parentheses) matched
      return result;
    }
  );
  
  // STEP 1.91: CRITICAL - Handle Δθ = (π × Δn × d) / λ pattern BEFORE subscript conversion
  // Pattern: Δθ = (π × Δn × d) / λ
  // This is a birefringence equation
  cleaned = cleaned.replace(
    /Δθ\s*=\s*\(\s*π\s*[×\*]\s*Δn\s*[×\*]\s*d\s*\)\s*\/\s*λ/gi,
    (match) => {
      const result = `\\Delta\\theta = \\frac{\\pi \\times \\Delta n \\times d}{\\lambda}`;
      console.error('✅ [CONVERTER STEP 1.91] Δθ pattern matched:', match);
      console.error('✅ [CONVERTER STEP 1.91] Converted to:', result);
      return result;
    }
  );
  
  // STEP 1.91: CRITICAL - Handle Δθ = (π × Δn × d) / λ pattern BEFORE subscript conversion
  // Pattern: Δθ = (π × Δn × d) / λ
  // This is a birefringence equation
  cleaned = cleaned.replace(
    /Δθ\s*=\s*\(\s*π\s*[×\*]\s*Δn\s*[×\*]\s*d\s*\)\s*\/\s*λ/gi,
    (match) => {
      const result = `\\Delta\\theta = \\frac{\\pi \\times \\Delta n \\times d}{\\lambda}`;
      console.error('✅ [CONVERTER STEP 1.91] Δθ pattern matched:', match);
      console.error('✅ [CONVERTER STEP 1.91] Converted to:', result);
      return result;
    }
  );
  
  // STEP 1.92: CRITICAL - Handle DR = 20 × log₁₀(Smax / Smin) pattern BEFORE subscript conversion
  // Pattern: DR = number × log₁₀(variable / variable)
  // Make pattern more flexible to handle variations in spacing and any variable names (including Smax, Smin, etc.)
  cleaned = cleaned.replace(
    /DR\s*=\s*(\d+)\s*[×\*]\s*log₁₀\s*\(\s*([A-Za-z][A-Za-z0-9]*)\s*\/\s*([A-Za-z][A-Za-z0-9]*)\s*\)/gi,
    (match, number, numVar, denVar) => {
      const result = `DR = ${number} \\times \\log_{10}\\left(\\frac{${numVar}}{${denVar}}\\right)`;
      console.error('✅ [CONVERTER STEP 1.92] DR pattern matched:', match);
      console.error('✅ [CONVERTER STEP 1.92] Converted to:', result);
      return result;
    }
  );
  
  // STEP 1.95: CRITICAL - Handle tan θB = n₂ / n₁ pattern BEFORE subscript conversion
  // This catches Brewster's angle equation early: tan θB = n₂ / n₁
  // Pattern with Unicode theta (θ) and Unicode subscripts (₂, ₁)
  // Make pattern more flexible with spacing variations
  cleaned = cleaned.replace(
    /tan\s*θ\s*([A-Z])\s*=\s*([a-zA-Z])₂\s*\/\s*([a-zA-Z])₁/gi,
    (match, thetaSub, numVar, denVar) => {
      return `\\tan \\theta_{${thetaSub}} = \\frac{${numVar}_{2}}{${denVar}_{1}}`;
    }
  );
  
  // Also handle without space between θ and B: tan θB = n₂ / n₁
  cleaned = cleaned.replace(
    /tan\s*θ([A-Z])\s*=\s*([a-zA-Z])₂\s*\/\s*([a-zA-Z])₁/gi,
    (match, thetaSub, numVar, denVar) => {
      return `\\tan \\theta_{${thetaSub}} = \\frac{${numVar}_{2}}{${denVar}_{1}}`;
    }
  );
  
  // Also handle with more flexible spacing: tan θ B = n₂ / n₁
  cleaned = cleaned.replace(
    /tan\s*θ\s+([A-Z])\s*=\s*([a-zA-Z])₂\s*\/\s*([a-zA-Z])₁/gi,
    (match, thetaSub, numVar, denVar) => {
      return `\\tan \\theta_{${thetaSub}} = \\frac{${numVar}_{2}}{${denVar}_{1}}`;
    }
  );
  
  // STEP 2.3: CRITICAL - Handle Unicode mu with Unicode subscripts BEFORE general subscript conversion
  // This handles: μₐ → \mu_{a}, μₛ → \mu_{s}, μₜ → \mu_{t}
  // Must happen BEFORE convertSubscripts to catch Unicode subscripts
  cleaned = cleaned.replace(/μ([₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ])/g, (match, sub) => {
    // Convert Unicode subscript to regular letter/number
    const subscriptMap = {
      '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
      '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
      'ₐ': 'a', 'ₑ': 'e', 'ₕ': 'h', 'ᵢ': 'i', 'ⱼ': 'j',
      'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm', 'ₙ': 'n', 'ₒ': 'o',
      'ₚ': 'p', 'ᵣ': 'r', 'ₛ': 's', 'ₜ': 't', 'ᵤ': 'u',
      'ᵥ': 'v', 'ₓ': 'x'
    };
    const normalChar = subscriptMap[sub] || sub;
    return `\\mu_{${normalChar}}`;
  });
  
  // STEP 2: Convert subscripts and superscripts
  cleaned = convertSubscripts(cleaned);
  cleaned = convertSuperscripts(cleaned);
  
  // STEP 2.4: Convert text subscripts in physics variables
  // Handle patterns like Partery → P_{artery}, Eartery → E_{artery}, Pcuff → P_{cuff}
  // This handles camelCase physics variables where the lowercase part is a subscript
  // Match: Capital letter + lowercase letters (2+ chars) → Capital_{lowercase}
  // Must happen BEFORE operators are converted to preserve variable names
  cleaned = cleaned.replace(/\b([A-Z])([a-z]{2,})(?![a-z0-9_])/g, (match, capital, lowercase) => {
    // Skip if it's a common Greek word or if it's already been processed
    const commonWords = ['Delta', 'Alpha', 'Beta', 'Gamma', 'Theta', 'Lambda', 'Sigma', 'Omega', 'Partial'];
    if (commonWords.includes(match)) return match;
    // Skip if already has subscript or is part of a larger word
    if (match.includes('_') || match.includes('\\')) return match;
    // Convert: Partery → P_{artery}, Eartery → E_{artery}, Pcuff → P_{cuff}, Etissue → E_{tissue}
    return `${capital}_{${lowercase}}`;
  });
  
  // STEP 2.5: Convert Unicode Greek letters with following letters as subscripts
  // CRITICAL: This must happen BEFORE convertUnicodeToLatex
  // Handle patterns like γsv, γsl, γlv → \gamma_{sv}, \gamma_{sl}, \gamma_{lv}
  // Also handle single letters like εr → \epsilon_r, μ0 → \mu_0
  // These are common in physics (surface tension, permittivity, etc.)
  
  // ALL Greek letters with subscripts (comprehensive handling)
  // Handle both single letters and multiple letters as subscripts
  // Common patterns: εr → \epsilon_r, μ0 → \mu_0, μr → \mu_r
  // Gamma with subscripts (most common: γsv, γsl, γlv, also γ0, γr)
  cleaned = cleaned.replace(/γ([a-z0-9]{1,})/g, '\\gamma_{$1}');
  // Alpha with subscripts (including single letter: α0, αr)
  cleaned = cleaned.replace(/α([a-z0-9]{1,})/g, '\\alpha_{$1}');
  // Beta with subscripts (including single letter: β0, βr)
  cleaned = cleaned.replace(/β([a-z0-9]{1,})/g, '\\beta_{$1}');
  // Delta with subscripts (including single letter: δ0, δr)
  cleaned = cleaned.replace(/δ([a-z0-9]{1,})/g, '\\delta_{$1}');
  // Epsilon with subscripts (including single letter: εr → \epsilon_r, ε0 → \epsilon_0)
  cleaned = cleaned.replace(/ε([a-z0-9]{1,})/g, '\\epsilon_{$1}');
  // Zeta with subscripts (including single letter)
  cleaned = cleaned.replace(/ζ([a-z]{1,})/g, '\\zeta_{$1}');
  // Eta with subscripts (including single letter)
  cleaned = cleaned.replace(/η([a-z]{1,})/g, '\\eta_{$1}');
  // Theta with subscripts (including single letter)
  cleaned = cleaned.replace(/θ([a-z]{1,})/g, '\\theta_{$1}');
  // Iota with subscripts (including single letter)
  cleaned = cleaned.replace(/ι([a-z]{1,})/g, '\\iota_{$1}');
  // Kappa with subscripts (including single letter)
  cleaned = cleaned.replace(/κ([a-z]{1,})/g, '\\kappa_{$1}');
  // Lambda with subscripts (including single letter)
  cleaned = cleaned.replace(/λ([a-z]{1,})/g, '\\lambda_{$1}');
  // Mu with subscripts (including single letter: μ0 → \mu_0, μr → \mu_r, μt → \mu_t, μs → \mu_s)
  // Handle regular letters/numbers: μt → \mu_{t}, μs → \mu_{s}, μ0 → \mu_{0}
  // Note: Unicode subscripts (μₐ) are already handled in STEP 2.3
  cleaned = cleaned.replace(/μ([a-z0-9]{1,})/g, '\\mu_{$1}');
  // Nu with subscripts (including single letter)
  cleaned = cleaned.replace(/ν([a-z]{1,})/g, '\\nu_{$1}');
  // Xi with subscripts (including single letter)
  cleaned = cleaned.replace(/ξ([a-z]{1,})/g, '\\xi_{$1}');
  // Pi with subscripts (including single letter)
  cleaned = cleaned.replace(/π([a-z]{1,})/g, '\\pi_{$1}');
  // Rho with subscripts (including single letter)
  cleaned = cleaned.replace(/ρ([a-z]{1,})/g, '\\rho_{$1}');
  // Sigma with subscripts (including single letter)
  cleaned = cleaned.replace(/σ([a-z]{1,})/g, '\\sigma_{$1}');
  // Tau with subscripts (including single letter)
  cleaned = cleaned.replace(/τ([a-z]{1,})/g, '\\tau_{$1}');
  // Upsilon with subscripts (including single letter)
  cleaned = cleaned.replace(/υ([a-z]{1,})/g, '\\upsilon_{$1}');
  // Phi with subscripts (including single letter)
  cleaned = cleaned.replace(/φ([a-z]{1,})/g, '\\phi_{$1}');
  cleaned = cleaned.replace(/ϕ([a-z]{1,})/g, '\\varphi_{$1}');
  // Chi with subscripts (including single letter)
  cleaned = cleaned.replace(/χ([a-z]{1,})/g, '\\chi_{$1}');
  // Psi with subscripts (including single letter)
  cleaned = cleaned.replace(/ψ([a-z]{1,})/g, '\\psi_{$1}');
  // Omega with subscripts (including single letter)
  cleaned = cleaned.replace(/ω([a-z]{1,})/g, '\\omega_{$1}');
  
  // Uppercase Greek with subscripts
  cleaned = cleaned.replace(/Γ([a-z]{2,})/g, '\\Gamma_{$1}');
  cleaned = cleaned.replace(/Δ([a-z]{2,})/g, '\\Delta_{$1}');
  cleaned = cleaned.replace(/Θ([a-z]{2,})/g, '\\Theta_{$1}');
  cleaned = cleaned.replace(/Λ([a-z]{2,})/g, '\\Lambda_{$1}');
  cleaned = cleaned.replace(/Ξ([a-z]{2,})/g, '\\Xi_{$1}');
  cleaned = cleaned.replace(/Π([a-z]{2,})/g, '\\Pi_{$1}');
  cleaned = cleaned.replace(/Σ([a-z]{2,})/g, '\\Sigma_{$1}');
  cleaned = cleaned.replace(/Υ([a-z]{2,})/g, '\\Upsilon_{$1}');
  cleaned = cleaned.replace(/Φ([a-z]{2,})/g, '\\Phi_{$1}');
  cleaned = cleaned.replace(/Ψ([a-z]{2,})/g, '\\Psi_{$1}');
  cleaned = cleaned.replace(/Ω([a-z]{2,})/g, '\\Omega_{$1}');
  
  // STEP 2.5a: Convert Unicode Delta (Δ) with following letters FIRST
  // CRITICAL: This must happen BEFORE convertUnicodeToLatex to add proper spacing
  // Convert ΔP → \Delta P, Δx → \Delta x, etc. (with space)
  // Match Unicode Delta followed by uppercase letter: ΔP, ΔT, ΔV
  cleaned = cleaned.replace(/Δ([A-Z])([a-z]*)/g, '\\Delta $1$2');
  // Match Unicode Delta followed by lowercase letter: Δx, Δy, Δz
  cleaned = cleaned.replace(/Δ([a-z]+)/g, '\\Delta $1');
  // Match Unicode Delta followed by numbers or subscripts: Δ1, Δ_0
  cleaned = cleaned.replace(/Δ([0-9_]+)/g, '\\Delta $1');
  
  // STEP 2.6: Convert common physics variable patterns (text-based)
  // Handle patterns like DeltaP, Deltax, DeltaT, etc. → \Delta P, \Delta x, \Delta T
  // CRITICAL: Must match these patterns BEFORE fraction conversion
  
  // Delta patterns (most common in physics) - match in order of specificity
  // Match DeltaP, DeltaT, DeltaV, etc. (uppercase letter after Delta)
  cleaned = cleaned.replace(/\bDelta([A-Z])([a-z]*)\b/g, '\\Delta $1$2');
  // Match Deltax, Deltay, Deltaz, etc. (lowercase letter after Delta)
  cleaned = cleaned.replace(/\bDelta([a-z]+)\b/g, '\\Delta $1');
  // Match Delta with numbers or subscripts
  cleaned = cleaned.replace(/\bDelta([0-9_]+)\b/g, '\\Delta $1');
  
  // Alpha patterns
  cleaned = cleaned.replace(/\bAlpha([A-Z])([a-z]*)\b/g, '\\Alpha $1$2');
  cleaned = cleaned.replace(/\bAlpha([a-z]+)\b/g, '\\Alpha $1');
  
  // Beta patterns
  cleaned = cleaned.replace(/\bBeta([A-Z])([a-z]*)\b/g, '\\Beta $1$2');
  cleaned = cleaned.replace(/\bBeta([a-z]+)\b/g, '\\Beta $1');
  
  // Gamma patterns
  cleaned = cleaned.replace(/\bGamma([A-Z])([a-z]*)\b/g, '\\Gamma $1$2');
  cleaned = cleaned.replace(/\bGamma([a-z]+)\b/g, '\\Gamma $1');
  
  // Theta patterns
  cleaned = cleaned.replace(/\bTheta([A-Z])([a-z]*)\b/g, '\\Theta $1$2');
  cleaned = cleaned.replace(/\bTheta([a-z]+)\b/g, '\\Theta $1');
  
  // Lambda patterns
  cleaned = cleaned.replace(/\bLambda([A-Z])([a-z]*)\b/g, '\\Lambda $1$2');
  cleaned = cleaned.replace(/\bLambda([a-z]+)\b/g, '\\Lambda $1');
  
  // Sigma patterns
  cleaned = cleaned.replace(/\bSigma([A-Z])([a-z]*)\b/g, '\\Sigma $1$2');
  cleaned = cleaned.replace(/\bSigma([a-z]+)\b/g, '\\Sigma $1');
  
  // Omega patterns
  cleaned = cleaned.replace(/\bOmega([A-Z])([a-z]*)\b/g, '\\Omega $1$2');
  cleaned = cleaned.replace(/\bOmega([a-z]+)\b/g, '\\Omega $1');
  
  // Lowercase Greek patterns (delta, alpha, beta, etc.)
  cleaned = cleaned.replace(/\bdelta([a-z]+)\b/g, '\\delta $1');
  cleaned = cleaned.replace(/\balpha([a-z]+)\b/g, '\\alpha $1');
  cleaned = cleaned.replace(/\bbeta([a-z]+)\b/g, '\\beta $1');
  cleaned = cleaned.replace(/\bgamma([a-z]+)\b/g, '\\gamma $1');
  cleaned = cleaned.replace(/\btheta([a-z]+)\b/g, '\\theta $1');
  cleaned = cleaned.replace(/\blambda([a-z]+)\b/g, '\\lambda $1');
  cleaned = cleaned.replace(/\bsigma([a-z]+)\b/g, '\\sigma $1');
  cleaned = cleaned.replace(/\bomega([a-z]+)\b/g, '\\omega $1');
  
  // Clean up any double spaces created
  cleaned = cleaned.replace(/\s+/g, ' ');
  
  // STEP 2.6: CRITICAL - Handle text-based subscripts and superscripts
  // This handles patterns like v_i, v_f, x^2, E_n^0, etc.
  // Must run AFTER Unicode conversion but BEFORE fraction conversion
  
  // Pattern 1: Text subscripts with underscore (v_i, v_f, x_0, a_avg, I_max, R_eq, etc.)
  // Match: letter/digit + _ + letter/digit/word (but not if already has braces)
  cleaned = cleaned.replace(/([A-Za-z0-9])\_([a-z0-9]{1,})(?![_^{}])/g, (match, base, sub) => {
    // Skip if already has braces (already converted)
    if (match.includes('{')) return match;
    // Skip if it's part of a LaTeX command
    if (base === '\\') return match;
    return `${base}_{${sub}}`;
  });
  
  // Pattern 2: Text superscripts with caret (x^2, E^*, v^2, 10^6, etc.)
  // Match: letter/digit + ^ + number/symbol/letter
  cleaned = cleaned.replace(/([A-Za-z0-9])\^([0-9\+\-\*a-z]{1,})(?![_^{}])/g, (match, base, sup) => {
    // Skip if already has braces
    if (match.includes('{')) return match;
    // Skip if it's part of a LaTeX command
    if (base === '\\') return match;
    // Handle special symbols
    if (sup === '*') return `${base}^{*}`;
    if (sup === '+') return `${base}^{+}`;
    if (sup === '-') return `${base}^{-}`;
    return `${base}^{${sup}}`;
  });
  
  // Pattern 3: Combined subscript + superscript (x_i^2, E_n^0, a_n^(k), etc.)
  // Match: base_{sub}^sup (already has braces from Pattern 1)
  cleaned = cleaned.replace(/([A-Za-z0-9])\_\{([^}]+)\}\^([0-9\+\-\*a-z]+)/g, (match, base, sub, sup) => {
    if (sup === '*') return `${base}_{${sub}}^{*}`;
    if (sup === '+') return `${base}_{${sub}}^{+}`;
    if (sup === '-') return `${base}_{${sub}}^{-}`;
    return `${base}_{${sub}}^{${sup}}`;
  });
  
  // Pattern 4: Combined superscript + subscript (less common: x^2_i)
  cleaned = cleaned.replace(/([A-Za-z0-9])\^([0-9\+\-\*a-z]+)\_([a-z0-9]+)/g, (match, base, sup, sub) => {
    let supPart = sup === '*' ? '*' : sup === '+' ? '+' : sup === '-' ? '-' : sup;
    return `${base}^{${supPart}}_{${sub}}`;
  });
  
  // STEP 2.7: CRITICAL - Handle Fresnel's equation pattern BEFORE fraction conversion
  // This MUST run AFTER subscript conversion (STEP 2) but BEFORE fraction conversion (STEP 3)
  // Handles both Unicode subscripts (n₁) and LaTeX subscripts (n_{1})
  // Patterns:
  // 1. R = ((n₁ − n₂) / (n₁ + n₂))² → R = \left(\frac{n_{1} - n_{2}}{n_{1} + n_{2}}\right)^{2}
  // 2. R = ( (n₁ - n₂) / (n₁ + n₂) )² → same (with extra spaces)
  // 3. ((n₁ − n₂) / (n₁ + n₂))² → \left(\frac{n_{1} - n_{2}}{n_{1} + n_{2}}\right)^{2}
  
  // Pattern 1: R = ((...)/(...))² - handles double parentheses with subscripts
  // Match content that may contain {} from subscripts
  cleaned = cleaned.replace(
    /R\s*=\s*\(?\s*\(\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\s*\/\s*\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\)\s*\)?\s*([²³⁴⁵⁶⁷⁸⁹]|\^[0-9]+|\^\{[0-9]+\})?/gi,
    (match, num, den, exp) => {
      if (match.includes('\\frac')) return match;
      // Skip if already processed
      if (match.includes('\\left')) return match;
      const numClean = num.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      const denClean = den.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      // Ensure both are non-empty
      if (!numClean || !denClean) {
        // Empty numerator or denominator - skipping
        return match;
      }
      let result = `R = \\left(\\frac{${numClean}}{${denClean}}\\right)`;
      if (exp) {
        if (exp === '²') result += '^{2}';
        else if (exp === '³') result += '^{3}';
        else if (exp === '⁴') result += '^{4}';
        else result += exp;
      }
      // Fresnel pattern (double parentheses with subscripts) matched
      return result;
    }
  );
  
  // Pattern 1b: R = ((...)/(...))² or R = ( (...)/(...) )² - single parentheses version
  cleaned = cleaned.replace(
    /R\s*=\s*\(?\s*\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\s*\/\s*\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\s*\)?\s*([²³⁴⁵⁶⁷⁸⁹]|\^[0-9]+|\^\{[0-9]+\})?/gi,
    (match, num, den, exp) => {
      if (match.includes('\\frac')) return match;
      // Skip if already processed
      if (match.includes('\\left')) return match;
      const numClean = num.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      const denClean = den.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      // Ensure both are non-empty
      if (!numClean || !denClean) {
        return match;
      }
      let result = `R = \\left(\\frac{${numClean}}{${denClean}}\\right)`;
      if (exp) {
        if (exp === '²') result += '^{2}';
        else if (exp === '³') result += '^{3}';
        else if (exp === '⁴') result += '^{4}';
        else result += exp;
      }
      // Fresnel pattern (single parentheses with subscripts) matched
      return result;
    }
  );
  
  // Pattern 2: ((...)/(...))² or ( (...)/(...) )² without R = prefix
  cleaned = cleaned.replace(
    /\(?\s*\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\s*\/\s*\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\s*\)?\s*([²³⁴⁵⁶⁷⁸⁹]|\^[0-9]+|\^\{[0-9]+\})?/g,
    (match, num, den, exp) => {
      // Skip if already has \frac or if it's part of a larger expression
      if (match.includes('\\frac')) return match;
      // Skip if it looks like it's already part of R = pattern (avoid double matching)
      if (match.trim().startsWith('R')) return match;
      
      const numClean = num.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      const denClean = den.trim().replace(/−/g, '-').replace(/\s+/g, ' ');
      // Ensure both are non-empty
      if (!numClean || !denClean) {
        return match;
      }
      let result = `\\left(\\frac{${numClean}}{${denClean}}\\right)`;
      if (exp) {
        if (exp === '²') result += '^{2}';
        else if (exp === '³') result += '^{3}';
        else if (exp === '⁴') result += '^{4}';
        else result += exp;
      }
      // Double parentheses pattern matched
      return result;
    }
  );
  
  // STEP 3: AGGRESSIVE FRACTION CONVERSION
  const convertFraction = (num, den) => {
    // Clean up - remove outer braces, we'll add them properly
    num = num.trim();
    den = den.trim();
    
    // Remove leading/trailing braces if they wrap the entire content
    while (num.startsWith('{') && num.endsWith('}')) {
      const inner = num.slice(1, -1);
      // Check if balanced
      let depth = 0;
      let balanced = true;
      for (const c of inner) {
        if (c === '{') depth++;
        if (c === '}') depth--;
        if (depth < 0) { balanced = false; break; }
      }
      if (balanced && depth === 0) num = inner;
      else break;
    }
    
    while (den.startsWith('{') && den.endsWith('}')) {
      const inner = den.slice(1, -1);
      let depth = 0;
      let balanced = true;
      for (const c of inner) {
        if (c === '{') depth++;
        if (c === '}') depth--;
        if (depth < 0) { balanced = false; break; }
      }
      if (balanced && depth === 0) den = inner;
      else break;
    }
    
    // Remove empty braces
    num = num.replace(/\{\}/g, '').trim();
    den = den.replace(/\{\}/g, '').trim();
    
    // Return simple fraction - \frac{}{} already provides the braces
    return `\\frac{${num}}{${den}}`;
  };
  
  // Multiple passes for nested fractions - increased iterations for complex nested cases
  for (let pass = 0; pass < 15; pass++) {
    const before = cleaned;
    
    // Pattern 1: Partial Derivatives - HIGHEST PRIORITY
    // Handle ∂f/∂x, ∂²f/∂x², ∂f/∂y, etc.
    // Match: ∂ (optional superscript) variable / ∂ (optional superscript) variable
    cleaned = cleaned.replace(
      /([−-])?\s*∂([²³⁴⁵⁶⁷⁸⁹⁰]*)([A-Za-z0-9\\{}_\^]+)\s*\/\s*∂([²³⁴⁵⁶⁷⁸⁹⁰]*)([A-Za-z0-9\\{}_\^]+)/g,
      (match, sign, numSup, numVar, denSup, denVar) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        const neg = (sign === '-' || sign === '−') ? '-' : '';
        const numSupLatex = numSup ? `^{${numSup}}` : '';
        const denSupLatex = denSup ? `^{${denSup}}` : '';
        const numerator = `\\partial${numSupLatex} ${numVar}`;
        const denominator = `\\partial${denSupLatex} ${denVar}`;
        return `${neg}${convertFraction(numerator, denominator)}`;
      }
    );
    
    // Pattern 1b: Regular Derivatives - HIGH PRIORITY
    // -dE/dx, dθ/dt, d²y/dx²
    cleaned = cleaned.replace(
      /([−-])?\s*([dD])([²³⁴⁵⁶⁷⁸⁹⁰]*)([A-Za-z0-9\\{}_\^]+)\s*\/\s*([dD])([²³⁴⁵⁶⁷⁸⁹⁰]*)([A-Za-z0-9\\{}_\^]+)/g,
      (match, sign, d1, sup1, var1, d2, sup2, var2) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        const neg = (sign === '-' || sign === '−') ? '-' : '';
        const sup1Latex = sup1 ? `^{${sup1}}` : '';
        const sup2Latex = sup2 ? `^{${sup2}}` : '';
        const numerator = `d${sup1Latex}${var1}`;
        const denominator = `d${sup2Latex}${var2}`;
        return `${neg}${convertFraction(numerator, denominator)}`;
      }
    );
    
    // Pattern 0: EXPONENT with ANY expression inside parentheses - e^(-μₜ × L), e^(-L/Lp)
    // This MUST come first to properly handle exponential expressions
    // Handle e^(expression) where expression can be anything (complete expressions only)
    cleaned = cleaned.replace(
      /e\s*\^\s*\(([^()]+)\)/g,
      (match, expr) => {
        if (match.includes('\\frac') && !expr.includes('/')) return match;
        // Skip if expression looks incomplete
        if (!expr || expr.trim().length < 2) return match;
        let content = expr.trim();
        // If it contains division, convert to fraction
        if (content.includes('/') && !content.includes('\\frac')) {
          const parts = content.split('/');
          if (parts.length === 2) {
            content = `\\frac{${parts[0].trim()}}{${parts[1].trim()}}`;
          }
        }
        return `e^{${content}}`;
      }
    );
    
    // Pattern 0a: Fix incomplete e^( expressions - e^( without closing paren
    // Only fix if it's clearly incomplete (don't break valid expressions)
    if (pass === 0) { // Only do this on first pass to avoid infinite loops
      cleaned = cleaned.replace(
        /e\s*\^\s*\(([^)]*)$/g,
        (match, expr) => {
          // If expression is empty or very short, it's incomplete - remove the incomplete part
          if (!expr || expr.trim().length < 2) {
            return 'e'; // Remove incomplete exponent
          }
          // If there's meaningful content but missing closing, try to fix it
          return `e^{${expr.trim()}}`;
        }
      );
    }
    
    // Pattern 0b: General base with exponent in parentheses - x^(expression)
    cleaned = cleaned.replace(
      /([A-Za-z0-9])\s*\^\s*\(([^()]+)\)/g,
      (match, base, expr) => {
        if (match.includes('\\frac') && !expr.includes('/')) return match;
        // Skip if expression looks incomplete
        if (!expr || expr.trim().length < 2) return match;
        let content = expr.trim();
        // If it contains division, convert to fraction
        if (content.includes('/') && !content.includes('\\frac')) {
          const parts = content.split('/');
          if (parts.length === 2) {
            content = `\\frac{${parts[0].trim()}}{${parts[1].trim()}}`;
          }
        }
        return `${base}^{${content}}`;
      }
    );
    
    // Pattern 0c: Fix incomplete variable^( expressions - only on first pass
    if (pass === 0) {
      cleaned = cleaned.replace(
        /([A-Za-z0-9])\s*\^\s*\(([^)]*)$/g,
        (match, base, expr) => {
          // Skip if already has braces (complete)
          if (match.includes('{')) return match;
          // Only fix if it's clearly incomplete
          if (!expr || expr.trim().length < 2) {
            return base; // Remove incomplete exponent
          }
          // If there's meaningful content, try to complete it
          return `${base}^{${expr.trim()}}`;
        }
      );
    }
    
    // Pattern 0c: TRIG FUNCTIONS with fraction inside - cos(2πd/λ), sin(x/y), tan(a/b)
    // Handles: cos(2πd/λ), sin(πx/2), tan(θ/2), etc.
    cleaned = cleaned.replace(
      /(cos|sin|tan|cot|sec|csc)\s*\(\s*([A-Za-z0-9πλθ\\{}_\^×]+)\s*\/\s*([A-Za-z0-9πλθ\\{}_\^]+)\s*\)\)?/g,
      (match, func, num, den) => {
        if (match.includes('\\frac')) return match;
        return `\\${func}\\left(\\frac{${num.trim()}}{${den.trim()}}\\right)`;
      }
    );
    
    // Pattern 0d: Multiple simple fractions in parentheses - (1/R₁ - 1/R₂)
    // Convert each a/b to \frac{a}{b} inside parentheses
    // CRITICAL: Use \left( and \right) for proper scaling
    cleaned = cleaned.replace(
      /\(([^()]*[A-Za-z0-9₁₂₃₄₅₆₇₈₉₀])\s*\/\s*([A-Za-z0-9₁₂₃₄₅₆₇₈₉₀_{}\\]+)\s*([+\-−])\s*([A-Za-z0-9₁₂₃₄₅₆₇₈₉₀])\s*\/\s*([A-Za-z0-9₁₂₃₄₅₆₇₈₉₀_{}\\]+)\)/g,
      (match, num1, den1, op, num2, den2) => {
        if (match.includes('\\frac')) return match;
        const operator = (op === '−') ? '-' : op;
        return `\\left(\\frac{${num1.trim()}}{${den1.trim()}} ${operator} \\frac{${num2.trim()}}{${den2.trim()}}\\right)`;
      }
    );
    
    // Pattern 0d2: Handle (n − 1) × (1/R₁ − 1/R₂) pattern - outer parentheses should use \left and \right
    // This handles the full equation: 1/f = (n − 1) × (1/R₁ − 1/R₂)
    cleaned = cleaned.replace(
      /\(([^()]+)\)\s*[×\*]\s*\(([^()]*[A-Za-z0-9₁₂₃₄₅₆₇₈₉₀])\s*\/\s*([A-Za-z0-9₁₂₃₄₅₆₇₈₉₀_{}\\]+)\s*([+\-−])\s*([A-Za-z0-9₁₂₃₄₅₆₇₈₉₀])\s*\/\s*([A-Za-z0-9₁₂₃₄₅₆₇₈₉₀_{}\\]+)\)/g,
      (match, expr1, num1, den1, op, num2, den2) => {
        if (match.includes('\\left') || match.includes('\\frac')) return match;
        const operator = (op === '−') ? '-' : op;
        // Check if expr1 already has fractions (like if Pattern 0d already processed it)
        const innerFrac = expr1.includes('\\frac') ? expr1 : expr1;
        return `\\left(${innerFrac}\\right) \\times \\left(\\frac{${num1.trim()}}{${den1.trim()}} ${operator} \\frac{${num2.trim()}}{${den2.trim()}}\\right)`;
      }
    );
    
    // Pattern 0e: CRITICAL - Double parentheses with fraction and exponent
    // ((n₁ - n₂)/(n₁ + n₂))² → (\frac{n_1 - n_2}{n_1 + n_2})^2
    // ((n₁ − n₂) / (n₁ + n₂))² → same (with Unicode minus and spaces)
    // Also handles after subscript conversion: ((n_{1} - n_{2})/(n_{1} + n_{2}))²
    // This handles Fresnel's equation pattern
    // Use [^()] for content that may include {} from subscripts
    cleaned = cleaned.replace(
      /\(\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\s*\/\s*\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\)\s*([²³⁴⁵⁶⁷⁸⁹]|\^[0-9]+|\^\{[0-9]+\})?/g,
      (match, num, den, exp) => {
        if (match.includes('\\frac')) return match;
        // Normalize minus signs
        const numClean = num.trim().replace(/−/g, '-');
        const denClean = den.trim().replace(/−/g, '-');
        // Ensure both are non-empty
        if (!numClean || !denClean) return match;
        let result = `\\left(\\frac{${numClean}}{${denClean}}\\right)`;
        if (exp) {
          // Convert superscript
          if (exp === '²') result += '^{2}';
          else if (exp === '³') result += '^{3}';
          else if (exp === '⁴') result += '^{4}';
          else if (exp === '⁵') result += '^{5}';
          else if (exp === '⁶') result += '^{6}';
          else if (exp === '⁷') result += '^{7}';
          else if (exp === '⁸') result += '^{8}';
          else if (exp === '⁹') result += '^{9}';
          else result += exp;
        }
        return result;
      }
    );
    
    // Pattern 0e2: Handle R = ((...)/(...))**2 format
    // R = ((n₁ − n₂) / (n₁ + n₂))² where R = is before
    // Match both R = and just = to handle all cases
    cleaned = cleaned.replace(
      /(R\s*=\s*|=\s*)\(\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\s*\/\s*\(([^()]*(?:\{[^{}]*\}[^()]*)*)\)\)\s*([²³⁴⁵⁶⁷⁸⁹]|\^[0-9]+|\^\{[0-9]+\})?/gi,
      (match, prefix, num, den, exp) => {
        if (match.includes('\\frac')) return match;
        // Skip if already processed
        if (match.includes('\\left')) return match;
        const numClean = num.trim().replace(/−/g, '-');
        const denClean = den.trim().replace(/−/g, '-');
        // Ensure both are non-empty
        if (!numClean || !denClean) return match;
        // Preserve the prefix (R = or just =)
        const prefixClean = prefix.trim();
        let result = `${prefixClean} \\left(\\frac{${numClean}}{${denClean}}\\right)`;
        if (exp) {
          if (exp === '²') result += '^{2}';
          else if (exp === '³') result += '^{3}';
          else if (exp === '⁴') result += '^{4}';
          else result += exp;
        }
        return result;
      }
    );
    
    // Pattern 2a: (expression) / (expression) - HIGHEST PRIORITY for parenthetical divisions
    // Matches: (Vin × ΔR) / (4R), (a + b) / (c + d), etc.
    // This must come BEFORE Pattern 2b to catch both sides with parentheses
    cleaned = cleaned.replace(
      /\(([^()]+)\)\s*\/\s*\(([^()]+)\)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Skip if already has \left or \right commands
        if (/\\left|\\right/.test(match)) return match;
        // Convert: (Vin × ΔR) / (4R) → \frac{Vin \times \Delta R}{4R}
        return convertFraction(num.trim(), den.trim());
      }
    );
    
    // Pattern 2b: numerator/(parenthetical denominator) - CRITICAL for 1/(ρcₚV)
    // Matches: 1/(abc), 2/(x+y), number/(anything in parentheses)
    // Also handles nested: Eartery / (Eartery + Etissue)
    cleaned = cleaned.replace(
      /(\d+|[A-Za-z0-9\\{}_\^]+)\s*\/\s*\(([^()]+)\)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Handle nested parentheses in denominator - convert inner divisions first
        // But don't skip if it's a simple addition/subtraction
        if (den.includes('/') && !den.includes('\\frac')) {
          // Check if it's a simple expression like "Eartery + Etissue" (no nested division)
          if (!den.match(/\([^)]*\/[^)]*\)/)) {
            // It's safe to convert
            // Converting parenthetical fraction
            return convertFraction(num, den);
          }
          return match; // Skip complex nested cases for now
        }
        // console.log('🎯 Converting parenthetical fraction:', { match, num, den });
        // Convert: 1/(ρcₚV) → \frac{1}{\rho c_p V}
        return convertFraction(num, den);
      }
    );
    
    // Pattern 2c: variable / (expression) - Handles Eartery / (Eartery + Etissue)
    // This handles cases where numerator is a variable without parentheses
    cleaned = cleaned.replace(
      /([A-Za-z0-9\\{}_\^]+)\s*\/\s*\(([^()]+)\)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Skip if denominator has nested division (will be handled separately)
        if (den.includes('/') && !den.includes('\\frac')) {
          // But still convert if it's a simple case
          if (!den.match(/\([^)]*\/[^)]*\)/)) {
            return convertFraction(num.trim(), den.trim());
          }
          return match;
        }
        // Converting variable/parenthetical fraction
        // Convert: Eartery / (Eartery + Etissue) → \frac{E_{artery}}{E_{artery} + E_{tissue}}
        return convertFraction(num.trim(), den.trim());
      }
    );
    
    // Pattern 2d: (expression)/denominator (non-parenthetical, single parentheses)
    cleaned = cleaned.replace(
      /\(([^()]+)\)\s*\/\s*([A-Za-z0-9\\{}_\^I]+)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        if (num.includes('/') && !num.includes('\\frac')) return match;
        // Skip if already has \left or \right commands
        if (/\\left|\\right/.test(match)) return match;
        // Don't wrap in \left() if it's already a fraction
        return convertFraction(num.trim(), den.trim());
      }
    );
    
    // Pattern 2.7: CRITICAL - Handle Δθ = (π × Δn × d) / λ AFTER Greek conversion
    // Pattern: \Delta\theta = (\pi \times \Delta n \times d) / \lambda
    // After Greek conversion, variables will be in LaTeX form
    cleaned = cleaned.replace(
      /\\Delta\\theta\s*=\s*\(\s*\\pi\s*\\times\s*\\Delta\s*n\s*\\times\s*d\s*\)\s*\/\s*\\lambda/gi,
      (match) => {
        if (match.includes('\\frac')) return match;
        const result = `\\Delta\\theta = \\frac{\\pi \\times \\Delta n \\times d}{\\lambda}`;
        console.error('✅ [CONVERTER STEP 2.7] Δθ pattern matched after Greek conversion:', match);
        console.error('✅ [CONVERTER STEP 2.7] Converted to:', result);
        return result;
      }
    );
    
    // Also handle with \left and \right delimiters if already partially converted
    cleaned = cleaned.replace(
      /\\Delta\\theta\s*=\s*\\left\(\s*\\pi\s*\\times\s*\\Delta\s*n\s*\\times\s*d\s*\\right\)\s*\/\s*\\lambda/gi,
      (match) => {
        if (match.includes('\\frac')) return match;
        const result = `\\Delta\\theta = \\frac{\\pi \\times \\Delta n \\times d}{\\lambda}`;
        return result;
      }
    );
    
    // Pattern 2.8: CRITICAL - Handle DR = 20 × log_{10}(Smax / Smin) AFTER subscript conversion
    // Pattern: DR = number × log_{10}(variable / variable)
    // Handle cases where variables might have subscripts like S_max, S_min
    // More flexible pattern to capture any variable names including subscripts
    cleaned = cleaned.replace(
      /DR\s*=\s*(\d+)\s*[×\*]\s*log_\{10\}\s*\(\s*([A-Za-z][A-Za-z0-9_]*)\s*\/\s*([A-Za-z][A-Za-z0-9_]*)\s*\)/gi,
      (match, number, numVar, denVar) => {
        // Clean up the variables - preserve subscripts
        const cleanNum = numVar.trim();
        const cleanDen = denVar.trim();
        console.error('🔍 [CONVERTER STEP 2.8] DR pattern matched:', match);
        console.error('🔍 [CONVERTER STEP 2.8] NumVar:', cleanNum, 'DenVar:', cleanDen);
        // Only convert if not already a proper LaTeX fraction
        if (!match.includes('\\frac')) {
          const result = `DR = ${number} \\times \\log_{10}\\left(\\frac{${cleanNum}}{${cleanDen}}\\right)`;
          console.error('✅ [CONVERTER STEP 2.8] Converted to:', result);
          return result;
        }
        console.error('⏭️ [CONVERTER STEP 2.8] Already has \\frac, skipping');
        return match;
      }
    );
    
    // Pattern 2.9: CRITICAL - Handle tan θB = n_2 / n_1 AFTER subscript conversion
    // This handles the equation when subscripts are already converted to LaTeX
    // Pattern: tan θ B = n_2 / n_1 or tan θB = n_2 / n_1
    cleaned = cleaned.replace(
      /tan\s*θ\s*([A-Z])\s*=\s*([a-zA-Z])_\{2\}\s*\/\s*([a-zA-Z])_\{1\}/gi,
      (match, thetaSub, numVar, denVar) => {
        return `\\tan \\theta_{${thetaSub}} = \\frac{${numVar}_{2}}{${denVar}_{1}}`;
      }
    );
    // Also handle direct: tan θB = n_2 / n_1 (no space between θ and B)
    cleaned = cleaned.replace(
      /tan\s*θ([A-Z])\s*=\s*([a-zA-Z])_\{2\}\s*\/\s*([a-zA-Z])_\{1\}/gi,
      (match, thetaSub, numVar, denVar) => {
        return `\\tan \\theta_{${thetaSub}} = \\frac{${numVar}_{2}}{${denVar}_{1}}`;
      }
    );
    
    // Pattern 3: Square bracket fractions - [expression]/denominator
    cleaned = cleaned.replace(
      /\[([^\[\]]+)\]\s*\/\s*([A-Za-z0-9\\{}_\^I]+)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Skip if already has \left or \right commands
        if (/\\left|\\right/.test(match)) return match;
        return `\\left[${convertFraction(num, den)}\\right]`;
      }
    );
    
    // Pattern 4: Fractions with negative signs (non-derivatives)
    cleaned = cleaned.replace(
      /([−-])\s*([A-Za-z0-9\\{}_\^]+)\s*\/\s*([A-Za-z0-9\\{}_\^²³⁴⁵⁶⁷⁸⁹⁰]+)/g,
      (match, sign, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Skip if derivative (starts with d, D, ∂)
        if (num.match(/^[dD]/) || num.includes('\\partial')) return match;
        // Skip simple variable divisions like -a/b
        if (num.length === 1 && den.length === 1 && /[a-z]/.test(num) && /[a-z]/.test(den)) return match;
        return `-${convertFraction(num, den)}`;
      }
    );
    
    // Pattern 5: Fractions after operators: × 1/β², + Z/A
    cleaned = cleaned.replace(
      /([×+\-\\times])\s+([A-Za-z0-9\\{}_\^²³⁴⁵⁶⁷⁸⁹⁰]+)\s*\/\s*([A-Za-z0-9\\{}_\^²³⁴⁵⁶⁷⁸⁹⁰]+)/g,
      (match, op, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Skip simple variable divisions
        const numClean = num.replace(/[^A-Za-z0-9]/g, '');
        const denClean = den.replace(/[^A-Za-z0-9]/g, '');
        if (numClean.length === 1 && denClean.length === 1 && /[a-z]/.test(numClean) && /[a-z]/.test(denClean)) {
          return match;
        }
        return `${op} ${convertFraction(num, den)}`;
      }
    );
    
    // Pattern 5.5: Fractions with LaTeX Greek letters (CRITICAL for physics)
    // This handles: \Delta P / \Delta x → \frac{\Delta P}{\Delta x}
    // Must come BEFORE the general pattern to catch LaTeX commands
    // Match: \Delta P / \Delta x (LaTeX command + space + variable)
    cleaned = cleaned.replace(
      /(\\[A-Za-z]+\s+[A-Za-z0-9_^]+)\s*\/\s*(\\[A-Za-z]+\s+[A-Za-z0-9_^]+)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Convert: \Delta P / \Delta x → \frac{\Delta P}{\Delta x}
        // Converting LaTeX fraction (DeltaP/Deltax)
        return convertFraction(num.trim(), den.trim());
      }
    );
    
    // Pattern 5.6: Fractions with mixed LaTeX and regular variables
    // Handles: \Delta P / x or P / \Delta x or \Delta P / 2
    cleaned = cleaned.replace(
      /(\\[A-Za-z]+\s+[A-Za-z0-9_^]+|[A-Za-z0-9_^]+)\s*\/\s*(\\[A-Za-z]+\s+[A-Za-z0-9_^]+|[A-Za-z0-9_^]+)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Only convert if at least one side has a LaTeX command with space (like \Delta P)
        if ((num.includes('\\') && num.includes(' ')) || (den.includes('\\') && den.includes(' '))) {
          // Converting mixed LaTeX fraction
          return convertFraction(num.trim(), den.trim());
        }
        return match;
      }
    );
    
    // Pattern 5.9: CRITICAL - Handle simple variable fractions with subscripts: n_2 / n_1
    // This must come BEFORE Pattern 6 to properly handle subscripts in fractions
    // Pattern: variable_{number} / variable_{number}
    cleaned = cleaned.replace(
      /([a-zA-Z])_\{(\d+)\}\s*\/\s*([a-zA-Z])_\{(\d+)\}/g,
      (match, numVar, numSub, denVar, denSub) => {
        if (match.includes('\\frac')) return match;
        return `\\frac{${numVar}_{${numSub}}}{${denVar}_{${denSub}}}`;
      }
    );
    
    // Pattern 6: General fractions - CATCH ALL
    // For physics equations, convert ALL divisions to fractions for proper display
    cleaned = cleaned.replace(
      /([A-Za-z0-9\\{}_\^²³⁴⁵⁶⁷⁸⁹⁰]+)\s*\/\s*([A-Za-z0-9\\{}_\^²³⁴⁵⁶⁷⁸⁹⁰]+)/g,
      (match, num, den) => {
        if (match.includes('://') || match.includes('www.')) return match;
        if (match.includes('\\frac')) return match;
        // Convert ALL fractions - physics equations need proper fraction display
        // Convert all other divisions to fractions
        return convertFraction(num, den);
      }
    );
    
    if (cleaned === before) break; // No more changes
  }
  
  // STEP 4: Convert remaining Greek letters (after fractions to preserve β², γ², etc.)
  // Note: Unicode Delta (Δ) with letters was already handled in STEP 2.5
  // This converts standalone Greek letters
  cleaned = convertUnicodeToLatex(cleaned);
  
  // STEP 4a.1: CRITICAL - Fix malformed LaTeX commands immediately after Greek conversion
  // This catches malformed commands that might be created during conversion
  // Fix Delta patterns: \deltan → \Delta n, \Deltan → \Delta n
  cleaned = cleaned.replace(/\\deltan\b/gi, '\\Delta n');
  cleaned = cleaned.replace(/\\Deltan\b/gi, '\\Delta n');
  
  // Fix mu patterns: \mut → \mu_t, \mus → \mu_s, \mur → \mu_r, \mu0 → \mu_0
  cleaned = cleaned.replace(/\\mut\b/gi, '\\mu_{t}');
  cleaned = cleaned.replace(/\\mus\b/gi, '\\mu_{s}');
  cleaned = cleaned.replace(/\\mur\b/gi, '\\mu_{r}');
  cleaned = cleaned.replace(/\\mu0\b/gi, '\\mu_{0}');
  
  // Fix epsilon patterns: \epsilonr → \epsilon_r, \epsilon0 → \epsilon_0
  cleaned = cleaned.replace(/\\epsilonr\b/gi, '\\epsilon_{r}');
  cleaned = cleaned.replace(/\\epsilon0\b/gi, '\\epsilon_{0}');
  
  // Fix theta patterns: \thetaB → \theta_{B}, \theta1 → \theta_{1}
  cleaned = cleaned.replace(/\\theta([A-Z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    return `\\theta_{${sub}}`;
  });
  
  // STEP 4a: Fix any remaining Delta issues (standalone Δ that wasn't caught)
  // Only convert if not already part of \Delta command
  if (cleaned.includes('Δ') && !cleaned.includes('\\Delta')) {
    // Convert standalone Δ to \Delta (with space if followed by letter)
    cleaned = cleaned.replace(/Δ([A-Za-z])/g, '\\Delta $1');
    cleaned = cleaned.replace(/Δ([0-9_])/g, '\\Delta $1');
    // Convert standalone Δ (no following letter) to \Delta
    cleaned = cleaned.replace(/Δ(?!\w)/g, '\\Delta');
  }
  
  // STEP 4a.5: Fix any \DeltaP, \Deltax that should be \Delta P, \Delta x
  // This fixes cases where Delta was converted without proper spacing
  cleaned = cleaned.replace(/\\Delta([A-Z])([a-z]*)/g, '\\Delta $1$2');
  cleaned = cleaned.replace(/\\Delta([a-z]+)/g, '\\Delta $1');
  cleaned = cleaned.replace(/\\Delta([0-9_]+)/g, '\\Delta $1');
  
  // STEP 4a.7: Fix all Greek letters that might be missing spaces before variables
  // Ensure proper spacing: \gamma sv → \gamma_{sv}, \epsilon r → \epsilon_r
  // Handle both single letters and multiple letters as subscripts
  // EXCLUDE: \pi (pi should multiply, not subscript - 2πd means 2*π*d, not π_d)
  cleaned = cleaned.replace(/\\(gamma|alpha|beta|delta|theta|lambda|sigma|omega|mu|nu|rho|tau|phi|chi|psi|epsilon|zeta|eta|iota|kappa|xi|upsilon)\s+([a-z0-9]{2,})/g, '\\$1_{$2}');
  
  // STEP 4a.7b: Fix cases where Greek letter is directly followed by letter (no space)
  // \epsilonr → \epsilon_r, \mu0 → \mu_0, \epsilon0 → \epsilon_0
  // Only match if NOT already a subscript (avoid matching \epsilon_{r})
  // EXCLUDE: \pi (pi should multiply, not subscript)
  cleaned = cleaned.replace(/\\(epsilon|mu|alpha|beta|gamma|delta|theta|lambda|sigma|omega|nu|rho|tau|phi|chi|psi|zeta|eta|iota|kappa|xi|upsilon)([a-z0-9])(?![_\{])/g, '\\$1_{$2}');
  
  // STEP 4a.8: Fix partial derivatives - ensure proper formatting
  // Fix \partialf → \partial f, \partial^2f → \partial^2 f
  cleaned = cleaned.replace(/\\partial([A-Za-z])/g, '\\partial $1');
  cleaned = cleaned.replace(/\\partial\^([0-9]+)([A-Za-z])/g, '\\partial^{$1} $2');
  
  // STEP 4a.6: Fix partial derivatives that might have spacing issues
  // Ensure \partial f, \partial x have proper spacing
  cleaned = cleaned.replace(/\\partial([A-Za-z0-9])/g, '\\partial $1');
  // Fix \partial^2 f → \partial^2 f (with space)
  cleaned = cleaned.replace(/\\partial\^([0-9]+)([A-Za-z0-9])/g, '\\partial^{$1} $2');
  
  // STEP 4b: Re-process fractions with LaTeX Greek letters and commands
  // This catches cases like: 1/(ρcₚV) after ρ → \rho conversion
  // Also handles: \Delta P / \Delta x → \frac{\Delta P}{\Delta x}
  for (let i = 0; i < 5; i++) {
    const beforeLatex = cleaned;
    
    // Pattern: number or variable / (LaTeX expression in parentheses)
    cleaned = cleaned.replace(
      /(\d+|[A-Za-z0-9]+)\s*\/\s*\(([^()]*(?:\\[a-z]+|[\{}_\^])[^()]*)\)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Converting LaTeX parenthetical fraction
        // Convert: 1/(\rho c_p V) → \frac{1}{\rho c_p V}
        return convertFraction(num, den);
      }
    );
    
    // Pattern: LaTeX variable / (expression)
    cleaned = cleaned.replace(
      /(\\[a-z]+)\s*\/\s*\(([^()]+)\)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        return convertFraction(num, den);
      }
    );
    
    // CRITICAL: Pattern for LaTeX expressions with spaces (like \Delta P / \Delta x)
    // Match: \Delta P / \Delta x → \frac{\Delta P}{\Delta x}
    cleaned = cleaned.replace(
      /(\\[A-Za-z]+\s+[A-Za-z0-9_^]+)\s*\/\s*(\\[A-Za-z]+\s+[A-Za-z0-9_^]+)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Converting LaTeX fraction with spaces
        return convertFraction(num.trim(), den.trim());
      }
    );
    
    // Pattern: LaTeX command / LaTeX command (e.g., \Delta P / \Delta x)
    cleaned = cleaned.replace(
      /(\\[A-Za-z]+\s*[A-Za-z0-9_^]*)\s*\/\s*(\\[A-Za-z]+\s*[A-Za-z0-9_^]*)/g,
      (match, num, den) => {
        if (match.includes('\\frac') || match.includes('://')) return match;
        // Skip if it's a simple single command without variable
        if (!num.match(/\s/) && !den.match(/\s/)) {
          // Check if it's a simple division of commands
          const numClean = num.replace(/\\[a-z]+/gi, '').trim();
          const denClean = den.replace(/\\[a-z]+/gi, '').trim();
          if (!numClean && !denClean) {
            // Both are just commands, convert to fraction
            return convertFraction(num.trim(), den.trim());
          }
        }
        // Converting LaTeX command fraction
        return convertFraction(num.trim(), den.trim());
      }
    );
    
    if (cleaned === beforeLatex) break;
  }
  
  // STEP 5: Handle trigonometric functions and logarithms
  // CRITICAL: Handle log₁₀ or log_{10} patterns FIRST before general log conversion
  // Pattern: log₁₀(...) or log_{10}(...)
  cleaned = cleaned.replace(/\blog₁₀\s*\(/gi, '\\log_{10}\\left(');
  cleaned = cleaned.replace(/\blog_\{10\}\s*\(/gi, '\\log_{10}\\left(');
  
  // Handle functions with parentheses first
  cleaned = cleaned.replace(/\b(ln|log)\s*\(/g, '\\$1\\left(');
  cleaned = cleaned.replace(/\b(sin|cos|tan|sec|csc|cot)\s*\(/g, '\\$1\\left(');
  cleaned = cleaned.replace(/\b(exp)\s*\(/g, '\\exp\\left(');
  
  // CRITICAL: After converting functions with \left(, find matching closing parens and convert to \right)
  // This handles cases like \log_{10}\left(Smax / Smin) → \log_{10}\left(\frac{Smax}{Smin}\right)
  // Use balanced parentheses matching to find the correct closing paren
  let searchPos = 0;
  while (searchPos < cleaned.length) {
    // Find function with \left(
    const funcMatch = cleaned.substring(searchPos).match(/\\(log_\{10\}|ln|log|sin|cos|tan|sec|csc|cot|exp)\\left\(/);
    if (!funcMatch) break;
    
    const funcStart = searchPos + funcMatch.index;
    const funcEnd = funcStart + funcMatch[0].length;
    
    // Find matching closing paren using balanced matching
    let depth = 1;
    let pos = funcEnd;
    let foundMatch = false;
    
    while (pos < cleaned.length && depth > 0) {
      // Skip escaped characters (like \{, \}, etc.)
      if (cleaned[pos] === '\\' && pos + 1 < cleaned.length) {
        pos += 2;
        continue;
      }
      
      if (cleaned[pos] === '(') depth++;
      else if (cleaned[pos] === ')') {
        depth--;
        if (depth === 0) {
          // Found matching closing paren
          // Check if it's already \right)
          if (pos < 6 || cleaned.substring(pos - 6, pos + 1) !== '\\right)') {
            // Replace ) with \right)
            cleaned = cleaned.substring(0, pos) + '\\right)' + cleaned.substring(pos + 1);
            foundMatch = true;
          }
          break;
        }
      }
      pos++;
    }
    
    if (!foundMatch && depth === 0) {
      searchPos = pos + 1;
    } else {
      searchPos = funcEnd;
    }
  }
  
  // STEP 5a: Handle cosθ, sinθ, tanθ BEFORE Greek conversion
  // Convert cosθ → \cos \theta, sinθ → \sin \theta, etc.
  // CRITICAL: Handle tan thetaB, sin theta1, etc. where letter after theta is a subscript
  // Pattern: tan thetaB → \tan \theta_{B}, sin theta1 → \sin \theta_{1}
  cleaned = cleaned.replace(/\btan\s+theta([A-Z0-9])/gi, (match, sub) => {
    return `\\tan \\theta_{${sub}}`;
  });
  cleaned = cleaned.replace(/\bsin\s+theta([A-Z0-9])/gi, (match, sub) => {
    return `\\sin \\theta_{${sub}}`;
  });
  cleaned = cleaned.replace(/\bcos\s+theta([A-Z0-9])/gi, (match, sub) => {
    return `\\cos \\theta_{${sub}}`;
  });
  // Greek letter mapping for direct conversion
  const greekMap = {
    'α': '\\alpha', 'β': '\\beta', 'γ': '\\gamma', 'δ': '\\delta',
    'ε': '\\epsilon', 'ζ': '\\zeta', 'η': '\\eta', 'θ': '\\theta',
    'ι': '\\iota', 'κ': '\\kappa', 'λ': '\\lambda', 'μ': '\\mu',
    'ν': '\\nu', 'ξ': '\\xi', 'π': '\\pi', 'ρ': '\\rho',
    'σ': '\\sigma', 'τ': '\\tau', 'υ': '\\upsilon', 'φ': '\\phi',
    'χ': '\\chi', 'ψ': '\\psi', 'ω': '\\omega',
    'Α': 'A', 'Β': 'B', 'Γ': '\\Gamma', 'Δ': '\\Delta',
    'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Θ': '\\Theta',
    'Ι': 'I', 'Κ': 'K', 'Λ': '\\Lambda', 'Μ': 'M',
    'Ν': 'N', 'Ξ': '\\Xi', 'Ο': 'O', 'Π': '\\Pi',
    'Ρ': 'P', 'Σ': '\\Sigma', 'Τ': 'T', 'Υ': '\\Upsilon',
    'Φ': '\\Phi', 'Χ': 'X', 'Ψ': '\\Psi', 'Ω': '\\Omega',
  };
  
  cleaned = cleaned.replace(/\bcos([α-ωΑ-Ω])/g, (match, greek) => {
    return `\\cos ${greekMap[greek] || greek}`;
  });
  cleaned = cleaned.replace(/\bsin([α-ωΑ-Ω])/g, (match, greek) => {
    return `\\sin ${greekMap[greek] || greek}`;
  });
  // CRITICAL: Handle tan thetaB, sin theta1, etc. where letter after theta is a subscript
  // Pattern: tan thetaB → \tan \theta_{B}, sin theta1 → \sin \theta_{1}
  cleaned = cleaned.replace(/\btan\s+theta([A-Z0-9])/gi, (match, sub) => {
    return `\\tan \\theta_{${sub}}`;
  });
  cleaned = cleaned.replace(/\bsin\s+theta([A-Z0-9])/gi, (match, sub) => {
    return `\\sin \\theta_{${sub}}`;
  });
  cleaned = cleaned.replace(/\bcos\s+theta([A-Z0-9])/gi, (match, sub) => {
    return `\\cos \\theta_{${sub}}`;
  });
  
  cleaned = cleaned.replace(/\btan([α-ωΑ-Ω])/g, (match, greek) => {
    return `\\tan ${greekMap[greek] || greek}`;
  });
  cleaned = cleaned.replace(/\bsec([α-ωΑ-Ω])/g, (match, greek) => {
    return `\\sec ${greekMap[greek] || greek}`;
  });
  cleaned = cleaned.replace(/\bcsc([α-ωΑ-Ω])/g, (match, greek) => {
    return `\\csc ${greekMap[greek] || greek}`;
  });
  cleaned = cleaned.replace(/\bcot([α-ωΑ-Ω])/g, (match, greek) => {
    return `\\cot ${greekMap[greek] || greek}`;
  });
  
  // STEP 5b: Fix cos\theta, sin\theta, etc. that might have been converted incorrectly
  // After Greek conversion, fix patterns like cos\theta → \cos \theta
  // Also handle subscript patterns: \theta B → \theta_{B}, \thetaB → \theta_{B}
  cleaned = cleaned.replace(/\bcos\\([a-z]+)\s+([A-Z])/g, '\\cos \\$1_{$2}');
  cleaned = cleaned.replace(/\bsin\\([a-z]+)\s+([A-Z])/g, '\\sin \\$1_{$2}');
  cleaned = cleaned.replace(/\btan\\([a-z]+)\s+([A-Z])/g, '\\tan \\$1_{$2}');
  cleaned = cleaned.replace(/\bsec\\([a-z]+)\s+([A-Z])/g, '\\sec \\$1_{$2}');
  cleaned = cleaned.replace(/\bcsc\\([a-z]+)\s+([A-Z])/g, '\\csc \\$1_{$2}');
  cleaned = cleaned.replace(/\bcot\\([a-z]+)\s+([A-Z])/g, '\\cot \\$1_{$2}');
  
  // Handle patterns like tan\thetaB → \tan \theta_{B} (no space, direct letter after)
  cleaned = cleaned.replace(/\b(tan|sin|cos|sec|csc|cot)\s*\\theta([A-Z])/g, '\\$1 \\theta_{$2}');
  
  // Standard fixes (without subscripts)
  cleaned = cleaned.replace(/\bcos\\([a-z]+)/g, '\\cos \\$1');
  cleaned = cleaned.replace(/\bsin\\([a-z]+)/g, '\\sin \\$1');
  cleaned = cleaned.replace(/\btan\\([a-z]+)/g, '\\tan \\$1');
  cleaned = cleaned.replace(/\bsec\\([a-z]+)/g, '\\sec \\$1');
  cleaned = cleaned.replace(/\bcsc\\([a-z]+)/g, '\\csc \\$1');
  cleaned = cleaned.replace(/\bcot\\([a-z]+)/g, '\\cot \\$1');
  
  // STEP 6: Scale brackets around fractions and complex expressions
  // IMPORTANT: Only wrap expressions that don't already have \left or \right
  for (let i = 0; i < 3; i++) { // Reduced iterations to prevent over-wrapping
    const beforeScaling = cleaned;
    
    // Helper function to check if content already has \left or \right commands
    const hasLeftRight = (str) => {
      return /\\left|\\right/.test(str);
    };
    
    // Scale parentheses around fractions - but only if content doesn't contain \left or \right
    cleaned = cleaned.replace(
      /\(([^()]*\\frac[^()]*)\)/g,
      (match, content) => {
        // Skip if already wrapped or if content contains \left or \right
        if (match.includes('\\left(') || hasLeftRight(content)) return match;
        return `\\left(${content}\\right)`;
      }
    );
    
    // Scale square brackets around fractions - but only if content doesn't contain \left or \right
    cleaned = cleaned.replace(
      /\[([^\[\]]*\\frac[^\[\]]*)\]/g,
      (match, content) => {
        // Skip if already wrapped or if content contains \left or \right
        if (match.includes('\\left[') || hasLeftRight(content)) return match;
        return `\\left[${content}\\right]`;
      }
    );
    
    // Scale parentheses around complex expressions - but only if content doesn't contain \left or \right
    cleaned = cleaned.replace(
      /\(([^()]*(?:\\times|\\sum|\\int|\\sqrt|\\ln|\\log|\\cdot)[^()]*)\)/g,
      (match, content) => {
        // Skip if already wrapped or if content contains \left or \right
        if (match.includes('\\left(') || hasLeftRight(content)) return match;
        return `\\left(${content}\\right)`;
      }
    );
    
    // REMOVED: The pattern that was wrapping content that already had \left and \right
    // This was causing the \left\left\left... issue
    
    if (cleaned === beforeScaling) break;
  }
  
  // STEP 6b: Clean up any redundant \left\left or \right\right patterns
  // This is a safety net in case any slipped through
  // Recursively remove redundant patterns until no more changes occur
  for (let cleanupPass = 0; cleanupPass < 10; cleanupPass++) {
    const beforeCleanup = cleaned;
    
    // Handle patterns like \left\left(, \left\left[, \left\left\{, etc.
    cleaned = cleaned.replace(/\\left\\left(\(|\[|\{)/g, '\\left$1');
    cleaned = cleaned.replace(/\\right\\right(\)|\]|\})/g, '\\right$1');
    
    // Handle patterns where \left or \right appears multiple times consecutively
    cleaned = cleaned.replace(/\\left\\left+/g, '\\left');
    cleaned = cleaned.replace(/\\right\\right+/g, '\\right');
    
    // Handle nested patterns like \left\left(\frac{...}\right\right)
    cleaned = cleaned.replace(/\\left\\left\(/g, '\\left(');
    cleaned = cleaned.replace(/\\right\\right\)/g, '\\right)');
    cleaned = cleaned.replace(/\\left\\left\[/g, '\\left[');
    cleaned = cleaned.replace(/\\right\\right\]/g, '\\right]');
    cleaned = cleaned.replace(/\\left\\left\{/g, '\\left{');
    cleaned = cleaned.replace(/\\right\\right\}/g, '\\right}');
    
    // Handle cases where there are multiple \left before a bracket
    cleaned = cleaned.replace(/(\\left)+\(/g, '\\left(');
    cleaned = cleaned.replace(/(\\right)+\)/g, '\\right)');
    cleaned = cleaned.replace(/(\\left)+\[/g, '\\left[');
    cleaned = cleaned.replace(/(\\right)+\]/g, '\\right]');
    cleaned = cleaned.replace(/(\\left)+\{/g, '\\left{');
    cleaned = cleaned.replace(/(\\right)+\}/g, '\\right}');
    
    if (cleaned === beforeCleanup) break; // No more changes
  }
  
  // STEP 7: Handle text subscripts
  // Fix text subscripts: S_max → S_{\text{max}}
  // But avoid double conversion: S_{\text{max}} should stay as is
  cleaned = cleaned.replace(/([A-Z])_\{([a-z]{2,})\}(?!\})/g, '$1_{\\text{$2}}');
  // Fix already converted ones that might have issues: S_{\text}{max}} → S_{\text{max}}
  cleaned = cleaned.replace(/([A-Z])_\{\\text\}\{([^}]+)\}\}/g, '$1_{\\text{$2}}');
  
  // STEP 8: Clean up spacing
  cleaned = cleaned.replace(/\s*=\s*/g, ' = ');
  cleaned = cleaned.replace(/\s*\+\s*/g, ' + ');
  cleaned = cleaned.replace(/\s*-\s*/g, ' - ');
  cleaned = cleaned.replace(/\s*\\times\s*/g, ' \\times ');
  cleaned = cleaned.replace(/\s+/g, ' ');
  
  // STEP 8.5: CRITICAL - Fix malformed LaTeX commands (comprehensive fix)
  // This handles cases where Greek letters are incorrectly concatenated with following letters
  // Based on comprehensive LaTeX error prevention guide
  
  // Fix Delta patterns: \deltan → \Delta n, \Deltan → \Delta n (Delta is uppercase, n is separate variable)
  cleaned = cleaned.replace(/\\deltan\b/gi, '\\Delta n');
  cleaned = cleaned.replace(/\\Deltan\b/gi, '\\Delta n');
  cleaned = cleaned.replace(/\\Delta([A-Z])([a-z]*)\b/g, '\\Delta $1$2'); // \DeltaP → \Delta P
  cleaned = cleaned.replace(/\\Delta([a-z]+)\b/g, '\\Delta $1'); // \Deltax → \Delta x
  
  // Fix mu patterns: \mut → \mu_t, \mus → \mu_s, \mur → \mu_r, \mu0 → \mu_0
  cleaned = cleaned.replace(/\\mut\b/gi, '\\mu_{t}');
  cleaned = cleaned.replace(/\\mus\b/gi, '\\mu_{s}');
  cleaned = cleaned.replace(/\\mur\b/gi, '\\mu_{r}');
  cleaned = cleaned.replace(/\\mu0\b/gi, '\\mu_{0}');
  cleaned = cleaned.replace(/\\mu([a-z0-9]+)\b/g, (match, sub) => {
    // Skip if already has subscript notation
    if (match.includes('_')) return match;
    return `\\mu_{${sub}}`;
  });
  
  // Fix epsilon patterns: \epsilonr → \epsilon_r, \epsilon0 → \epsilon_0
  cleaned = cleaned.replace(/\\epsilonr\b/gi, '\\epsilon_{r}');
  cleaned = cleaned.replace(/\\epsilon0\b/gi, '\\epsilon_{0}');
  cleaned = cleaned.replace(/\\epsilon([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    return `\\epsilon_{${sub}}`;
  });
  
  // Fix theta patterns: \thetaB → \theta_{B}, \theta1 → \theta_{1}, \theta2 → \theta_{2}
  cleaned = cleaned.replace(/\\theta([A-Z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    return `\\theta_{${sub}}`;
  });
  
  // Fix alpha patterns: \alphan → \alpha n (if n is variable) or \alpha_{n} (if subscript)
  // Context-dependent: if followed by operator, it's multiplication; if in subscript context, it's subscript
  cleaned = cleaned.replace(/\\alpha([a-z])(?=\s*[=+\-×\*\/]|\s|$)/g, (match, letter) => {
    // If it's a common variable like n, x, y, z, treat as multiplication
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(letter)) {
      return `\\alpha ${letter}`;
    }
    // Otherwise treat as subscript
    return `\\alpha_{${letter}}`;
  });
  
  // Fix beta, gamma, lambda, sigma, omega patterns (similar logic)
  cleaned = cleaned.replace(/\\beta([a-z])(?=\s*[=+\-×\*\/]|\s|$)/g, (match, letter) => {
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(letter)) {
      return `\\beta ${letter}`;
    }
    return `\\beta_{${letter}}`;
  });
  
  cleaned = cleaned.replace(/\\gamma([a-z])(?=\s*[=+\-×\*\/]|\s|$)/g, (match, letter) => {
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(letter)) {
      return `\\gamma ${letter}`;
    }
    return `\\gamma_{${letter}}`;
  });
  
  cleaned = cleaned.replace(/\\lambda([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    // lambda0, lambda1, etc. should be subscripts
    if (/^[0-9]+$/.test(sub)) {
      return `\\lambda_{${sub}}`;
    }
    // lambdan, lambdax, etc. - context dependent
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(sub)) {
      return `\\lambda ${sub}`;
    }
    return `\\lambda_{${sub}}`;
  });
  
  cleaned = cleaned.replace(/\\sigma([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    if (/^[0-9]+$/.test(sub)) {
      return `\\sigma_{${sub}}`;
    }
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(sub)) {
      return `\\sigma ${sub}`;
    }
    return `\\sigma_{${sub}}`;
  });
  
  cleaned = cleaned.replace(/\\omega([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    if (/^[0-9]+$/.test(sub)) {
      return `\\omega_{${sub}}`;
    }
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(sub)) {
      return `\\omega ${sub}`;
    }
    return `\\omega_{${sub}}`;
  });
  
  // Fix other common Greek letter patterns
  cleaned = cleaned.replace(/\\rho([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    if (/^[0-9]+$/.test(sub)) {
      return `\\rho_{${sub}}`;
    }
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(sub)) {
      return `\\rho ${sub}`;
    }
    return `\\rho_{${sub}}`;
  });
  
  cleaned = cleaned.replace(/\\tau([a-z0-9]+)\b/g, (match, sub) => {
    if (match.includes('_')) return match;
    if (/^[0-9]+$/.test(sub)) {
      return `\\tau_{${sub}}`;
    }
    if (['n', 'x', 'y', 'z', 't', 'p', 'v'].includes(sub)) {
      return `\\tau ${sub}`;
    }
    return `\\tau_{${sub}}`;
  });
  
  // Fix uppercase Greek patterns: \Gamman → \Gamma n, \Deltan → \Delta n (already handled above)
  cleaned = cleaned.replace(/\\Gamma([a-z]+)\b/g, '\\Gamma $1');
  cleaned = cleaned.replace(/\\Theta([a-z]+)\b/g, '\\Theta $1');
  cleaned = cleaned.replace(/\\Lambda([a-z]+)\b/g, '\\Lambda $1');
  cleaned = cleaned.replace(/\\Sigma([a-z]+)\b/g, '\\Sigma $1');
  cleaned = cleaned.replace(/\\Omega([a-z]+)\b/g, '\\Omega $1');
  
  // STEP 9: Final cleanup - Fix any remaining Greek letter + letter patterns
  // This catches cases like \epsilonr, \mu0, \alpha0, \thetaB that might have been missed
  // Match: \greekletter + uppercase letter/number (not already subscripted) - like \thetaB → \theta_{B}
  cleaned = cleaned.replace(/\\(epsilon|mu|alpha|beta|gamma|delta|theta|lambda|sigma|omega|nu|rho|tau|phi|chi|psi|zeta|eta|iota|kappa|xi|upsilon)([A-Z0-9])(?![_\{])/g, '\\$1_{$2}');
  // Match: \greekletter + lowercase letter/number (not already subscripted)
  cleaned = cleaned.replace(/\\(epsilon|mu|alpha|beta|gamma|delta|theta|lambda|sigma|omega|nu|rho|tau|phi|chi|psi|zeta|eta|iota|kappa|xi|upsilon)([a-z0-9])(?![_\{])/g, '\\$1_{$2}');
  
  // STEP 10: Final validation - Balance \left and \right commands
  // Use stack-based matching to properly handle nested structures
  const bracketPairs = {
    '(': ')',
    '[': ']',
    '{': '}'
  };
  
  // Find all \left and \right commands
  const commands = [];
  let pos = 0;
  while (pos < cleaned.length) {
    if (cleaned.substr(pos, 5) === '\\left') {
      const bracket = cleaned[pos + 5];
      if (bracket === '(' || bracket === '[' || bracket === '{') {
        commands.push({ type: 'left', bracket, pos });
        pos += 6;
        continue;
      }
    } else if (cleaned.substr(pos, 6) === '\\right') {
      const bracket = cleaned[pos + 6];
      if (bracket === ')' || bracket === ']' || bracket === '}') {
        commands.push({ type: 'right', bracket, pos });
        pos += 7;
        continue;
      }
    }
    pos++;
  }
  
  // Match pairs
  const stack = [];
  const toRemove = [];
  const toAdd = [];
  
  commands.forEach(cmd => {
    if (cmd.type === 'left') {
      stack.push(cmd);
    } else {
      let matched = false;
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i] && bracketPairs[stack[i].bracket] === cmd.bracket) {
          stack.splice(i, 1);
          matched = true;
          break;
        }
      }
      if (!matched) {
        toRemove.push(cmd);
      }
    }
  });
  
  stack.forEach(leftCmd => {
    toAdd.push({ bracket: bracketPairs[leftCmd.bracket] });
  });
  
  // Remove extra \right (from end)
  toRemove.sort((a, b) => b.pos - a.pos);
  toRemove.forEach(cmd => {
    const rightPattern = `\\right${cmd.bracket}`;
    if (cleaned.substr(cmd.pos, rightPattern.length) === rightPattern) {
      cleaned = cleaned.substring(0, cmd.pos) + cleaned.substring(cmd.pos + rightPattern.length);
    }
  });
  
  // Add missing \right
  toAdd.forEach(cmd => {
    cleaned += `\\right${cmd.bracket}`;
  });
  
  // STEP 11: Final cleanup and fixes
  
  // Fix double backslash: \\cos → \cos
  cleaned = cleaned.replace(/\\\\(cos|sin|tan|log|ln|exp|frac|left|right)/g, '\\$1');
  
  // Fix double subscript: _{1}_{0} → _{10}
  cleaned = cleaned.replace(/_\{(\d+)\}_\{(\d+)\}/g, '_{$1$2}');
  
  // Fix pi subscript: \pi_{d} → \pi d
  cleaned = cleaned.replace(/\\pi_\{([a-z])\}/g, '\\pi $1');
  cleaned = cleaned.replace(/\\pi_([a-z])/g, '\\pi $1');
  
  // Fix exponent with unprocessed parentheses: ^(a/b) → ^{\frac{a}{b}}
  cleaned = cleaned.replace(/\^\(([^()]+)\/([^()]+)\)/g, '^{\\frac{$1}{$2}}');
  
  // STEP 11a: Final fix for incomplete exponential expressions
  // Remove incomplete e^( expressions that weren't caught earlier
  cleaned = cleaned.replace(/e\s*\^\s*\(([^)]*)$/g, (match, expr) => {
    if (!expr || expr.trim().length < 2) {
      return 'e';
    }
    return `e^{${expr.trim()}}`;
  });
  
  // Remove incomplete variable^( expressions
  cleaned = cleaned.replace(/([A-Za-z0-9])\s*\^\s*\(([^)]*)$/g, (match, base, expr) => {
    if (match.includes('{')) return match; // Already has braces
    if (!expr || expr.trim().length < 2) {
      return base;
    }
    return `${base}^{${expr.trim()}}`;
  });
  
  // STEP 12: Final brace balancing
  const finalOpenBraces = (cleaned.match(/\{/g) || []).length;
  const finalCloseBraces = (cleaned.match(/\}/g) || []).length;
  if (finalOpenBraces > finalCloseBraces) {
    cleaned += '}'.repeat(finalOpenBraces - finalCloseBraces);
  }
  
  // FINAL STEP: Fix DR log pattern one more time if it got broken by previous conversions
  // Check for pattern like: DR = 20 \times \log_{10}\left(\frac{S_max}{} or DR = 20 \times \log_{10}\left(\frac{S_max}{S_min}
  // And ensure it's properly formatted
  cleaned = cleaned.replace(
    /DR\s*=\s*(\d+)\s*\\times\s*\\log_\{10\}\\left\(\\frac\{([^}]+)\}\{\}\s*/g,
    (match, number, numVar) => {
      // Empty denominator found - check if there's S_min or Smin after it
      const afterMatch = cleaned.substring(cleaned.indexOf(match) + match.length);
      // Try to find S_min or Smin
      const minMatch = afterMatch.match(/S[_\s]*min[_\s]*[)\}]/i);
      if (minMatch) {
        // Found S_min or Smin, reconstruct properly
        const minVar = minMatch[0].replace(/[)\}]/g, '').trim();
        return `DR = ${number} \\times \\log_{10}\\left(\\frac{${numVar}}{${minVar}}\\right)`;
      }
      return match;
    }
  );
  
  // FINAL STEP: Ensure all \left( have matching \right) for functions
  // This is a final pass to catch any cases that might have been missed
  // Specifically handles: \log_{10}\left(\frac{...}{...}) → \log_{10}\left(\frac{...}{...}\right)
  let finalSearchPos = 0;
  while (finalSearchPos < cleaned.length) {
    // Find any function with \left( that doesn't have \right) yet
    const finalFuncMatch = cleaned.substring(finalSearchPos).match(/\\(log_\{10\}|ln|log|sin|cos|tan|sec|csc|cot|exp)\\left\(/);
    if (!finalFuncMatch) break;
    
    const finalFuncStart = finalSearchPos + finalFuncMatch.index;
    const finalFuncEnd = finalFuncStart + finalFuncMatch[0].length;
    
    // Check if \right) already exists after this
    const finalAfterFunc = cleaned.substring(finalFuncEnd);
    if (finalAfterFunc.includes('\\right)')) {
      const finalRightIndex = finalAfterFunc.indexOf('\\right)');
      finalSearchPos = finalFuncEnd + finalRightIndex + 7;
      continue;
    }
    
    // Find matching closing paren (handling escaped chars)
    let finalDepth = 1;
    let finalPos = finalFuncEnd;
    let finalFound = false;
    
    while (finalPos < cleaned.length && finalDepth > 0) {
      if (cleaned[finalPos] === '\\' && finalPos + 1 < cleaned.length) {
        finalPos += 2;
        continue;
      }
      if (cleaned[finalPos] === '(') finalDepth++;
      else if (cleaned[finalPos] === ')') {
        finalDepth--;
        if (finalDepth === 0) {
          // Convert plain ) to \right)
          if (finalPos < 6 || cleaned.substring(finalPos - 6, finalPos + 1) !== '\\right)') {
            cleaned = cleaned.substring(0, finalPos) + '\\right)' + cleaned.substring(finalPos + 1);
            finalFound = true;
          }
          break;
        }
      }
      finalPos++;
    }
    
    if (finalFound) {
      finalSearchPos = finalFuncEnd;
    } else {
      finalSearchPos = finalFuncEnd + 1;
    }
  }
  
  // LaTeX conversion complete
  const finalResult = cleaned.trim();
  
  // LOG: Final output for DR equations
  if (text.includes('DR') || text.includes('log') || text.includes('Smax') || text.includes('Smin')) {
    console.error('✅ [FORMATTER] Final output:', finalResult.substring(0, 300));
  }
  
  return finalResult;
}

/**
 * MAIN FUNCTION: Convert all math equations in HTML
 * Scans entire HTML and converts equations while preserving other content
 */
export function convertMathEquationsInHTML(htmlContent, isPhysicsTopic = false) {
  if (!htmlContent || typeof htmlContent !== 'string') {
    return htmlContent;
  }
  
  // Only process physics topics
  if (!isPhysicsTopic) {
    return htmlContent;
  }
  
  // Use unified processor for comprehensive handling (if available)
  // This provides: equation detection, strong tag styling validation, automatic p tag wrapping
  try {
    // Dynamic import to avoid circular dependencies
    const unifiedModule = require('./unifiedEquationProcessor');
    if (unifiedModule && unifiedModule.unifiedEquationProcessor) {
      return unifiedModule.unifiedEquationProcessor(htmlContent, isPhysicsTopic);
    }
  } catch (e) {
    // Fallback to original processing if unified processor not available
    // This is expected in some build environments
  }
  
  // Scanning HTML for equations...
  
  let result = htmlContent;
  
  // Pattern 1: <strong> tags (equations often emphasized)
  // SIMPLIFIED: Just check if it's an equation, convert it, and mark for block display
  result = result.replace(/<strong[^>]*>(.*?)<\/strong>/gis, (match, content) => {
    // Remove any nested HTML tags for processing
    const cleanContent = content.replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' ');
    
    // Simple check: Is this an equation? (Unicode μ, malformed LaTeX, or standard equation patterns)
    const hasUnicodeMu = /μ[a-z0-9₀-₉ₐ-ₜ]/.test(cleanContent);
    const hasMalformedLatex = /\\mut|\\mus|\\mur|\\mu0|\\mu_[a-z0-9]|\\deltan|\\Deltan|\\epsilonr|\\epsilon0/i.test(cleanContent);
    const hasMathOperators = /[=+\-×\*\/]/.test(cleanContent);
    const isEquation = isMathEquation(cleanContent) || 
                      /^[A-Za-z0-9][₀₁₂₃₄₅₆₇₈₉₀]?\s*[=\/]/.test(cleanContent) ||
                      (hasUnicodeMu && hasMathOperators) ||
                      (hasMalformedLatex && hasMathOperators);
    
    if (cleanContent && isEquation) {
      const latexEquation = formatEquationForLatex(cleanContent);
      if (latexEquation) {
        const styleMatch = match.match(/style="([^"]*)"/);
        const styleAttr = styleMatch ? ` style="${styleMatch[1]}"` : '';
        const strongAttrs = match.match(/<strong([^>]*)>/)?.[1] || '';
        // Add data-display="block" to force block rendering for equations in <strong> tags
        return `<strong${strongAttrs}><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}" data-display="block"${styleAttr}>${cleanContent}</span></strong>`;
      }
    }
    
    // If content has nested tags, process those (SAME as <p> tags)
    if (content.includes('<strong>') || content.includes('<em>') || content.includes('<span>')) {
      // Process nested tags similarly to <p> tag handling
      let processed = content.replace(/([^<>]*?)([A-Za-z0-9\s=+\-×÷()²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉α-ωΑ-Ω_^]{5,})([^<>]*?)/g, (textMatch, before, equationPart, after) => {
        // Check if this looks like an equation and isn't already processed
        if (!textMatch.includes('data-latex') && (isMathEquation(equationPart) || /^[A-Za-z0-9][₀₁₂₃₄₅₆₇₈₉₀]?\s*[=\/]\s*/.test(equationPart))) {
          const latexEquation = formatEquationForLatex(equationPart);
          if (latexEquation && latexEquation !== equationPart) {
            return `${before}<span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${equationPart}</span>${after}`;
          }
        }
        return textMatch;
      });
      const strongAttrs = match.match(/<strong([^>]*)>/)?.[1] || '';
      return `<strong${strongAttrs}>${processed}</strong>`;
    }
    
    return match;
  });
  
  // Pattern 2: <p> tags with equations (including mixed content)
  // SIMPLIFIED: Just check if it's an equation, convert it, and mark for block display
  result = result.replace(/<p[^>]*>(.*?)<\/p>/gis, (match, content) => {
    // Remove any nested HTML tags for processing
    const cleanContent = content.replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' ');
    
    // Simple check: Is this an equation? (Unicode μ, malformed LaTeX, or standard equation patterns)
    const hasUnicodeMu = /μ[a-z0-9₀-₉ₐ-ₜ]/.test(cleanContent);
    const hasMalformedLatex = /\\mut|\\mus|\\mur|\\mu0|\\mu_[a-z0-9]|\\deltan|\\Deltan|\\epsilonr|\\epsilon0/i.test(cleanContent);
    const hasMathOperators = /[=+\-×\*\/]/.test(cleanContent);
    const isEquation = isMathEquation(cleanContent) || 
                      /^[A-Za-z0-9][₀₁₂₃₄₅₆₇₈₉₀]?\s*[=\/]/.test(cleanContent) ||
                      (hasUnicodeMu && hasMathOperators) ||
                      (hasMalformedLatex && hasMathOperators);
    
    if (cleanContent && isEquation) {
      const latexEquation = formatEquationForLatex(cleanContent);
      if (latexEquation) {
        const pAttrs = match.match(/<p([^>]*)>/)?.[1] || '';
        // Add data-display="block" to force block rendering for equations in <p> tags
        return `<p${pAttrs}><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}" data-display="block">${cleanContent}</span></p>`;
      }
    }
    
    // If content has nested tags (like <strong>), process strong tags first
    if (content.includes('<strong>') || content.includes('<em>') || content.includes('<span>')) {
      // Process nested <strong> tags that contain equations
      let processed = content.replace(/<strong[^>]*>(.*?)<\/strong>/gis, (strongMatch, strongContent) => {
        const strongText = strongContent.replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' ');
        
        // CRITICAL: Detect Unicode μ patterns and malformed LaTeX in nested <strong> tags
        const hasUnicodeMu = /μ[a-z0-9₀-₉ₐ-ₜ]/.test(strongText);
        const hasMalformedLatex = /\\mut|\\mus|\\mur|\\mu0|\\deltan|\\Deltan|\\epsilonr|\\epsilon0/i.test(strongText);
        const hasMathOperators = /[=+\-×\*\/]/.test(strongText);
        
        // Check if strong content is an equation (use same lenient check)
        // Also check for Unicode μ patterns: <strong>l = 1 / μs</strong>
        if (strongText && (
          isMathEquation(strongText) || 
          /^[A-Za-z][₀₁₂₃₄₅₆₇₈₉₀]?\s*=\s*[^<]+/.test(strongText) ||
          (hasUnicodeMu && hasMathOperators) ||
          (hasMalformedLatex && hasMathOperators)
        )) {
          const latexEquation = formatEquationForLatex(strongText);
          // Process if LaTeX conversion happened OR if it contains Unicode μ patterns
          if ((latexEquation && latexEquation !== strongText) || hasUnicodeMu || hasMalformedLatex) {
            const finalLatex = latexEquation && latexEquation !== strongText ? latexEquation : formatEquationForLatex(strongText);
            if (finalLatex) {
              const strongAttrs = strongMatch.match(/<strong([^>]*)>/)?.[1] || '';
              return `<strong${strongAttrs}><span class="math-equation" data-latex="${finalLatex.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${strongText}</span></strong>`;
            }
          }
        }
        return strongMatch;
      });
      
      // Also check for standalone equations that aren't already in tags
      processed = processed.replace(/([^<>]*?)([A-Za-z0-9\s=+\-×÷()²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉α-ωΑ-Ω_^]{5,})([^<>]*?)/g, (textMatch, before, equationPart, after) => {
        // Check if this looks like an equation and isn't already processed
        if (!textMatch.includes('data-latex') && (isMathEquation(equationPart) || /^[A-Za-z][₀₁₂₃₄₅₆₇₈₉₀]?\s*=\s*/.test(equationPart))) {
          const latexEquation = formatEquationForLatex(equationPart);
          if (latexEquation && latexEquation !== equationPart) {
            return `${before}<span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${equationPart}</span>${after}`;
          }
        }
        return textMatch;
      });
      return `<p${match.match(/<p([^>]*)>/)?.[1] || ''}>${processed}</p>`;
    }
    
    // Also check for Fresnel equation pattern embedded in text
    // Pattern: "... reflection fraction is R = ((...)/(...))² ..."
    const fresnelMatch = content.match(/([^<>]*?)(R\s*=\s*\(?\s*\(\(?[^()]*\)\s*\/\s*\([^()]*\)\)?\s*[²³⁴⁵⁶⁷⁸⁹]?)([^<>]*)/i);
    if (fresnelMatch && !content.includes('data-latex')) {
      const [, before, equationText, after] = fresnelMatch;
      const latexEquation = formatEquationForLatex(equationText.trim());
      if (latexEquation && latexEquation !== equationText.trim() && latexEquation.includes('\\frac')) {
        const pAttrs = match.match(/<p([^>]*)>/)?.[1] || '';
        return `<p${pAttrs}>${before}<span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${equationText}</span>${after}</p>`;
      }
    }
    
    // Simple case: no nested tags
    const textContent = content.trim();
    if (textContent && !textContent.includes('<') && isMathEquation(textContent)) {
      const latexEquation = formatEquationForLatex(textContent);
      if (latexEquation && latexEquation !== textContent) {
        return `<p><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${textContent}</span></p>`;
      }
    }
    
    return match;
  });
  
  // Pattern 3: Detect Fresnel equation pattern in text (R = ((n₁ − n₂) / (n₁ + n₂))²)
  // This handles equations embedded in sentences
  result = result.replace(/([^<]*?)(R\s*=\s*\(?\s*\(\(?[^()]*\)\s*\/\s*\([^()]*\)\)?\s*[²³⁴⁵⁶⁷⁸⁹]?)/gi, (match, before, equationText) => {
    // Skip if already processed
    if (match.includes('data-latex="')) return match;
    
    // Check if this looks like the Fresnel equation
    if (equationText && /R\s*=\s*\(?\s*\(\(?[^()]+\).*\/.*\([^()]+\)\)?\s*/.test(equationText)) {
      const latexEquation = formatEquationForLatex(equationText.trim());
      
      if (latexEquation && latexEquation !== equationText.trim() && latexEquation.includes('\\frac')) {
        return `${before}<span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${equationText}</span>`;
      }
    }
    
    return match;
  });
  
  // Pattern 4: ANY text content with equations (comprehensive scan)
  // This catches equations in divs, spans, or any other element
  result = result.replace(/>([^<]+)</g, (match, content) => {
    // Skip if already processed
    if (content.includes('data-latex="')) return match;
    
    const textContent = content.trim();
    
    // Only process if it looks like an equation
    if (textContent && isMathEquation(textContent)) {
      const latexEquation = formatEquationForLatex(textContent);
      
      if (latexEquation && latexEquation !== textContent) {
        return `><span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${textContent}</span><`;
      }
    }
    
    return match;
  });
  
  // Pattern 5: CRITICAL - Detect and fix ANY text containing malformed LaTeX commands
  // This is a catch-all for literal \mut, \mus, \mu_a, etc. that appear in text
  // Must be very aggressive to catch all instances
  result = result.replace(/([^<>]*?)(\\mut|\\mus|\\mur|\\mu0|\\mu_[a-z0-9]|\\deltan|\\Deltan|\\epsilonr|\\epsilon0)([^<>]*?)(?=<|$)/g, (fullMatch, before, malformed, after) => {
    // Skip if already processed
    if (fullMatch.includes('data-latex="')) return fullMatch;
    
    // Extract the full math expression context
    // Look for patterns like: "\mut = ..." or "... = \mus" or "\mu_a + ..."
    const context = (before + malformed + after).trim();
    
    // Check if this is part of a math expression (has operators nearby)
    const hasMathContext = /[=+\-×\*\/\s]/.test(before + malformed + after);
    
    // If it's a standalone command or part of an expression, process it
    if (hasMathContext || malformed.match(/^\\mu/)) {
      // Try to extract a complete math expression
      // Pattern: look for =, +, -, /, * around the malformed command
      const mathPattern = /([^=+\-×\*\/\s]*?)(\\mut|\\mus|\\mur|\\mu0|\\mu_[a-z0-9]|\\deltan|\\Deltan|\\epsilonr|\\epsilon0)([^<>]{0,100}?)(?=[.,;:!?<]|$)/;
      const mathMatch = context.match(mathPattern);
      
      if (mathMatch) {
        const mathExpr = mathMatch[0].trim();
        if (mathExpr.length >= 2) {
          const latexEquation = formatEquationForLatex(mathExpr);
          if (latexEquation && latexEquation !== mathExpr) {
            // Replace the math expression with wrapped version
            const beforeText = before.replace(mathExpr, '').trim();
            const afterText = after.replace(mathExpr, '').trim();
            let result = beforeText;
            if (beforeText && !beforeText.endsWith(' ')) result += ' ';
            result += `<span class="math-equation" data-latex="${latexEquation.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">${mathExpr}</span>`;
            if (afterText) result += ' ' + afterText;
            return result;
          }
        }
      }
    }
    
    return fullMatch;
  });
  
  return result;
}

/**
 * Check if current topic is physics-related
 */
export function isPhysicsTopic(deviceTopic, topicTitle) {
  if (!deviceTopic && !topicTitle) return false;
  
  const physicsKeywords = ['physics', 'physic'];
  const topicLower = (deviceTopic || topicTitle || '').toLowerCase();
  
  return physicsKeywords.some(keyword => topicLower.includes(keyword));
}
