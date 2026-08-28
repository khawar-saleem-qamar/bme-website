const baseURL = import.meta.env.VITE_REACT_APP_BASE_URL || "";

export function resolveCommunityMediaUrl(url) {
  if (url == null) return "";
  const raw = String(url).trim();
  if (!raw || raw === "undefined" || raw === "null") return "";
  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("data:") ||
    raw.startsWith("blob:")
  ) {
    return raw;
  }
  return `${baseURL}/${raw.replace(/^\/+/, "")}`;
}

function pushRaw(list, value) {
  if (!value) return;
  if (Array.isArray(value)) {
    value.forEach((item) => pushRaw(list, item));
    return;
  }
  if (typeof value === "object") {
    pushRaw(
      list,
      value.url || value.src || value.contentUrl || value.path || ""
    );
    return;
  }
  String(value)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .forEach((part) => list.push(part));
}

export function getCommunityPostImageList(post) {
  if (!post) return [];
  const raw = [];
  pushRaw(raw, post.contentUrls);
  pushRaw(raw, post.images);
  pushRaw(raw, post.imageUrls);
  pushRaw(raw, post.contentUrl);

  const seen = new Set();
  const out = [];
  raw.forEach((item) => {
    const resolved = resolveCommunityMediaUrl(item);
    if (!resolved || seen.has(resolved)) return;
    seen.add(resolved);
    out.push(resolved);
  });
  return out;
}

export function getCommunityPostPreviewImage(post) {
  return getCommunityPostImageList(post)[0] || "";
}
