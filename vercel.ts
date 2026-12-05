export const config = process.env.VERCEL_TARGET_ENV === "staging"
  ? { regions: ["gru1"] }
  : {};
