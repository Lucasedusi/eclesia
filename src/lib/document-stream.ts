// The renderer has completed and authorization has succeeded. Expose bounded
// chunks on demand, without allocating another copy of the entire document.
export function documentStream(bytes: Uint8Array, signal: AbortSignal) {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (signal.aborted) {
        controller.error(signal.reason);
        return;
      }
      const end = Math.min(offset + 64 * 1024, bytes.byteLength);
      if (end > offset) controller.enqueue(bytes.subarray(offset, end));
      offset = end;
      if (offset === bytes.byteLength) controller.close();
    },
  }, { highWaterMark: 0 });
}
