import { useEffect, useRef, useState } from "react";
import { Document, Page } from "react-pdf";
import { ensurePdfWorker } from "../../utils/pdfWorker";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

ensurePdfWorker();

const dpr =
  typeof window !== "undefined"
    ? Math.min(window.devicePixelRatio || 1, 1.25)
    : 1;

function WindowedPdfPage({
  pageNumber,
  width,
  scale,
  pageKey,
  setPageRef,
  index,
}) {
  const wrapRef = useRef(null);
  const [active, setActive] = useState(index < 3);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const root = el.closest(".bmessence_pdf_scroll");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setActive(true);
      },
      { root: root || null, rootMargin: "1600px 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={(node) => {
        wrapRef.current = node;
        setPageRef(index, node);
      }}
      data-page-index={index}
      className="bmessence_pdf_page_item"
    >
      {active ? (
        <Page
          key={pageKey}
          pageNumber={pageNumber}
          width={width}
          scale={scale}
          renderTextLayer={false}
          renderAnnotationLayer={false}
          devicePixelRatio={dpr}
          loading={<div className="bmessence_pdf_page_placeholder" />}
        />
      ) : (
        <div className="bmessence_pdf_page_placeholder" />
      )}
    </div>
  );
}

export default function BmessencePdfLib({
  file,
  docKey,
  onLoadSuccess,
  onLoadError,
  loading,
  error,
  pdfDocLoaded,
  pdfNumPages,
  tasteMode,
  freePages,
  selectedId,
  pdfScale,
  pdfBaseWidth,
  setPageRef,
}) {
  const pageCount =
    pdfDocLoaded && pdfNumPages
      ? tasteMode
        ? Math.min(pdfNumPages, freePages)
        : pdfNumPages
      : 0;

  return (
    <Document
      key={docKey}
      file={file}
      onLoadSuccess={onLoadSuccess}
      onLoadError={onLoadError}
      loading={loading}
      error={error}
    >
      {pageCount
        ? Array.from({ length: pageCount }, (_, i) => (
            <WindowedPdfPage
              key={`bmessence-pdf-page-${selectedId}-${i}`}
              index={i}
              pageNumber={i + 1}
              pageKey={`page-${selectedId}-${i + 1}-${pdfScale}`}
              width={pdfBaseWidth > 0 ? pdfBaseWidth : undefined}
              scale={pdfScale}
              setPageRef={setPageRef}
            />
          ))
        : null}
    </Document>
  );
}
