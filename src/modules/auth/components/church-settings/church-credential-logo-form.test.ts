import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

vi.mock("../../actions/church-logo.actions", () => ({ uploadChurchCredentialLogoAction: vi.fn() }));

import { ChurchCredentialLogoForm } from "./church-credential-logo-form";

describe("ChurchCredentialLogoForm", () => {
  it("mostra a logo oficial e permite substituí-la somente para quem tem permissão", () => {
    const editable = renderToStaticMarkup(createElement(ChurchCredentialLogoForm, { preview: createElement("img", { alt: "Logo atual da carteirinha" }), onResult: vi.fn(), canUpdate: true }));
    expect(editable).toContain('alt="Logo atual da carteirinha"');
    expect(editable).toContain('name="logo"');
    expect(editable).toContain('type="submit"');
    const readonly = renderToStaticMarkup(createElement(ChurchCredentialLogoForm, { preview: "Sem logo", onResult: vi.fn(), canUpdate: false }));
    expect(readonly).not.toContain('name="logo"');
  });
});
