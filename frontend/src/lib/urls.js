export function safeUrl(value, fallback = "") {
  if (typeof value !== "string" || !value.trim()) return fallback;
  try {
    const url = new URL(value, "https://zentail.invalid");
    if (!["https:", "http:"].includes(url.protocol)) return fallback;
    return value.startsWith("/") && !value.startsWith("//") ? value : url.href;
  } catch {
    return fallback;
  }
}
export function imageUrl(value) {
  if (!value) return "/static/images/combain.png";
  if (/^(https?:\/\/|\/)/.test(value))
    return safeUrl(value, "/static/images/combain.png");
  return `/static/${String(value).replace(/^static\//, "")}`;
}
