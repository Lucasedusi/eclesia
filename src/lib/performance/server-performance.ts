import "server-only";

type PerformanceMeta = {
  supabaseCalls?: number | null;
  cachedFetches?: number;
  route?: string;
  rows?: number;
  observeRuntime?: boolean;
};

const isEnabled = process.env.PERFORMANCE_TELEMETRY_ENABLED !== "false";
const seenOperations = new Set<string>();

export async function measureServerOperation<T>(
  label: string,
  operation: () => PromiseLike<T>,
  meta: PerformanceMeta = {},
): Promise<T> {
  if (!isEnabled) return operation();

  // performance.now() é apropriado para medir duração e também funciona
  // dentro de "use cache". Não use APIs de dados de requisição, UUIDs ou
  // Date.now() aqui: Cache Components pode executar esta função ao preencher
  // caches, antes de existir uma navegação real.
  const startedAt = performance.now();
  const cacheState = seenOperations.has(label) ? "warm" : "cold";
  seenOperations.add(label);
  let status: "success" | "error" = "success";
  let outputBytes: number | undefined;
  try {
    const result = await operation();
    if (result instanceof Uint8Array) outputBytes = result.byteLength;
    return result;
  } catch (error) {
    status = "error";
    throw error;
  } finally {
    const duration = performance.now() - startedAt;
    console.info("[server-performance]", {
      operation: label,
      durationMs: Number(duration.toFixed(1)),
      ...(meta.rows === undefined ? {} : { rows: meta.rows }),
      ...(outputBytes === undefined ? {} : { outputBytes }),
      ...(meta.supabaseCalls == null ? {} : { supabaseCalls: meta.supabaseCalls }),
      ...(meta.cachedFetches === undefined ? {} : { cachedFetches: meta.cachedFetches }),
      route: meta.route,
      status,
      // First observation of this operation in the process, not a CDN or data-cache hit.
      cacheState,
      ...(meta.observeRuntime && status === "success" ? { processAgeAtEndMs: Math.round(process.uptime() * 1000) } : {}),
    });
  }
}
