import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const mock = vi.hoisted(() => ({ save: vi.fn(), invalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mock.invalidate }));
vi.mock("@/modules/assets/services/asset.service", () => ({ saveAsset: mock.save }));

const request = (headers = {}, body = "{}") => new Request("http://localhost/api/assets", {
  method: "POST", body, headers: { "Content-Type": "application/json", origin: "http://localhost", ...headers },
});
beforeEach(() => vi.resetAllMocks());

it("recusa origens externas, formatos inesperados e cargas excessivas antes de gravar", async () => {
  expect((await POST(request({ origin: "https://outra.invalid" }))).status).toBe(403);
  expect((await POST(request({ "sec-fetch-site": "cross-site" }))).status).toBe(403);
  expect((await POST(request({ "Content-Type": "text/plain" }))).status).toBe(415);
  expect((await POST(request({}, "1".repeat(25000)))).status).toBe(413);
  expect((await POST(request({}, "{"))).status).toBe(400);
  expect(mock.save).not.toHaveBeenCalled();
  expect(mock.invalidate).not.toHaveBeenCalled();
});

it("invalida somente Patrimônio após gravar e responde sem cache", async () => {
  mock.save.mockResolvedValueOnce({ status: "conflict", message: "Conflito" })
    .mockResolvedValueOnce({ status: "success", id: crypto.randomUUID(), page: { status: "error" } });
  expect((await POST(request())).status).toBe(409);
  expect(mock.invalidate).not.toHaveBeenCalled();
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(mock.invalidate).toHaveBeenCalledExactlyOnceWith("/patrimonio");
});
