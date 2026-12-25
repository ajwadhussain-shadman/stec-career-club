import type { ReactNode } from "react";

function safeHref(raw: string): string | null {
 const value = raw.trim();
 if (!value) return null;
 if (/^https?:\/\//i.test(value)) return value;
 if (value.startsWith("/") || value.startsWith("#")) return value;
 if (/^mailto:[^\s@]+@[^\s@]+$/i.test(value)) return value;
 return null;
}

function inlineNodes(text: string, keyPrefix: string): ReactNode[] {
 const nodes: ReactNode[] = [];
 const pattern =
  /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)\s]+\))/g;
 let lastIndex = 0;
 let match: RegExpExecArray | null;
 let tokenIndex = 0;

 while ((match = pattern.exec(text)) !== null) {
  if (match.index > lastIndex) {
   nodes.push(text.slice(lastIndex, match.index));
  }
  const token = match[0];
  const key = `${keyPrefix}-${tokenIndex}`;
  tokenIndex += 1;

  if (token.startsWith("`") && token.endsWith("`")) {
   nodes.push(
    <code
     key={key}
     className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.88em] text-ink"
    >
     {token.slice(1, -1)}
    </code>,
   );
  } else if (token.startsWith("**") && token.endsWith("**")) {
   nodes.push(
    <strong key={key} className="font-semibold text-ink">
     {inlineNodes(token.slice(2, -2), key)}
    </strong>,
   );
  } else if (token.startsWith("*") && token.endsWith("*")) {
   nodes.push(<em key={key}>{inlineNodes(token.slice(1, -1), key)}</em>);
  } else {
   const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
   if (linkMatch) {
    const label = linkMatch[1] ?? "";
    const href = safeHref(linkMatch[2] ?? "");
    if (href) {
     const external = /^https?:\/\//i.test(href);
     nodes.push(
      <a
       key={key}
       href={href}
       {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
       className="font-medium text-navy underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-navy"
      >
       {inlineNodes(label, `${key}-label`)}
      </a>,
     );
    } else {
     nodes.push(inlineNodes(label, `${key}-plain`));
    }
   } else {
    nodes.push(token);
   }
  }
  lastIndex = pattern.lastIndex;
 }

 if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
 return nodes;
}

const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/;

/**
 * Small safe Markdown renderer. It builds React elements directly (never
 * dangerouslySetInnerHTML), and links only allow http(s), site-relative,
 * anchor, or email URLs — defense in depth on top of the backend sanitizer.
 */
export function MarkdownBody({ content }: { content: string }) {
 const lines = content.replace(/\r\n/g, "\n").split("\n");
 const blocks: ReactNode[] = [];
 let i = 0;
 let blockKey = 0;

 while (i < lines.length) {
  const line = lines[i] ?? "";

  if (line.trim() === "") {
   i += 1;
   continue;
  }

  const fenceMatch = /^```([\w-]*)\s*$/.exec(line);
  if (fenceMatch) {
   const codeLines: string[] = [];
   i += 1;
   while (i < lines.length && !/^```\s*$/.test(lines[i] ?? "")) {
    codeLines.push(lines[i] ?? "");
    i += 1;
   }
   if (i < lines.length) i += 1;
   blocks.push(
    <pre
     key={`block-${blockKey}`}
     className="my-5 overflow-x-auto rounded-lg border border-hairline bg-canvas-alt p-4 font-mono text-[13px] leading-6 text-ink"
    >
     <code>{codeLines.join("\n")}</code>
    </pre>,
   );
   blockKey += 1;
   continue;
  }

  const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
  if (headingMatch) {
   const level = headingMatch[1]?.length ?? 2;
   const text = headingMatch[2] ?? "";
   const children = inlineNodes(text, `h-${blockKey}`);
   if (level <= 1) {
    blocks.push(
     <h2
      key={`block-${blockKey}`}
      className="mt-10 font-display text-3xl font-semibold leading-[1.12] tracking-[-0.025em] text-ink"
     >
      {children}
     </h2>,
    );
   } else if (level === 2) {
    blocks.push(
     <h2
      key={`block-${blockKey}`}
      className="mt-9 font-display text-2xl font-semibold leading-[1.15] tracking-[-0.02em] text-ink"
     >
      {children}
     </h2>,
    );
   } else {
    blocks.push(
     <h3
      key={`block-${blockKey}`}
      className="mt-7 font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-ink"
     >
      {children}
     </h3>,
    );
   }
   blockKey += 1;
   i += 1;
   continue;
  }

  if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
   blocks.push(<hr key={`block-${blockKey}`} className="my-8 border-hairline" />);
   blockKey += 1;
   i += 1;
   continue;
  }

  if (/^\s*>\s?/.test(line)) {
   const quoteLines: string[] = [];
   while (i < lines.length && /^\s*>\s?/.test(lines[i] ?? "")) {
    quoteLines.push((lines[i] ?? "").replace(/^\s*>\s?/, ""));
    i += 1;
   }
   blocks.push(
    <blockquote
     key={`block-${blockKey}`}
     className="my-5 border-l-2 border-navy pl-4 text-[15px] italic leading-7 text-ink-secondary"
    >
     {inlineNodes(quoteLines.join(" "), `quote-${blockKey}`)}
    </blockquote>,
   );
   blockKey += 1;
   continue;
  }

  if (LIST_ITEM.test(line)) {
   const ordered = /^\s*\d+[.)]\s+/.test(line);
   const items: string[] = [];
   while (i < lines.length && LIST_ITEM.test(lines[i] ?? "")) {
    const match = LIST_ITEM.exec(lines[i] ?? "");
    if (match) items.push(match[1] ?? "");
    i += 1;
   }
   const ListTag = ordered ? "ol" : "ul";
   blocks.push(
    <ListTag
     key={`block-${blockKey}`}
     className={
      ordered
       ? "my-4 list-decimal space-y-2 pl-6 text-[15px] leading-7 text-ink-secondary marker:text-ink-muted sm:text-base"
       : "my-4 list-disc space-y-2 pl-6 text-[15px] leading-7 text-ink-secondary marker:text-ink-muted sm:text-base"
     }
    >
     {items.map((item, index) => (
      <li key={index}>{inlineNodes(item, `li-${blockKey}-${index}`)}</li>
     ))}
    </ListTag>,
   );
   blockKey += 1;
   continue;
  }

  const paragraphLines: string[] = [];
  while (
   i < lines.length &&
   (lines[i] ?? "").trim() !== "" &&
   !/^```/.test(lines[i] ?? "") &&
   !/^#{1,4}\s+/.test(lines[i] ?? "") &&
   !/^\s*>\s?/.test(lines[i] ?? "") &&
   !LIST_ITEM.test(lines[i] ?? "") &&
   !/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i] ?? "")
  ) {
   paragraphLines.push((lines[i] ?? "").trim());
   i += 1;
  }
  blocks.push(
   <p
    key={`block-${blockKey}`}
    className="my-4 text-[15px] leading-8 text-ink-secondary sm:text-base"
   >
    {inlineNodes(paragraphLines.join(" "), `p-${blockKey}`)}
   </p>,
  );
  blockKey += 1;
 }

 if (blocks.length === 0) return null;
 return <div className="markdown-body">{blocks}</div>;
}
