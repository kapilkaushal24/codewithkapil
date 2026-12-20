/**
 * A resized, modern-format version of an image on this site, made by Netlify's image service.
 * Local development, other hosts' images, SVGs and GIFs are left as they are.
 */
export function img(src: string, width: number, crop?: { height: number; format: "jpg" }) {
  if (!process.env.IMG_CDN || !src.startsWith("/") || src.startsWith("//") || /\.(svg|gif)$/i.test(src)) return src;
  return `/.netlify/images?url=${encodeURIComponent(src)}&w=${width}${crop ? `&h=${crop.height}&fit=cover&fm=${crop.format}` : ""}`;
}
