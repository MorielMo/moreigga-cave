"use client";

import { useState } from "react";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function Bookmarklet({
  code,
  label,
  hint,
}: {
  code: string;
  label: string;
  hint?: string;
}) {
  const [copied, setCopied] = useState(false);
  const href = "javascript:" + encodeURIComponent(code);
  const markup = `<a class="bookmarklet" href="${esc(href)}" title="Drag me to the bookmarks bar">⇢ ${esc(
    label
  )}</a>`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {/* React rewrites javascript: hrefs on its own elements, so the anchor is injected raw. */}
        <span dangerouslySetInnerHTML={{ __html: markup }} />
        <button className="btn btn-xs btn-ghost" onClick={copy} type="button">
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      {hint ? <span className="small dim">{hint}</span> : null}
    </div>
  );
}
