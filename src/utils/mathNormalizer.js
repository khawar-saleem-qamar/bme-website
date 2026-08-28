/**
 * Math Normalizer - Flutter-style sophisticated fraction conversion
 * 
 * Converts inline divisions (A/B) to LaTeX stacked fractions (\frac{A}{B})
 * Uses atom-based extraction similar to Flutter implementation for better accuracy
 * 
 * Features:
 * - Handles balanced parentheses, brackets, braces
 * - Preserves scripts (superscripts/subscripts)
 * - Handles TeX commands (\alpha, \sin, etc.)
 * - Skips URLs and paths
 * - Handles unary operators
 */

/**
 * Checks if character is part of an atom (letter, digit, etc.)
 * Includes Unicode Greek letters for proper fraction conversion
 */
function isAtomChar(ch) {
  return /[A-Za-z0-9._]/.test(ch) || 
         /[₀₁₂₃₄₅₆₇₈₉⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(ch) ||
         /[α-ωΑ-ΩΔλμπσ]/.test(ch); // Greek letters
}

/**
 * Finds matching opening bracket/parenthesis
 */
function findMatchingOpen(str, closeIndex, openChar, closeChar) {
  let depth = 1;
  for (let i = closeIndex - 1; i >= 0; i--) {
    if (str[i] === closeChar) depth++;
    else if (str[i] === openChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return null;
}

/**
 * Finds matching closing bracket/parenthesis
 */
function findMatchingClose(str, openIndex, openChar, closeChar) {
  let depth = 1;
  for (let i = openIndex + 1; i < str.length; i++) {
    if (str[i] === openChar) depth++;
    else if (str[i] === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return null;
}

/**
 * Extracts core atom ending position (right side)
 * Handles groups, TeX commands, and scripts
 */
function extractCoreAtomRightEnd(s, startIndex) {
  if (startIndex >= s.length) return null;

  let i = startIndex;
  const ch = s[i];

  // Handle groups: (..), {..}, [..]
  if (ch === '(' || ch === '{' || ch === '[') {
    const open = ch;
    const close = ch === '(' ? ')' : (ch === '{' ? '}' : ']');
    const closeIndex = findMatchingClose(s, i, open, close);
    if (closeIndex === null) return null;
    i = closeIndex + 1;

    // Consume scripts after group: (a+b)^2
    while (i < s.length && (s[i] === '^' || s[i] === '_')) {
      if (s[i + 1] === '{') {
        const scriptClose = findMatchingClose(s, i + 1, '{', '}');
        if (scriptClose === null) break;
        i = scriptClose + 1;
      } else {
        i++;
        while (i < s.length && isAtomChar(s[i])) i++;
      }
    }
    return i;
  }

  // Handle TeX commands: \alpha, \sin, etc.
  if (ch === '\\') {
    i++; // skip '\'
    while (i < s.length && /[A-Za-z]/.test(s[i])) {
      i++;
    }
    // Consume scripts after command
    while (i < s.length && (s[i] === '^' || s[i] === '_')) {
      if (s[i + 1] === '{') {
        const scriptClose = findMatchingClose(s, i + 1, '{', '}');
        if (scriptClose === null) break;
        i = scriptClose + 1;
      } else {
        i++;
        while (i < s.length && isAtomChar(s[i])) i++;
      }
    }
    return i;
  }

  // Handle plain atoms: letters, digits, etc.
  while (i < s.length && isAtomChar(s[i])) {
    i++;
  }
  return i;
}

/**
 * Extracts core atom start position (left side)
 * Handles groups, TeX commands, and scripts
 */
function extractCoreAtomLeftStart(s, endIndex) {
  if (endIndex < 0) return null;

  const ch = s[endIndex];

  // Handle group endings: ), }, ]
  if (ch === ')' || ch === '}' || ch === ']') {
    const open = ch === ')' ? '(' : (ch === '}' ? '{' : '[');
    const close = ch;
    const openIndex = findMatchingOpen(s, endIndex, open, close);
    if (openIndex === null) return null;

    let start = openIndex;

    // Handle scripts: x^2, x_1
    while (start > 0 && (s[start - 1] === '^' || s[start - 1] === '_')) {
      const opIndex = start - 1;
      let baseEnd = opIndex - 1;
      while (baseEnd >= 0 && /\s/.test(s[baseEnd])) baseEnd--;
      if (baseEnd < 0) break;

      const baseStart = extractCoreAtomLeftStart(s, baseEnd);
      if (baseStart === null) break;
      start = baseStart;
    }

    // Handle function names: sin(, \sin(
    if (open === '(' && start > 0) {
      let funcStart = start - 1;
      while (funcStart >= 0 && /\s/.test(s[funcStart])) funcStart--;
      if (funcStart >= 0 && /[A-Za-z]/.test(s[funcStart])) {
        while (funcStart > 0 && /[A-Za-z]/.test(s[funcStart - 1])) funcStart--;
        if (funcStart > 0 && s[funcStart - 1] === '\\') funcStart--;
        start = funcStart;
      }
    }

    return start;
  }

  // Handle plain atoms
  let start = endIndex;
  while (start >= 0 && isAtomChar(s[start])) {
    start--;
  }

  // Include TeX command backslash if present
  if (start >= 0 && s[start] === '\\') {
    start--;
  }

  start = start + 1;
  if (start > endIndex) return null;

  // Handle scripts: x^2, x_1
  while (start > 0 && (s[start - 1] === '^' || s[start - 1] === '_')) {
    const opIndex = start - 1;
    let baseEnd = opIndex - 1;
    while (baseEnd >= 0 && /\s/.test(s[baseEnd])) baseEnd--;
    if (baseEnd < 0) break;

    const baseStart = extractCoreAtomLeftStart(s, baseEnd);
    if (baseStart === null) break;
    start = baseStart;
  }

  return start;
}

/**
 * Extracts numerator start position
 */
function extractAtomLeftStart(s, slashIndex) {
  let j = slashIndex - 1;
  while (j >= 0 && /\s/.test(s[j])) {
    j--;
  }
  if (j < 0) return null;

  const coreStart = extractCoreAtomLeftStart(s, j);
  if (coreStart === null) return null;

  let start = coreStart;

  // Include unary +/- if present: -x/y
  let k = start - 1;
  while (k >= 0 && /\s/.test(s[k])) k--;
  if (k >= 0 && (s[k] === '-' || s[k] === '+')) {
    let m = k - 1;
    while (m >= 0 && /\s/.test(s[m])) m--;
    const prev = m >= 0 ? s[m] : null;
    const isUnary = !prev || /[({[=+\-*/,]/.test(prev);
    if (isUnary) start = k;
  }

  return start;
}

/**
 * Extracts denominator end position
 * Enhanced to handle scripts (superscripts/subscripts) that belong to the denominator
 */
function extractAtomRightEnd(s, slashIndex) {
  let j = slashIndex + 1;
  while (j < s.length && /\s/.test(s[j])) {
    j++;
  }
  if (j >= s.length) return null;

  const coreEnd = extractCoreAtomRightEnd(s, j);
  if (coreEnd === null) return null;
  
  // After extracting the core atom, check if there are scripts (^ or _)
  // that should be part of the denominator (e.g., m/s^2 should be \frac{m}{s^2})
  let end = coreEnd;
  while (end < s.length && (s[end] === '^' || s[end] === '_')) {
    if (s[end + 1] === '{') {
      const scriptClose = findMatchingClose(s, end + 1, '{', '}');
      if (scriptClose === null) break;
      end = scriptClose + 1;
    } else {
      end++;
      while (end < s.length && isAtomChar(s[end])) end++;
    }
  }
  
  return end;
}

/**
 * Main function: Converts slash divisions to LaTeX fractions
 * This is the core function that implements Flutter-style atom extraction
 */
function convertSlashFractionsToLatex(input) {
  let s = input;
  let i = 0;
  let safety = 0;
  const maxIterations = 10000; // Prevent infinite loops

  while (i < s.length && safety < maxIterations) {
    safety++;
    const ch = s[i];

    if (ch === '/') {
      // Skip URLs and paths (e.g., "http://", "https://", "//", "ftp://")
      const prev = i > 0 ? s[i - 1] : null;
      const next = i + 1 < s.length ? s[i + 1] : null;
      const prev2 = i > 1 ? s[i - 2] : null;
      const prev3 = i > 2 ? s[i - 3] : null;
      
      // Check for URL patterns: http://, https://, ftp://, file://, etc.
      if (prev === ':' || next === '/') {
        i++;
        continue;
      }
      
      // Check for common URL patterns before the slash
      // Look back up to 20 characters to catch URL patterns
      const lookbackStart = Math.max(0, i - 20);
      const prefix = s.substring(lookbackStart, i).toLowerCase();
      
      // Skip if it's clearly a URL pattern
      if (prefix.match(/(https?|ftp|file|mailto):\/\//) || 
          prefix.match(/www\./) ||
          (prefix.includes('://') && !prefix.match(/[a-z]+\/[a-z]/))) {
        i++;
        continue;
      }
      
      // Skip if it looks like a path (starts with / or contains multiple slashes in URL context)
      if (i > 0 && s[i-1] === ':' && (i === 1 || /[a-z]/.test(s[i-2]))) {
        i++;
        continue;
      }

      // Extract numerator and denominator using atom extraction
      const leftStart = extractAtomLeftStart(s, i);
      const rightEnd = extractAtomRightEnd(s, i);

      if (
        leftStart !== null &&
        rightEnd !== null &&
        leftStart < i &&
        rightEnd > i + 1
      ) {
        const num = s.substring(leftStart, i).trim();
        const den = s.substring(i + 1, rightEnd).trim();

        if (num.length > 0 && den.length > 0) {
          // Skip if already a fraction (contains \frac)
          if (num.includes('\\frac') || den.includes('\\frac')) {
            i++;
            continue;
          }

          // Use \dfrac (display fraction) instead of \frac to ensure stacked display
          const replacement = `\\dfrac{${num}}{${den}}`;
          s = s.substring(0, leftStart) + replacement + s.substring(rightEnd);

          // Restart scanning after replacement
          i = 0;
          continue;
        }
      }
    }

    i++;
  }

  return s;
}

/**
 * Normalizes math content to LaTeX format
 * Main entry point - converts divisions and other math symbols
 * 
 * @param {string} content - Math content (can contain plain text divisions like 1/R)
 * @returns {string} - Normalized LaTeX content
 */
export function normalizeMathContent(content) {
  if (!content || typeof content !== 'string') return content;

  let result = content;

  // Convert " x " (with spaces) to multiplication
  result = result.replace(/(\S)\s+[xX]\s+(\S)/g, '$1\\times $2');

  // Convert slash divisions to LaTeX fractions (Flutter-style)
  result = convertSlashFractionsToLatex(result);

  // Handle multiplication/division signs
  result = result.replace(/×/g, '\\times');
  result = result.replace(/\*/g, '\\times');
  result = result.replace(/÷/g, '\\div');

  return result;
}

export default normalizeMathContent;

