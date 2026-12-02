"use client";

import { useState } from "react";

export function SqlBlock({ sql, assumptions }: { sql: string; assumptions: string[] }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false); // clipboard access can be denied; the SQL stays selectable
    }
  }

  return (
    <details className="rounded-lg border border-line bg-surface-alt text-sm">
      <summary className="cursor-pointer px-3 py-2 font-medium">SQL yang dijalankan</summary>
      <div className="border-t border-line p-3">
        <pre className="overflow-x-auto text-xs whitespace-pre-wrap">{sql}</pre>
        <button type="button" onClick={() => void copy()} className="btn btn-secondary btn-sm mt-2">
          {copied ? "Tersalin" : "Salin SQL"}
        </button>
        {assumptions.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-medium text-foreground">Asumsi</p>
            <ul className="mt-1 list-disc pl-5 text-xs text-foreground">
              {assumptions.map((assumption) => (
                <li key={assumption}>{assumption}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}
