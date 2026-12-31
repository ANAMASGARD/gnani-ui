"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyButton({ text, label }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const feedback =
    state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : label;
  const Icon = state === "copied" ? Check : Copy;
  return (
    <Button
      size={label || state === "failed" ? "default" : "icon"}
      variant={label ? "outline" : "ghost"}
      title={feedback || "Copy code"}
      aria-label={feedback || "Copy code"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("copied");
        } catch {
          setState("failed");
        }
        setTimeout(() => setState("idle"), 1800);
      }}
    >
      <Icon data-icon="inline-start" />
      {(label || state === "failed") && feedback}
    </Button>
  );
}

export function Code({ text }: { text: string }) {
  return (
    <div className="code-block">
      <CopyButton text={text} />
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  );
}
