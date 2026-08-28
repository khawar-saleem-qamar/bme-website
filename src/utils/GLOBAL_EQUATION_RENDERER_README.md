# Global Equation Renderer

## Overview

The **Global Equation Renderer** is a comprehensive, production-ready, single-function solution for rendering mathematical and physics equations across the entire application. It handles all edge cases, malformed content, and ensures perfect rendering on all devices.

## Features

✅ **Automatic Content Detection** - Automatically detects whether content is pure text, inline equations, or block-level equations

✅ **Multi-Format Support** - Handles LaTeX, MathML, and plain-text math expressions

✅ **Perfect Rendering** - Ensures equations are always rendered with correct alignment, spacing, and scaling

✅ **Responsive Design** - Prevents equations from breaking layouts on mobile, tablet, and web

✅ **Error Handling** - Gracefully handles malformed, partial, or mixed content without crashes

✅ **Tag Correction** - Automatically converts incorrectly wrapped equations (e.g., inside `<strong>`, `<b>`, or wrong tags) into the proper structure

✅ **Consistent Rendering** - Guarantees consistent rendering across all screens, all devices, and all font sizes

✅ **Zero Configuration** - Works out of the box with sensible defaults

## Installation

The global equation renderer is already included in the project. No additional installation is required.

## Usage

### React Component (Recommended)

```jsx
import { GlobalEquationRenderer } from './utils/GlobalEquationRenderer';

function MyComponent() {
  const htmlContent = '<p>E = mc²</p>';
  
  return (
    <GlobalEquationRenderer 
      html={htmlContent}
      isPhysicsTopic={true}
    />
  );
}
```

### Direct Function Call

```javascript
import { renderEquations } from './utils/globalEquationRenderer';

// Process HTML string
const htmlString = '<p>E = mc²</p>';
const processed = await renderEquations(htmlString, {
  isPhysicsTopic: true,
  autoRender: true,
});

// Process DOM element
const element = document.getElementById('content');
await renderEquations(element, {
  isPhysicsTopic: true,
  autoRender: true,
});
```

### Advanced Usage

```javascript
import { 
  renderEquations,
  detectEquationType,
  convertToLatex 
} from './utils/globalEquationRenderer';

// Detect content type
const type = detectEquationType('E = mc²');
// Returns: 'inline' or 'block' or 'text'

// Convert to LaTeX
const latex = convertToLatex('E = mc²');
// Returns: 'E = mc^{2}'

// Custom error handling
await renderEquations(htmlString, {
  isPhysicsTopic: true,
  onError: (error) => {
    console.error('Custom error handler:', error);
  },
});
```

## API Reference

### `renderEquations(content, options)`

Main function for rendering equations.

**Parameters:**
- `content` (string|HTMLElement) - HTML string or DOM element
- `options` (Object) - Configuration options
  - `isPhysicsTopic` (boolean) - Whether content contains physics equations (default: `false`)
  - `autoRender` (boolean) - Whether to automatically render equations (default: `true`)
  - `onError` (Function) - Optional error callback

**Returns:** Promise<string|HTMLElement> - Processed HTML string or element

### `GlobalEquationRenderer` Component

React component wrapper for easy integration.

**Props:**
- `html` (string) - HTML content to render (required)
- `isPhysicsTopic` (boolean) - Whether content contains physics equations (default: `false`)
- `onError` (Function) - Optional error callback
- `className` (string) - Optional CSS class name (default: `'math-content-wrapper'`)
- `style` (Object) - Optional inline styles

## Examples

### Basic Usage

```jsx
<GlobalEquationRenderer 
  html="<p>The equation E = mc² is famous.</p>"
  isPhysicsTopic={true}
/>
```

### With Error Handling

```jsx
<GlobalEquationRenderer 
  html={contentHTML}
  isPhysicsTopic={true}
  onError={(error) => {
    // Handle error
    console.error('Equation rendering failed:', error);
  }}
/>
```

### Custom Styling

```jsx
<GlobalEquationRenderer 
  html={contentHTML}
  isPhysicsTopic={true}
  className="my-custom-class"
  style={{ padding: '20px' }}
/>
```

## Migration Guide

### From Old Component

**Before:**
```jsx
import { MathProcessedHTML } from './utils/MathEquationRenderer';

<MathProcessedHTML html={content} isPhysicsTopic={true} />
```

**After:**
```jsx
import { GlobalEquationRenderer } from './utils/GlobalEquationRenderer';

<GlobalEquationRenderer html={content} isPhysicsTopic={true} />
```

**Note:** The old `MathProcessedHTML` component is still available for backward compatibility, but it now uses the new global renderer internally.

## Edge Cases Handled

The global equation renderer handles all edge cases automatically:

- ✅ Malformed LaTeX (missing braces, unbalanced parentheses)
- ✅ Incomplete equations (partial fractions, broken expressions)
- ✅ Equations in wrong HTML tags (`<strong>`, `<b>`, etc.)
- ✅ Mixed content (text + equations)
- ✅ Unicode symbols (Greek letters, subscripts, superscripts)
- ✅ Plain text fractions (`a/b` → `\frac{a}{b}`)
- ✅ Responsive design (mobile, tablet, desktop)
- ✅ Font size scaling
- ✅ Layout breaking prevention

## Performance

- **Lazy Loading** - MathJax is loaded only when needed
- **Caching** - MathJax initialization is cached globally
- **Optimized** - Minimal DOM manipulation
- **Responsive** - Equations scale properly on all devices

## Browser Support

- ✅ Chrome/Edge (latest)
- ✅ Firefox (latest)
- ✅ Safari (latest)
- ✅ Mobile browsers (iOS Safari, Chrome Mobile)

## Troubleshooting

### Equations Not Rendering

1. Ensure `isPhysicsTopic={true}` is set
2. Check browser console for errors
3. Verify MathJax is loading (check Network tab)
4. Ensure HTML contains valid equation patterns

### Layout Breaking

1. Check CSS is loaded (`mathEquationStyles.css`)
2. Verify responsive styles are applied
3. Check for conflicting CSS rules

### Errors in Console

The renderer includes comprehensive error handling. Errors are logged but don't crash the application. Use the `onError` callback for custom error handling.

## Contributing

When adding new equation patterns or edge cases:

1. Add detection logic to `isMathEquation()`
2. Add conversion logic to `formatEquationForLatex()`
3. Add validation logic to `validateAndFixLatex()`
4. Test on mobile, tablet, and desktop
5. Test with malformed content

## License

Part of the BMEssentia project.

