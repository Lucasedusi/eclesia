import { beforeEach, expect, it, vi } from "vitest";
import { FinanceReportError } from "@/modules/finance/types/finance-report.types";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  access: vi.fn(),
  context: vi.fn(),
  report: vi.fn(),
  pdf: vi.fn(),
  informative: vi.fn(),
  ranking: vi.fn(),
  deliveries: vi.fn(),
  category: vi.fn(),
  daily: vi.fn(),
  statement: vi.fn(),
}));
vi.mock("@/modules/auth/services/access-context.service", () => ({
  resolveAccessContext: m.access,
}));
vi.mock("@/modules/finance/services/finance-access.service", () => ({
  financeContextForAccess: m.context,
}));
vi.mock("@/modules/finance/services/finance-report.service", () => ({
  getFinanceReport: m.report,
}));
vi.mock("@/modules/finance/services/finance-report-pdf.service", () => ({
  createFinanceReportPdf: m.pdf,
}));
vi.mock(
  "@/modules/finance/services/finance-informative-report.service",
  () => ({ getFinanceInformativeReport: m.informative }),
);
vi.mock("@/modules/finance/services/finance-administrative.service", () => ({
  getFinanceRankingReport: m.ranking,
  getFinanceDeliveryReport: m.deliveries,
}));
vi.mock("@/modules/finance/services/finance-category-report.service", () => ({
  getFinanceCategoryReport: m.category,
}));
vi.mock("@/modules/finance/services/finance-daily-report.service", () => ({
  getDailyCashFlowReport: m.daily,
}));
vi.mock("@/modules/finance/services/finance-statement.service", () => ({
  getFinanceStatementReport: m.statement,
}));
import { POST } from "./route";
const unit = "30000000-0000-4000-8000-000000000001";
const payload = { congregationId: unit, type: "SYNTHETIC", month: "2026-10" };
function request(body: unknown = payload, headers = {}) {
  return POST(
    new Request("http://localhost/api/finance/reports/pdf", {
      method: "POST",
      headers: {
        Origin: "http://localhost",
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    status: "ready",
    context: { permissions: ["finance.view"] },
  });
  m.context.mockResolvedValue({ congregationId: unit });
  m.report.mockResolvedValue({});
  m.pdf.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
  m.informative.mockResolvedValue({ type: "INFORMATIVE" });
});
const informative = {
  congregationId: unit,
  type: "INFORMATIVE",
  startMonth: "2026-08",
  endMonth: "2026-10",
  includePrebend: true,
  includeTransfer: false,
};
it("returns a period PDF for an authorized administrator", async () => {
  m.context.mockResolvedValue({
    congregationId: unit,
    capabilities: { view: true },
    auth: {
      profile: { status: "ACTIVE" },
      access: { role: "ADMIN", scope: "CHURCH", status: "ACTIVE" },
    },
  });
  const response = await request(informative);
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Disposition")).toContain(
    "informativo-2026-08-a-2026-10",
  );
  expect(m.report).not.toHaveBeenCalled();
});
it.each(["TREASURER", "SECRETARY"])(
  "denies a direct informative request by %s",
  async (role) => {
    m.context.mockResolvedValue({
      congregationId: unit,
      capabilities: { view: true },
      auth: {
        profile: { status: "ACTIVE" },
        access: { role, scope: "CHURCH", status: "ACTIVE" },
      },
    });
    expect((await request(informative)).status).toBe(403);
    expect(m.informative).not.toHaveBeenCalled();
  },
);
it("rejects reversed ranges and cashbox filters for the informative report", async () => {
  expect(
    (await request({ ...informative, startMonth: "2026-11" })).status,
  ).toBe(400);
  expect((await request({ ...informative, cashboxId: unit })).status).toBe(400);
});
it("returns private PDF after checking congregation scope", async () => {
  const response = await request();
  expect(response.status).toBe(200);
  expect(m.access).toHaveBeenCalledOnce();
  expect(response.headers.get("Content-Type")).toBe("application/pdf");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(m.context).toHaveBeenCalledWith({ permissions: ["finance.view"] }, {
    congregationId: unit,
    permission: "finance.view",
  });
});
const statement = {
  type: "STATEMENT",
  congregationId: unit,
  versionId: "30000000-0000-4000-8000-000000000002",
};
it("prints an authorized saved version using its own month and revision", async () => {
  const saved = { type: "STATEMENT", month: "2026-09", revision: 3 };
  m.statement.mockResolvedValue(saved);
  const response = await request(statement);
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("application/pdf");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("Content-Disposition")).toContain(
    "demonstrativo-2026-09-v3.pdf",
  );
  expect(m.context).toHaveBeenCalledWith({ permissions: ["finance.view"] }, {
    congregationId: unit,
    permission: "finance.view",
  });
  expect(m.statement).toHaveBeenCalledWith({ congregationId: unit }, statement.versionId);
  expect(m.pdf).toHaveBeenCalledWith(saved);
  expect(m.report).not.toHaveBeenCalled();
});
it("rejects invalid version selectors, forged statement data and inaccessible versions", async () => {
  for (const change of [
    { versionId: "invalid" }, { congregationId: undefined }, { churchId: unit },
    { month: "2026-10" }, { revision: 5 }, { cathedralTotalCents: 10 },
  ]) {
    expect((await request({ ...statement, ...change })).status).toBe(400);
  }
  expect(m.statement).not.toHaveBeenCalled();
  m.statement.mockRejectedValueOnce(new Error("FORBIDDEN"));
  expect((await request(statement)).status).toBe(403);
  expect(m.pdf).not.toHaveBeenCalled();
});
it("refuses unauthenticated and forbidden direct requests", async () => {
  m.access.mockResolvedValue({ status: "anonymous" });
  expect((await request()).status).toBe(401);
  m.access.mockResolvedValue({ status: "ready", context: { permissions: [] } });
  expect((await request()).status).toBe(403);
  expect(m.report).not.toHaveBeenCalled();
});
it("denies other congregation even when passed by URL client", async () => {
  m.context.mockRejectedValue(new Error("FORBIDDEN"));
  expect((await request()).status).toBe(403);
  expect(m.report).not.toHaveBeenCalled();
});
it.each([
  { ...payload, churchId: "other" },
  { ...payload, month: "2026-99" },
  { ...payload, congregationId: "invalid" },
])("rejects invalid input", async (body) => {
  expect((await request(body)).status).toBe(400);
});
it("rejects cross origin and oversized bodies", async () => {
  expect(
    (await request(payload, { Origin: "https://other.example" })).status,
  ).toBe(403);
  expect((await request({ data: "x".repeat(5000) })).status).toBe(413);
});
it.each([
  "REPORT_TOO_LARGE",
  "REPORT_RECONCILIATION_REQUIRED",
  "REPORT_CONFIGURATION_REQUIRED",
] as const)("returns actionable %s", async (code) => {
  m.report.mockRejectedValue(new FinanceReportError(code));
  const res = await request();
  expect(res.status).toBe(422);
  expect(await res.json()).toHaveProperty("message");
});
it("hides internal failures", async () => {
  m.report.mockRejectedValue(new Error("database secret"));
  const res = await request();
  expect(res.status).toBe(500);
  expect(await res.text()).not.toContain("secret");
});
it("accepts browser origin matching Host when Next rewrites the internal URL", async () => {
  expect(
    (
      await request(payload, {
        Origin: "http://127.0.0.1:3217",
        Host: "127.0.0.1:3217",
      })
    ).status,
  ).toBe(200);
});

