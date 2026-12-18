import { beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ createClient: vi.fn(), history: vi.fn(), events: vi.fn(), logo: vi.fn(), pdf: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("./member.service", () => ({
  createMemberSheetReaders: () => ({ history: mocks.history, events: mocks.events }),
}));
vi.mock("@/modules/organization/services/organization-report-logo.service", () => ({ loadOrganizationReportLogo: mocks.logo }));
vi.mock("@/modules/auth/services/church-logo.service", () => ({ loadChurchLogoDataUri: mocks.logo }));
vi.mock("./member-sheet-pdf.service", () => ({ createMemberSheetPdf: mocks.pdf }));

import { generateMemberSheetDownload, loadMemberSheetDocument } from "./member-sheet.service";

const memberId = "9ed2934a-8326-4abd-8c59-e4b0865acb95";
const context = {
  church: { id: "church-1", name: "Igreja de teste", logoUrl: null },
  profile: { id: "profile-1" },
  access: { scope: "CHURCH" },
  permissions: Object.values(PERMISSIONS),
} as AuthContext;

const basic = { includeHistory: false, includeEvents: false };
const member = {
  id: memberId, congregation_id: "congregation-1", full_name: "Ana de Teste", member_code: "MEM0042",
  gender: "FEMALE", member_status: "ACTIVE", birth_date: "1990-02-10", marital_status: "MARRIED",
  whatsapp: "62999999999", email: "ana@example.invalid", address: "Rua de Teste", number: "10",
  district: "Centro", city: "Goiânia", state: "GO", zip_code: "74000000", father_name: "Pai",
  mother_name: "Mãe", spouse_name: "Cônjuge", conversion_date: "2010-01-02", baptism_date: "2011-02-03",
  baptism_church: "Igreja do batismo", has_holy_spirit_baptism: true, holy_spirit_baptism_date: null,
  received_by: "LETTER", received_date: "2015-03-04", congregations: { name: "Central" },
  notes: "OBSERVACAO_INTERNA_NAO_EXPORTAR", pastoral_notes: "NOTA_PASTORAL_NAO_EXPORTAR",
};

function database(overrides: Record<string, unknown> = {}, errorTable?: string, churchReady?: Promise<void>, memberReady?: Promise<void>) {
  const records: Record<string, unknown> = {
    members: member,
    churches: { name: "Igreja de Teste", address: "Rua da Igreja", number: "1", city: "Goiânia", state: "GO", phone: "6233333333", document: "00000000000100" },
    app_settings: { display_church_name: "Nome da igreja configurado", logo_url: null },
    member_sensitive_identity: { cpf: "00000000000", rg: "RG-TESTE", issuing_agency: "SSP-GO" },
    member_roles: [{ status: "ACTIVE", title_variant: "AUTO", role: { name: "Diácono", female_name: "Diaconisa" } }],
    ...overrides,
  };
  const queries = new Map<string, Record<string, ReturnType<typeof vi.fn>>>();
  const from = vi.fn((table: string) => {
    const result = { data: records[table] ?? null, error: table === errorTable ? { message: "private database detail" } : null };
    const query: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const method of ["select", "eq", "is", "order", "limit"]) query[method] = vi.fn(() => query);
    query.maybeSingle = vi.fn(async () => {
      if (table === "churches" && churchReady) await churchReady;
      if (table === "members" && memberReady) await memberReady;
      return result;
    });
    query.then = vi.fn((resolve) => Promise.resolve(result).then(resolve));
    queries.set(table, query);
    return query;
  });
  const rpc = vi.fn<(name: string, args?: Record<string, unknown>) => Promise<{ data: boolean; error: { message: string } | null }>>()
    .mockResolvedValue({ data: true, error: null });
  mocks.createClient.mockResolvedValue({ from, rpc });
  return { from, queries, rpc };
}

