import { useCallback, useEffect, useRef, useState } from "react";
import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  startAfter,
  documentId,
} from "firebase/firestore";

export const CATALOG_PAGE_SIZE = 24;
export const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
/** Prefetch well before the user reaches the bottom so appends feel continuous. */
export const CATALOG_PREFETCH_MARGIN = "1200px";

const memoryCache = new Map();

/**
 * Short-lived memory cache so leaving/returning to a hub skips a full re-fetch.
 */
export function readCatalogCache(key) {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > CATALOG_CACHE_TTL_MS) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data;
}

export function writeCatalogCache(key, data) {
  memoryCache.set(key, { at: Date.now(), data });
}

/**
 * IntersectionObserver sentinel — calls onLoadMore when near bottom.
 * `observeKey` should change when more items are shown so we re-check while
 * the sentinel stays on-screen (seamless chain-load, no visible pause).
 */
export function useNearBottomLoader({
  hasMore,
  isLoadingMore = false,
  onLoadMore,
  rootMargin = CATALOG_PREFETCH_MARGIN,
  observeKey = 0,
}) {
  const sentinelRef = useRef(null);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || isLoadingMore) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { root: null, rootMargin, threshold: 0 },
    );

    observer.observe(node);

    // If already in the prefetch zone after a page append, keep filling.
    const rect = node.getBoundingClientRect();
    const marginPx = Number.parseInt(String(rootMargin), 10) || 1200;
    if (rect.top < window.innerHeight + marginPx) {
      onLoadMore();
    }

    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, onLoadMore, rootMargin, observeKey]);

  return sentinelRef;
}

/**
 * Client-side windowing for long catalogs — silent / smooth infinite scroll.
 * Does not change fetch/sort/filter logic; only how many items are mounted.
 */
export function useCatalogVisibleWindow({
  itemCount,
  pageSize = CATALOG_PAGE_SIZE,
  resetKey = "",
  enabled = true,
}) {
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const busyRef = useRef(false);
  const itemCountRef = useRef(itemCount);
  itemCountRef.current = itemCount;

  useEffect(() => {
    setVisibleCount(pageSize);
    busyRef.current = false;
  }, [pageSize, resetKey]);

  useEffect(() => {
    setVisibleCount((prev) => {
      if (itemCount <= 0) return pageSize;
      return Math.min(Math.max(prev, pageSize), itemCount);
    });
  }, [itemCount, pageSize]);

  const hasMoreVisible = enabled && visibleCount < itemCount;

  const loadMoreVisible = useCallback(() => {
    if (busyRef.current) return;
    const total = itemCountRef.current;
    setVisibleCount((prev) => {
      if (prev >= total) return prev;
      busyRef.current = true;
      return Math.min(prev + pageSize, total);
    });
    window.setTimeout(() => {
      busyRef.current = false;
    }, 24);
  }, [pageSize]);

  const sentinelRef = useNearBottomLoader({
    hasMore: hasMoreVisible,
    isLoadingMore: false,
    onLoadMore: loadMoreVisible,
    rootMargin: CATALOG_PREFETCH_MARGIN,
    observeKey: visibleCount,
  });

  return {
    visibleCount,
    hasMoreVisible,
    sentinelRef,
    setVisibleCount,
  };
}

/**
 * Firestore page fetcher ordered by document id (stable cursor).
 */
export async function fetchCatalogPage({
  firestore,
  collectionName,
  pageSize = CATALOG_PAGE_SIZE,
  cursorDoc = null,
}) {
  const colRef = collection(firestore, collectionName);
  const q = cursorDoc
    ? query(
        colRef,
        orderBy(documentId()),
        startAfter(cursorDoc),
        limit(pageSize),
      )
    : query(colRef, orderBy(documentId()), limit(pageSize));

  const snapshot = await getDocs(q);
  const docs = snapshot.docs;
  return {
    docs,
    lastDoc: docs.length ? docs[docs.length - 1] : cursorDoc,
    hasMore: docs.length === pageSize,
  };
}

/**
 * Progressive limited pages until the collection is exhausted, then return docs.
 */
export async function fetchCatalogAllPaged({
  firestore,
  collectionName,
  pageSize = CATALOG_PAGE_SIZE,
  maxPages = 50,
}) {
  const allDocs = [];
  let cursorDoc = null;
  let hasMore = true;
  let pages = 0;

  while (hasMore && pages < maxPages) {
    pages += 1;
    const page = await fetchCatalogPage({
      firestore,
      collectionName,
      pageSize,
      cursorDoc,
    });
    allDocs.push(...page.docs);
    cursorDoc = page.lastDoc;
    hasMore = page.hasMore;
  }

  return allDocs;
}