it.each(["RANKING", "DELIVERIES"])(
  "protects global %s PDF against a treasurer and accepts an admin without a selected unit",
  async (type) => {
    const body =
      type === "RANKING"
        ? {
            type,
            startMonth: "2026-09",
            endMonth: "2026-09",
            includeInactive: false,
            includePrebend: true,
            includeTransfer: false,
          }
        : {
            type,
            month: "2026-09",
            includeInactive: false,
            filter: "PENDING",
            search: "",
          };
    const ctx = {
      capabilities: { view: true },
      auth: {
        profile: { status: "ACTIVE" },
        access: { role: "TREASURER", scope: "CHURCH", status: "ACTIVE" },
      },
    };
    m.context.mockResolvedValue(ctx);
    expect((await request(body)).status).toBe(403);
    m.context.mockResolvedValue({
      ...ctx,
      auth: { ...ctx.auth, access: { ...ctx.auth.access, role: "ADMIN" } },
    });
    m.ranking.mockResolvedValue({ type: "RANKING" });
    m.deliveries.mockResolvedValue({ type: "DELIVERIES" });
    expect((await request(body)).status).toBe(200);
  },
);

const categoryPayload = {
  congregationId: unit,
  type: "CATEGORY",
  dateFrom: "2026-01-01",
  dateTo: "2026-12-31",
  direction: "EXPENSE",
  presentation: "SUMMARY",
  categoryIds: [unit],
};
it("allows a treasurer category report with validated scope and period filename", async () => {
  m.context.mockResolvedValue({
    congregationId: unit,
    capabilities: { view: true },
    auth: { access: { role: "TREASURER", scope: "CONGREGATION" } },
  });
  m.category.mockResolvedValue({ type: "CATEGORY" });
  const result = await request(categoryPayload);
  expect(result.status).toBe(200);
  expect(result.headers.get("Content-Disposition")).toContain(
    "categorias-2026-01-01-a-2026-12-31",
  );
  expect(m.context).toHaveBeenCalledWith({ permissions: ["finance.view"] }, {
    congregationId: unit,
    permission: "finance.view",
  });
});
it("rejects category filters and out-of-scope requests before creating a PDF", async () => {
  expect((await request({ ...categoryPayload, categoryIds: [] })).status).toBe(
    400,
  );
  m.context.mockRejectedValueOnce(new Error("FORBIDDEN"));
  expect((await request(categoryPayload)).status).toBe(403);
  expect(m.pdf).not.toHaveBeenCalled();
});

