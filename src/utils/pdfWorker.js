import { pdfjs } from "react-pdf";

let workerConfigured = false;

/**
 * Configure PDF.js worker once, using the same pdfjs instance as react-pdf.
 * Avoid importing top-level pdfjs-dist (v5) — it conflicts with react-pdf's bundled v4.
 */
export function ensurePdfWorker() {
  if (workerConfigured) return;
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  workerConfigured = true;
}

export { pdfjs };
