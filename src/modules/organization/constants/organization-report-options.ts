import { congregationUtilities } from "./congregation-utilities";

export const regionReportKinds = [
  { kind: "simplified", title: "Lista simplificada", description: "Nome da regional, coordenador e telefone do coordenador." },
  { kind: "individual", title: "Ficha da regional", description: "Dados da regional e lista de congregações, dirigentes e contatos." },
] as const;

export const congregationReportFields = [
  { key: "spouse", label: "Cônjuge" },
  { key: "phone", label: "WhatsApp" },
  { key: "address", label: "Endereço" },
  ...congregationUtilities,
] as const;
