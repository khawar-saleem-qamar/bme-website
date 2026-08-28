/**
 * Prefixes essenceSeries.css selectors with html.bmessence-series-page
 * so shared class names never override BMEssentials (series.css).
 */
import postcss from "postcss";
import fs from "fs";

const path = new URL(
  "../src/B2B/BmessetialsSeries/essenceSeries.css",
  import.meta.url,
);
let css = fs.readFileSync(path, "utf8");

const root = postcss.parse(css);

const skipSelector = (s) => {
  const t = s.trim();
  return (
    t.startsWith("html.bmessence-series-page") ||
    t.startsWith("html.bmessence-pdf-tab")
  );
};

root.walkRules((rule) => {
  let p = rule.parent;
  while (p) {
    if (p.type === "atrule" && p.name === "keyframes") return;
    p = p.parent;
  }

  const parts = [];
  let buf = "";
  let depth = 0;
  for (let i = 0; i < rule.selector.length; i++) {
    const c = rule.selector[i];
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) {
      parts.push(buf.trim());
      buf = "";
    } else {
      buf += c;
    }
  }
  if (buf.trim()) parts.push(buf.trim());

  rule.selector = parts
    .map((s) => {
      if (skipSelector(s)) return s;
      return `html.bmessence-series-page ${s}`;
    })
    .join(", ");
});

fs.writeFileSync(path, root.toString() + "\n");
console.log("Scoped essenceSeries.css OK");
