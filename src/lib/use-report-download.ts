"use client";

import { useRef, useState } from "react";

const contentTypes = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

type DownloadOptions = {
  endpoint: string;
  filenamePrefix: string;
  successMessage: string;
};

export function useReportDownload<Input extends { format: keyof typeof contentTypes }>({
  endpoint,
  filenamePrefix,
  successMessage,
}: DownloadOptions) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; message: string; status?: number } | null>(null);
  const downloading = useRef(false);

  async function download(input: Input, request?: { headers: Record<string, string>; body: unknown }) {
    if (downloading.current) return;
    downloading.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json", ...request?.headers },
        body: JSON.stringify(request?.body ?? input),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        setFeedback({
          error: true, status: response.status,
          message: typeof payload?.message === "string" ? payload.message : "Não foi possível baixar o relatório. Tente novamente.",
        });
        return;
      }
      if (!response.headers.get("Content-Type")?.includes(contentTypes[input.format])) {
        setFeedback({ error: true, message: "Entre novamente e tente gerar o relatório." });
        return;
      }

      const url = URL.createObjectURL(await response.blob());
      try {
        const anchor = document.createElement("a");
        const disposition = response.headers.get("Content-Disposition") ?? "";
        anchor.href = url;
        anchor.download = /filename="([A-Za-z0-9_-]+\.(?:pdf|xlsx))"/.exec(disposition)?.[1] ?? `${filenamePrefix}.${input.format}`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setFeedback({ error: false, message: successMessage });
    } catch {
      setFeedback({ error: true, message: "Não foi possível baixar o relatório. Tente novamente." });
    } finally {
      downloading.current = false;
      setBusy(false);
    }
  }

  return { busy, feedback, download, setFeedback };
}
