import type { Product } from "./products";
export function normalizeSearch(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
function near(a: string, b: string) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const diff = [...a]
      .map((c, i) => (c !== b[i] ? i : -1))
      .filter((i) => i >= 0);
    return (
      diff.length === 1 ||
      (diff.length === 2 &&
        diff[1] === diff[0] + 1 &&
        a[diff[0]] === b[diff[1]] &&
        a[diff[1]] === b[diff[0]])
    );
  }
  const short = a.length < b.length ? a : b,
    long = a.length > b.length ? a : b;
  let i = 0,
    j = 0,
    skip = 0;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) {
      i++;
      j++;
    } else {
      if (++skip > 1) return false;
      j++;
    }
  }
  return true;
}
export function searchProducts(products: Product[], query: string) {
  const normalized = normalizeSearch(query.slice(0, 120)),
    tokens = normalized.split(" ").filter(Boolean);
  if (!tokens.length) return [];
  return products
    .filter((p) => p.active)
    .map((product) => {
      const name = normalizeSearch(product.name),
        words = normalizeSearch(
          `${product.name} ${product.brand} ${product.aisle} ${product.category} ${product.subcategory} ${product.aliases} ${product.id}`,
        ).split(" ");
      let score =
        name === normalized ? 1000 : name.startsWith(normalized) ? 300 : 0;
      for (const token of tokens) {
        let match = words.includes(token)
          ? 100
          : words.some((w) => w.startsWith(token))
            ? 60
            : words.some((w) => near(token, w))
              ? 10
              : 0;
        if (!match) return { product, score: -1 };
        score += match;
      }
      return { product, score };
    })
    .filter((r) => r.score >= 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.product.name.localeCompare(b.product.name) ||
        a.product.id.localeCompare(b.product.id),
    )
    .map((r) => r.product);
}
