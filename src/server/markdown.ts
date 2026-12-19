import "server-only";
import { Marked, type Tokens } from "marked";

export interface TocItem { level: number; id: string; text: string }

/** Heading ids like Markdig's: lower case, words joined by dashes. */
function headingId(text: string) {
  return text.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");
}

const plain = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export function renderMarkdown(markdown?: string | null): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  const used = new Map<string, number>();
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading(this: { parser: { parseInline(t: Tokens.Generic[]): string } }, token: Tokens.Heading) {
        const inner = this.parser.parseInline(token.tokens);
        const text = plain(inner);
        let id = headingId(text) || "section";
        const n = used.get(id) ?? 0;
        used.set(id, n + 1);
        if (n) id = `${id}-${n}`;
        if (token.depth === 2 || token.depth === 3) toc.push({ level: token.depth, id, text });
        return `<h${token.depth} id="${id}">${inner}</h${token.depth}>\n`;
      },
      link(this: { parser: { parseInline(t: Tokens.Generic[]): string } }, token: Tokens.Link) {
        const inner = this.parser.parseInline(token.tokens);
        const href = token.href.replace(/"/g, "&quot;");
        const title = token.title ? ` title="${token.title.replace(/"/g, "&quot;")}"` : "";
        const external = /^https?:\/\//i.test(token.href) ? ` target="_blank" rel="noopener"` : "";
        return `<a href="${href}"${title}${external}>${inner}</a>`;
      },
    },
  });
  const html = marked.parse(markdown ?? "", { async: false }) as string;
  return { html, toc };
}

export const markdownHtml = (markdown?: string | null) => renderMarkdown(markdown).html;
