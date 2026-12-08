export const institutionFields = {
  name: "Nome da igreja ou campo",
  legal_name: "Razão social",
  document: "CNPJ ou documento",
  email: "E-mail",
  phone: "Telefone",
  whatsapp: "WhatsApp",
  senior_pastor_name: "Pastor Presidente",
  senior_pastor_spouse_name: "Cônjuge do Pastor Presidente",
} as const;

export const preferenceFields = {
  display_church_name: "Nome de exibição",
  member_code_prefix: "Prefixo",
  member_code_padding: "Quantidade de dígitos",
} as const;

export type InstitutionValues = Record<keyof typeof institutionFields, string | null>;
export type PreferenceValues = { display_church_name: string | null; member_code_prefix: string | null; member_code_padding: number };