const daily = {
  type: "DAILY",
  date: "2026-10-02",
  presentation: "DETAIL",
  includePayments: true,
};
it.each(["ADMIN", "TREASURER"])(
  "checks %s before generating the daily PDF",
  async (role) => {
    const context = {
      congregationId: unit,
      capabilities: { view: true },
      auth: {
        profile: { status: "ACTIVE" },
        access: { status: "ACTIVE", scope: "CHURCH", role },
      },
    };
    m.context.mockResolvedValue(context);
    m.daily.mockResolvedValue({ type: "DAILY" });
    const response = await request(daily);
    if (role === "ADMIN") {
      expect(response.status).toBe(200);
      expect(m.daily).toHaveBeenCalledWith(context, daily);
      expect(response.headers.get("Content-Disposition")).toContain(
        "fluxo-diario-detalhado-2026-10-02.pdf",
      );
    } else {
      expect(response.status).toBe(403);
      expect(m.daily).not.toHaveBeenCalled();
    }
  },
);
it("refuses unsupported date, congregation, pagination and list filters for daily PDFs", async () => {
  for (const extra of [
    { date: "2026-02-30" },
    { congregationId: unit },
    { page: 2 },
    { search: "oferta" },
  ]) {
    expect((await request({ ...daily, ...extra })).status).toBe(400);
  }
  expect(m.daily).not.toHaveBeenCalled();
});

it("requires a whole-Cathedral balance report with no payment breakdown", async () => {
  const options = {
    type: "DAILY",
    date: "2026-10-02",
    presentation: "BALANCES",
  };
  m.context.mockResolvedValue({
    capabilities: { view: true },
    auth: {
      profile: { status: "ACTIVE" },
      access: { role: "ADMIN", scope: "CHURCH", status: "ACTIVE" },
    },
  });
  for (const extra of [
    { box: unit },
    { includePayments: true },
    { congregationId: unit },
  ]) {
    expect((await request({ ...options, ...extra })).status).toBe(400);
  }
  const response = await request(options);
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Disposition")).toContain(
    "resumo-de-caixa-2026-10-02.pdf",
  );
});

it("keeps the complete daily selection and streams the last byte of a large document", async () => {
  const boxIds = Array.from({ length: 103 }, () => crypto.randomUUID());
  m.context.mockResolvedValue({
    congregationId: unit, capabilities: { view: true },
    auth: { profile: { status: "ACTIVE" }, access: { role: "ADMIN", scope: "CHURCH", status: "ACTIVE" } },
  });
  m.daily.mockResolvedValue({ type: "DAILY" });
  const bytes = new Uint8Array(5 * 1024 * 1024 + 1);
  bytes[bytes.length - 1] = 77;
  m.pdf.mockResolvedValueOnce(bytes);
  const response = await request({ ...daily, boxIds });
  expect(response.status).toBe(200);
  expect(m.daily).toHaveBeenCalledWith(expect.anything(), { ...daily, boxIds });
  const result = new Uint8Array(await response.arrayBuffer());
  expect(result.length).toBe(bytes.length);
  expect(result.at(-1)).toBe(77);
  expect((await request({ ...daily, boxIds: [...boxIds, boxIds[0]] })).status).toBe(400);
  expect((await request({ ...daily, boxIds: Array(4000).fill(unit) })).status).toBe(413);
  expect(m.daily).toHaveBeenCalledTimes(1);
});
