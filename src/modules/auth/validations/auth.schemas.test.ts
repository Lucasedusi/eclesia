import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { signUpSchema, updatePasswordSchema } from "./auth.schemas";

it("aplica a mesma política ao cadastro e à criação ou troca da senha", () => {
  const registration = { fullName: "Conta de teste", email: "teste@example.invalid", acceptedTerms: "on" };
  const strong = "A1" + randomUUID();
  for (const schema of [signUpSchema, updatePasswordSchema]) {
    for (const value of [strong.slice(0, 7), "a".repeat(12), "1".repeat(12)]) {
      expect(schema.safeParse({ ...registration, password: value, passwordConfirmation: value }).success).toBe(false);
    }
    expect(schema.safeParse({ ...registration, password: strong, passwordConfirmation: strong + "x" }).success).toBe(false);
    expect(schema.safeParse({ ...registration, password: strong, passwordConfirmation: strong }).success).toBe(true);
  }
});
