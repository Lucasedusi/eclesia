import "server-only";

export function isMemberDownloadOriginAllowed(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  // Next.js can normalize a loopback IP to localhost while the browser sends the original host.
  const expected = `${url.protocol}//${request.headers.get("host") || url.host}`;
  return (!origin || origin === expected) && request.headers.get("sec-fetch-site") !== "cross-site";
}

// Only called after the export has been audited. Avoid another full copy of the file.
export function memberDownloadStream(bytes: Uint8Array) {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = bytes.subarray(offset, offset + 64 * 1024);
      if (chunk.byteLength) controller.enqueue(chunk);
      offset += chunk.byteLength;
      if (offset === bytes.byteLength) controller.close();
    },
  });
}
