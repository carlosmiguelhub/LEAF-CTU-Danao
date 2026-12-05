"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * Copies `path` as a full link on this site (the origin comes from the browser, so it is right on every
 * deployment). Shows "Copied" for two seconds.
 */
export function CopyButton({ path, label }: { path: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(`${window.location.origin}${path}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      title={label}
      className="inline-flex items-center gap-1 rounded px-2 py-1 font-label text-label-md text-primary hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
    >
      <Icon name={copied ? "check" : "content_copy"} className="text-[16px]" />
      {copied ? "Copied" : label}
    </button>
  );
}
