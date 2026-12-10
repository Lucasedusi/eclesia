import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { INITIAL_ACTION_STATE } from "../types/auth.types";
import { loginAction, logoutAction, signUpAction, updatePasswordAction } from "./auth.actions";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  getUser: vi.fn(),
  getClaims: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  deleteCookie: vi.fn(),
  createUser: vi.fn(),
  registration: vi.fn(),
  destination: vi.fn(),
  redirect: vi.fn(() => { throw new Error("navigation"); }),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims: mocks.getClaims, getUser: mocks.getUser, signInWithPassword: mocks.signIn, updateUser: mocks.updateUser, signOut: mocks.signOut } }),
}));
vi.mock("../services/access-context.service", () => ({
  getAuthenticatedDestination: mocks.destination,
  CHURCH_CONTEXT_COOKIE: "church-context",
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ auth: { admin: { createUser: mocks.createUser } } }),
}));
vi.mock("../services/initial-registration.service", () => ({
  getInitialRegistrationAvailability: mocks.registration,
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: vi.fn(), delete: mocks.deleteCookie }) }));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, RedirectType: { replace: "replace" } }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPABASE_SECRET_KEY", "only-for-tests");
  mocks.getClaims.mockResolvedValue({ data: { claims: {
    sub: "test-user", session_id: "login", amr: [{ method: "otp", timestamp: Math.floor(Date.now() / 1000) }],
  } } });
  mocks.signIn.mockResolvedValue({ data: { user: { id: "test-user" }, session: {} }, error: null });
  mocks.getUser.mockResolvedValue({ data: { user: { id: "test-user" } }, error: null });
  mocks.destination.mockResolvedValue("/");
  mocks.updateUser.mockResolvedValue({ error: null });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function loginFields(next: string) {
  const form = new FormData();
  form.set("email", "teste@example.invalid");
  form.set("password", "Exemplo123");
  form.set("next", next);
  return form;
}

it.each([
  ["/", "/membros?status=ACTIVE", "/membros?status=ACTIVE"],
  ["/onboarding", "/membros", "/onboarding"],
  ["/", "//example.invalid", "/"],
  ["/onboarding", "/redefinir-senha", "/redefinir-senha"],
])("conclui o login com redirecionamento único (%s, %s)", async (destination, next, expected) => {
  mocks.destination.mockResolvedValue(destination);
  await expect(loginAction(INITIAL_ACTION_STATE, loginFields(next))).rejects.toThrow("navigation");
  expect(mocks.redirect).toHaveBeenCalledExactlyOnceWith(expected, "replace");
});

it.each([
  ["staging", true],
  ["production", false],
])("mede a autenticação por senha somente no staging (%s)", async (environment, enabled) => {
  vi.stubEnv("VERCEL_TARGET_ENV", environment);
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  let now = 100;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  mocks.signIn.mockImplementationOnce(async () => {
    now += 342;
    return { data: { user: { id: "test-user" }, session: {} }, error: null };
  });
  mocks.destination.mockImplementationOnce(async () => {
    now += 90;
    return "/";
  });
  await expect(loginAction(INITIAL_ACTION_STATE, loginFields("/"))).rejects.toThrow("navigation");
  if (enabled) {
    expect(info).toHaveBeenCalledExactlyOnceWith("[login-performance]", {
      operation: "login.signInWithPassword", durationMs: 342,
    });
  } else {
    expect(info).not.toHaveBeenCalled();
  }
});

it.each([
  { data: { user: null, session: null }, error: { message: "invalid credentials" } },
  { data: { user: null, session: {} }, error: null },
  { data: { user: { id: "test-user" }, session: null }, error: null },
])("mantém o formulário disponível quando o Auth não confirma o login", async response => {
  vi.stubEnv("VERCEL_TARGET_ENV", "staging");
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  mocks.signIn.mockResolvedValue(response);
  await expect(loginAction(INITIAL_ACTION_STATE, loginFields("/"))).resolves.toMatchObject({ status: "error" });
  expect(info).not.toHaveBeenCalled();
  expect(mocks.destination).not.toHaveBeenCalled();
  expect(mocks.redirect).not.toHaveBeenCalled();
});

function passwordFields() {
  const form = new FormData();
  form.set("password", "Exemplo123");
  form.set("passwordConfirmation", "Exemplo123");
  return form;
}

it("confirma a alteração e permite ao contador voltar ao Financeiro", async () => {
  mocks.destination.mockResolvedValue("/financeiro");
  const state = await updatePasswordAction(INITIAL_ACTION_STATE, passwordFields());
  expect(state).toMatchObject({ status: "success", redirectTo: "/financeiro" });
});

it("não tenta alterar a senha quando a sessão já terminou", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  const state = await updatePasswordAction(INITIAL_ACTION_STATE, passwordFields());
  expect(mocks.updateUser).not.toHaveBeenCalled();
  expect(state).toMatchObject({ status: "error", redirectTo: "/recuperar-senha" });
});

it("explica quando a senha escolhida já é a atual", async () => {
  mocks.updateUser.mockResolvedValue({ error: { code: "same_password" } });
  const state = await updatePasswordAction(INITIAL_ACTION_STATE, passwordFields());
  expect(state.fieldErrors?.password?.[0]).toContain("diferente");
});

it("leva a primeira conta criada para o onboarding", async () => {
  mocks.registration.mockResolvedValue({ available: true });
  mocks.createUser.mockResolvedValue({ data: { user: { id: "test-user" } }, error: null });
  const form = loginFields("/");
  form.set("fullName", "Nome de teste");
  form.set("passwordConfirmation", "Exemplo123");
  form.set("acceptedTerms", "on");
  await expect(signUpAction(INITIAL_ACTION_STATE, form)).rejects.toThrow("navigation");
  expect(mocks.redirect).toHaveBeenCalledExactlyOnceWith("/onboarding", "replace");
});

it("encerra a sessão, limpa a igreja ativa e substitui a página pelo login", async () => {
  await expect(logoutAction()).rejects.toThrow("navigation");
  expect(mocks.signOut).toHaveBeenCalledOnce();
  expect(mocks.deleteCookie).toHaveBeenCalledWith("church-context");
  expect(mocks.deleteCookie).toHaveBeenCalledWith("eklesias_activity");
  expect(mocks.redirect).toHaveBeenCalledExactlyOnceWith("/login?etapa=entrar", "replace");
});

it("o aviso de outra sessão não encerra um login posterior", async () => {
  const form = new FormData();
  form.set("sessionId", "other-login");
  await expect(logoutAction(form)).rejects.toThrow("navigation");
  expect(mocks.signOut).not.toHaveBeenCalled();
  expect(mocks.deleteCookie).not.toHaveBeenCalled();
});

it("bloqueia a troca de senha com um JWT válido após inatividade", async () => {
  mocks.getClaims.mockResolvedValue({ data: { claims: {
    sub: "test-user", session_id: "login", amr: [{ method: "otp", timestamp: Math.floor(Date.now() / 1000) - 1801 }],
  } } });
  const state = await updatePasswordAction(INITIAL_ACTION_STATE, passwordFields());
  expect(state).toMatchObject({ status: "error", redirectTo: "/recuperar-senha" });
  expect(mocks.updateUser).not.toHaveBeenCalled();
});
