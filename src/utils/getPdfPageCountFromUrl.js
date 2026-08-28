import { ensurePdfWorker, pdfjs } from "./pdfWorker";

/** Loads page count from the PDF bytes only (no UI). Used when Firestore has no pageCount. */
export async function getPdfPageCountFromUrl(url) {
  if (!url || typeof url !== "string") return null;
  ensurePdfWorker();
  let pdf = null;
  try {
    const task = pdfjs.getDocument({ url });
    pdf = await task.promise;
    return pdf.numPages;
  } catch (err) {
    console.error("getPdfPageCountFromUrl:", err);
    return null;
  } finally {
    try {
      await pdf?.destroy?.();
    } catch {
      /* ignore cleanup errors */
    }
  }
}