describe("loadMemberSheetDocument", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.logo.mockResolvedValue({ logoDataUri: null });
    mocks.pdf.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
    mocks.history.mockResolvedValue({ items: [], total: 0, page: 1, pageCount: 0 });
    mocks.events.mockResolvedValue({ items: [], total: 0, page: 1, pageCount: 0 });
  });

  it("inicia a logo configurada antes de terminar a consulta da igreja e lê as configurações uma vez", async () => {
    const churchReady = Promise.withResolvers<void>();
    const db = database({ app_settings: { logo_url: "configurada" }, churches: { name: "Igreja", logo_url: "padrão" } },
      undefined, churchReady.promise);
    const loading = loadMemberSheetDocument(context, memberId, basic);
    try {
      await vi.waitFor(() => expect(mocks.logo).toHaveBeenCalledWith("configurada", context.church.id, expect.anything(), "sheet"));
    } finally {
      churchReady.resolve();
    }
    await loading;
    expect(mocks.logo).toHaveBeenCalledOnce();
    expect(db.queries.get("app_settings")!.maybeSingle).toHaveBeenCalledOnce();
  });

  it("usa a logo da igreja na ausência da configuração e não tenta outra fonte se a configuração falhar", async () => {
    const churches = { name: "Igreja", logo_url: "padrão" };
    database({ churches });
    await loadMemberSheetDocument(context, memberId, basic);
    expect(mocks.logo).toHaveBeenCalledWith("padrão", context.church.id, expect.anything(), "sheet");
    mocks.logo.mockClear();
    database({ churches }, "app_settings");
    await expect(loadMemberSheetDocument(context, memberId, basic)).rejects.toThrow("MEMBER_SHEET_LOAD_FAILED");
    expect(mocks.logo).not.toHaveBeenCalled();
  });

  it("prepara a logo enquanto o histórico ainda está carregando", async () => {
    database({ app_settings: { logo_url: "logo" } });
    const pending = Promise.withResolvers<{ items: []; total: number; pageCount: number }>();
    mocks.history.mockReturnValueOnce(pending.promise);
    const pdfLogoPng = new Uint8Array([1, 2]);
    mocks.logo.mockResolvedValue({ logoDataUri: null, pdfLogoPng });
    const loading = loadMemberSheetDocument(context, memberId, { ...basic, includeHistory: true });
    await vi.waitFor(() => expect(mocks.logo).toHaveBeenCalledWith("logo", context.church.id, expect.anything(), "sheet"));
    pending.resolve({ items: [], total: 0, pageCount: 0 });
    expect((await loading).church.pdfLogoPng).toBe(pdfLogoPng);
  });

  it("monta só os campos do modelo e respeita igreja, membro e exclusão lógica", async () => {
    const db = database();
    const result = await loadMemberSheetDocument(context, memberId, basic);
    expect(result.member).toEqual({ fullName: "Ana de Teste", memberCode: "MEM0042", role: "Diaconisa", congregationName: "Central" });
    expect(result.church.name).toBe("Nome da igreja configurado");
    expect(result.history).toBeNull();
    expect(result.events).toBeNull();
    expect(result.groups[0].fields).toContainEqual({ label: "Estado civil", value: "Casada" });
    expect(result.groups.find((group) => group.title === "Histórico de fé")?.fields).toContainEqual({ label: "Batismo com Espírito Santo", value: "Sim · Data não informada" });
    expect(JSON.stringify(result)).not.toContain("NAO_EXPORTAR");
    expect(mocks.history).not.toHaveBeenCalled();
    expect(mocks.events).not.toHaveBeenCalled();
    expect(db.queries.get("members")!.eq).toHaveBeenCalledWith("church_id", context.church.id);
    expect(db.queries.get("members")!.eq).toHaveBeenCalledWith("id", memberId);
    expect(db.queries.get("members")!.is).toHaveBeenCalledWith("deleted_at", null);
    expect(db.rpc).toHaveBeenCalledWith("can_access_member", { p_church_id: context.church.id, p_member_id: memberId, p_congregation_id: null });
    for (const table of ["member_sensitive_identity", "member_roles"]) {
      expect(db.queries.get(table)!.eq).toHaveBeenCalledWith("church_id", context.church.id);
      expect(db.queries.get(table)!.eq).toHaveBeenCalledWith("member_id", memberId);
      expect(db.queries.get(table)!.is).toHaveBeenCalledWith("deleted_at", null);
    }
    expect(db.from.mock.calls.flat()).not.toContain("member_pastoral_notes");
    expect(db.from.mock.calls.flat()).not.toContain("member_documents");
    expect(db.from.mock.calls.flat()).not.toContain("financial_transactions");
  });

  it.each([PERMISSIONS.membersViewBasic, PERMISSIONS.membersViewFull, PERMISSIONS.membersExport])(
    "nega a ficha sem %s", async (permission) => {
      database();
      await expect(loadMemberSheetDocument({ ...context, permissions: context.permissions.filter((value) => value !== permission) }, memberId, basic))
        .rejects.toThrow("MEMBER_SHEET_PERMISSION_DENIED");
      expect(mocks.createClient).not.toHaveBeenCalled();
    },
  );

  it("inclui somente os novos dados pessoais aprovados na consulta e na ficha", async () => {
    const db = database({ members: { ...member, nationality: "Brasileira", natural_city: "Goiânia", natural_state: "GO", profession: "Professora", education_level: "Ensino superior completo", country: "PAIS_NAO_EXPORTAR", previous_church: "IGREJA_NAO_EXPORTAR", member_type: "VISITOR" } });
    const result = await loadMemberSheetDocument(context, memberId, basic);
    const fields = result.groups.flatMap((group) => group.fields);
    expect(fields).toEqual(expect.arrayContaining([
      { label: "Nacionalidade", value: "Brasileira" },
      { label: "Naturalidade / UF", value: "Goiânia / GO" },
      { label: "Profissão", value: "Professora" },
      { label: "Escolaridade", value: "Ensino superior completo" },
    ]));
    const selected = db.queries.get("members")!.select.mock.calls[0][0].split(", ");
    for (const key of ["nationality", "natural_city", "natural_state", "profession", "education_level"]) expect(selected).toContain(key);
    for (const key of ["notes", "pastoral_notes", "country", "member_type", "previous_church", "letter_origin_church"]) expect(selected).not.toContain(key);
    expect(JSON.stringify(result)).not.toMatch(/NAO_EXPORTAR|Visitante/);
  });

  it.each([
    [null, null, "Não informado"],
    ["Goiânia", null, "Goiânia"],
    [null, "GO", "GO"],
    ["  Goiânia  ", "  GO  ", "Goiânia / GO"],
  ])("formata naturalidade parcial sem inventar dados: %s / %s", async (city, state, expected) => {
    database({ members: { ...member, natural_city: city, natural_state: state, nationality: null, profession: "  ", education_level: null } });
    const fields = (await loadMemberSheetDocument(context, memberId, basic)).groups.flatMap((group) => group.fields);
    expect(fields.find((field) => field.label === "Naturalidade / UF")?.value).toBe(expected);
    for (const label of ["Nacionalidade", "Profissão", "Escolaridade"]) expect(fields.find((field) => field.label === label)?.value).toBe("Não informado");
  });

  it("organiza os campos existentes do endereço e omite complemento vazio", async () => {
    database();
    const address = (await loadMemberSheetDocument(context, memberId, basic)).groups.find((group) => group.title === "Endereço");
    expect(address?.fields).toEqual([
      { label: "Logradouro e número", value: "Rua de Teste, 10" },
      { label: "Bairro", value: "Centro" },
      { label: "Cidade", value: "Goiânia" },
      { label: "Estado", value: "GO" },
      { label: "CEP", value: "74000-000" },
    ]);
    database({ members: { ...member, complement: "Sala 2" } });
    expect((await loadMemberSheetDocument(context, memberId, basic)).groups.find((group) => group.title === "Endereço")?.fields)
      .toContainEqual({ label: "Complemento", value: "Sala 2" });
  });

  it("carrega os nomes pastorais da igreja autenticada e omite nomes vazios", async () => {
    const db = database({ churches: { name: "Igreja de Teste", senior_pastor_name: "  Paulo de Teste  ", senior_pastor_spouse_name: "Ana de Teste" } });
    const result = await loadMemberSheetDocument(context, memberId, basic);
    expect(result.church.pastorNames).toEqual(["Paulo de Teste", "Ana de Teste"]);
    expect(db.queries.get("churches")!.eq).toHaveBeenCalledWith("id", context.church.id);
    expect(db.queries.get("churches")!.is).toHaveBeenCalledWith("deleted_at", null);
    expect(db.queries.get("churches")!.select.mock.calls[0][0]).toContain("senior_pastor_name, senior_pastor_spouse_name");
    database({ churches: { name: "Igreja de Teste", senior_pastor_name: "  ", senior_pastor_spouse_name: null } });
    expect((await loadMemberSheetDocument(context, memberId, basic)).church.pastorNames).toEqual([]);
  });

  it.each([
    [PERMISSIONS.memberHistoryView, { ...basic, includeHistory: true }],
    [PERMISSIONS.eventsView, { ...basic, includeEvents: true }],
    [PERMISSIONS.eventRegistrationsView, { ...basic, includeEvents: true }],
  ])("nega seção pedida sem %s", async (permission, options) => {
    database();
    await expect(loadMemberSheetDocument({ ...context, permissions: context.permissions.filter((value) => value !== permission) }, memberId, options))
      .rejects.toThrow("MEMBER_SHEET_PERMISSION_DENIED");
  });

  it("não consulta identidade nem cargo sem suas permissões", async () => {
    const db = database();
    const result = await loadMemberSheetDocument({ ...context, permissions: [PERMISSIONS.membersExport, PERMISSIONS.membersViewBasic, PERMISSIONS.membersViewFull] }, memberId, basic);
    expect(db.from.mock.calls.flat()).not.toContain("member_sensitive_identity");
    expect(db.from.mock.calls.flat()).not.toContain("member_roles");
    expect(JSON.stringify(result)).not.toContain("RG-TESTE");
    expect(result.groups[0].fields.find((field) => field.label === "CPF")?.value).toBe("Informação restrita");
    expect(result.member.role).toBeNull();
  });

  it("seleciona o cargo ativo mais recente, como na consulta do cadastro", async () => {
    const db = database();
    await loadMemberSheetDocument(context, memberId, basic);
    const roles = db.queries.get("member_roles")!;
    expect(roles.eq).toHaveBeenCalledWith("status", "ACTIVE");
    expect(roles.order).toHaveBeenCalledWith("start_date", { ascending: false });
    expect(roles.limit).toHaveBeenCalledWith(1);
  });

  it("nega membro inexistente, arquivado ou invisível pela RLS", async () => {
    database({ members: null });
    await expect(loadMemberSheetDocument(context, memberId, basic)).rejects.toThrow("MEMBER_SHEET_NOT_FOUND");
    expect(mocks.history).not.toHaveBeenCalled();
  });

  it.each(["CHURCH", "CONGREGATION"] as const)("confere %s em paralelo com o cadastro e aguarda ambos antes das seções", async (scope) => {
    const congregationId = scope === "CHURCH" ? null : member.congregation_id;
    const ready = Promise.withResolvers<void>();
    const db = database({}, undefined, undefined, ready.promise);
    const loading = loadMemberSheetDocument({ ...context, access: { ...context.access, scope, congregationId } }, memberId,
      { includeHistory: true, includeEvents: true });
    try {
      await vi.waitFor(() => expect(db.rpc).toHaveBeenCalledWith("can_access_member",
        { p_church_id: context.church.id, p_member_id: memberId, p_congregation_id: congregationId }));
      expect(db.from.mock.calls.flat()).toEqual(["members"]);
      if (congregationId) expect(db.queries.get("members")!.eq).toHaveBeenCalledWith("congregation_id", congregationId);
      expect(mocks.history).not.toHaveBeenCalled();
      expect(mocks.events).not.toHaveBeenCalled();
    } finally {
      ready.resolve();
      await loading;
    }
  });

  it.each([null, "outra"])("recusa congregação ausente ou divergente mesmo se a RPC permitir (%s)", async (congregationId) => {
    const db = database();
    const access = { ...context.access, scope: "CONGREGATION" as const, congregationId };
    await expect(loadMemberSheetDocument({ ...context, access }, memberId, basic)).rejects.toThrow("MEMBER_SHEET_NOT_FOUND");
    expect(db.from.mock.calls.flat().filter((name) => name !== "members")).toEqual([]);
  });

  it("aguarda o escopo e bloqueia a ficha se a RPC falhar", async () => {
    const db = database();
    const scope = Promise.withResolvers<{ data: boolean; error: { message: string } }>();
    db.rpc.mockReturnValueOnce(scope.promise);
    const loading = loadMemberSheetDocument(context, memberId, { includeHistory: true, includeEvents: true });
    await vi.waitFor(() => expect(db.rpc).toHaveBeenCalledOnce());
    expect(db.from.mock.calls.flat()).toEqual(["members"]);
    expect(mocks.history).not.toHaveBeenCalled();
    expect(mocks.events).not.toHaveBeenCalled();
    scope.resolve({ data: false, error: { message: "private" } });
    await expect(loading).rejects.toThrow("MEMBER_SHEET_LOAD_FAILED");
    expect(db.from.mock.calls.flat()).toEqual(["members"]);
  });

  it("nega escopo recusado antes de consultar os demais dados", async () => {
    const db = database();
    db.rpc.mockResolvedValue({ data: false, error: null });
    await expect(loadMemberSheetDocument(context, memberId, basic)).rejects.toThrow("MEMBER_SHEET_NOT_FOUND");
    expect(db.from.mock.calls.flat()).toEqual(["members"]);
  });

  it("carrega todas as páginas e exclui histórico sensível também na projeção", async () => {
    database();
    const historyItem = { id: "h1", title: "Alteração", eventDate: "2026-01-01", type: "STATUS_CHANGED", oldValue: "INACTIVE", newValue: "ACTIVE", description: "Retorno", sensitive: false };
    const historyPage = Array.from({ length: 19 }, (_, index) => ({ ...historyItem, id: `h${index + 1}` }));
    mocks.history.mockResolvedValueOnce({ items: [...historyPage, { ...historyItem, id: "secret", sensitive: true, description: "SEGREDO" }], total: 21, page: 1, pageCount: 2 })
      .mockResolvedValueOnce({ items: [{ ...historyItem, id: "h21", title: "Último histórico" }], total: 21, page: 2, pageCount: 2 });
    const eventPage = Array.from({ length: 20 }, (_, index) => ({ id: `e${index + 1}`, name: "Evento", startsAt: "2026-01-01T22:00:00Z", location: "Templo" }));
    mocks.events.mockResolvedValueOnce({ items: eventPage, total: 21, page: 1, pageCount: 2 })
      .mockResolvedValueOnce({ items: [{ id: "e21", name: "Último evento", startsAt: "2026-01-02T22:00:00Z", location: "Templo" }], total: 21, page: 2, pageCount: 2 });
    const result = await loadMemberSheetDocument(context, memberId, { includeHistory: true, includeEvents: true });
    expect(result.history).toHaveLength(20);
    expect(result.events).toHaveLength(21);
    expect(result.history?.at(-1)?.title).toBe("Último histórico");
    expect(result.history?.[0].change).toBe("Inativo → Ativo");
    expect(result.events?.at(-1)?.name).toBe("Último evento");
    expect(JSON.stringify(result)).not.toContain("SEGREDO");
    expect(mocks.history).toHaveBeenNthCalledWith(2, 2);
    expect(mocks.events).toHaveBeenNthCalledWith(2, 2);
  });

  it("não produz uma ficha parcial quando uma consulta falha", async () => {
    database({}, "member_sensitive_identity");
    await expect(loadMemberSheetDocument(context, memberId, basic)).rejects.toThrow("MEMBER_SHEET_LOAD_FAILED");
  });

  it.each(["history", "events"] as const)("confere o limite por seção da ficha em %s", async section => {
    database();
    const reader = mocks[section];
    let current = 0;
    reader.mockImplementation(async () => {
      const page = ++current;
      const items = Array.from({ length: 20 }, (_, i) => ({
        id: String(page * 20 + i), title: "Teste", name: "Teste",
        eventDate: "2026-01-01", startsAt: "2026-01-01T12:00:00Z", sensitive: false,
      }));
      return { items, page, total: 10_000, pageCount: 500 };
    });
    const options = { includeHistory: section === "history", includeEvents: section === "events" };
    const doc = await loadMemberSheetDocument(context, memberId, options);
    expect(doc[section]).toHaveLength(10_000);
    expect(current).toBe(500);
    reader.mockResolvedValueOnce({ items: [], total: 10_001, page: 1, pageCount: 501 });
    await expect(loadMemberSheetDocument(context, memberId, options)).rejects.toThrow("MEMBER_SHEET_TOO_LARGE");
    expect(reader).toHaveBeenCalledTimes(501);
  });

  it("recusa uma exportação acima do limite sem carregar as próximas páginas", async () => {
    database();
    mocks.history.mockResolvedValue({ items: [], total: 10_001, page: 1, pageCount: 501 });
    await expect(loadMemberSheetDocument(context, memberId, { ...basic, includeHistory: true })).rejects.toThrow("MEMBER_SHEET_TOO_LARGE");
    expect(mocks.history).toHaveBeenCalledTimes(1);
  });

  it.each([
    { items: [], total: 21, page: 2, pageCount: 2 },
    { items: [{ id: "e1" }], total: 21, page: 2, pageCount: 2 },
    { items: [{ id: "e21" }], total: 22, page: 2, pageCount: 2 },
  ])("recusa paginação incompleta ou alterada durante a emissão: %j", async (secondPage) => {
    database();
    mocks.events.mockResolvedValueOnce({ items: Array.from({ length: 20 }, (_, index) => ({ id: `e${index + 1}`, name: "Evento", startsAt: "2026-01-01T22:00:00Z", location: "Templo" })), total: 21, page: 1, pageCount: 2 })
      .mockResolvedValueOnce({ ...secondPage, items: secondPage.items.map((item) => ({ ...item, name: "Evento", startsAt: "2026-01-01T22:00:00Z", location: "Templo" })) });
    await expect(loadMemberSheetDocument(context, memberId, { ...basic, includeEvents: true })).rejects.toThrow("MEMBER_SHEET_LOAD_FAILED");
  });

  it("registra auditoria sem dados pessoais antes de devolver o PDF", async () => {
    const db = database();
    const result = await generateMemberSheetDownload(context, memberId, basic);
    expect(result.fileName).toBe("ficha-membro-MEM0042.pdf");
    expect(result.body).toEqual(new Uint8Array([37, 80, 68, 70]));
    const audit = db.rpc.mock.calls.find(([name]) => name === "log_audit");
    expect(audit).toBeDefined();
    expect(JSON.stringify(audit)).not.toContain(member.full_name);
    expect(JSON.stringify(audit)).not.toContain(member.email);
    expect(JSON.stringify(audit)).not.toContain("00000000000");
    expect(audit?.[1]).toMatchObject({ p_church_id: context.church.id, p_entity_id: memberId, p_action: "EXPORT_MEMBER_SHEET" });
  });

  it("não libera download quando a auditoria falha", async () => {
    const db = database();
    db.rpc.mockImplementation(async (name: string) => ({ data: true, error: name === "log_audit" ? { message: "private" } : null }));
    await expect(generateMemberSheetDownload(context, memberId, basic)).rejects.toThrow("MEMBER_SHEET_AUDIT_FAILED");
  });
});
