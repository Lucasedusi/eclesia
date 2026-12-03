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
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const downloading = useRef(false);

  async function download(input: Input) {
    if (downloading.current) return;
    downloading.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(typeof payload?.message === "string" ? payload.message : "Não foi possível baixar o relatório. Tente novamente.");
      }
      if (!response.headers.get("Content-Type")?.includes(contentTypes[input.format])) {
        throw new Error("Entre novamente e tente gerar o relatório.");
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
    } catch (error) {
      setFeedback({ error: true, message: error instanceof Error ? error.message : "Não foi possível gerar o relatório agora. Tente novamente." });
    } finally {
      downloading.current = false;
      setBusy(false);
    }
  }

  return { busy, feedback, download, setFeedback };
}
