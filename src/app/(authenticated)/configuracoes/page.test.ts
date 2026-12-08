import { beforeEach, expect, it, vi } from "vitest";
import SettingsPage from "./page";
import { ChurchSettingsForm } from "@/modules/auth/components/church-settings/church-settings-form";

const mocks = vi.hoisted(() => ({ single: vi.fn(), logo: vi.fn() }));
vi.mock("@/modules/auth/services/church-logo-preview.service", () => ({ loadChurchLogoPreview: mocks.logo }));
vi.mock("@/modules/auth/components/church-settings/church-settings-form", () => ({ ChurchSettingsForm: vi.fn() }));
vi.mock("@/modules/auth/components/church-settings/church-credential-logo-form", () => ({ ChurchCredentialLogoForm: vi.fn() }));
vi.mock("@/modules/auth/services/access-context.service", () => ({
  requireAccessContext: async () => ({ church: { id: "test", name: "Igreja" }, access: { id: "access" }, permissions: ["settings.view"] }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    const query = { select: () => query, eq: () => query, is: () => query, single: mocks.single };
    return { from: () => query };
  },
}));
const failure = { data: null, error: { message: "Read failed" } };
const church = { data: { name: "Igreja" }, error: null };
const preferences = { data: { member_code_prefix: "ABC", member_code_padding: 7, display_church_name: "Sede" }, error: null };
beforeEach(() => vi.clearAllMocks());

it.each([
  [church, failure, { name: "Igreja" }, null],
  [failure, preferences, null, preferences.data],
  [failure, failure, null, null],
] as const)("keeps failed reads unavailable independently", async (churchRead, preferencesRead, institution, settings) => {
  mocks.single.mockResolvedValueOnce(churchRead).mockResolvedValueOnce(preferencesRead);
  const result = await SettingsPage();
  const form = result.props.children.find((child: { type?: unknown } | null) => child?.type === ChurchSettingsForm);
  expect(form.props).toMatchObject({ institution, preferences: settings });
  expect(mocks.logo).not.toHaveBeenCalled();
});
