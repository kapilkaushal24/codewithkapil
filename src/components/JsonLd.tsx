/** Structured data for search engines, as one schema.org graph. */
export function JsonLd({ items }: { items: object[] }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": items }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
