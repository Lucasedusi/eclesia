const saoPaulo = ["gru1"];

export const config = process.env.VERCEL_TARGET_ENV === "staging"
  ? {
      regions: saoPaulo,
      // Apply the region to the functions emitted by the Next.js App Router as well.
      functions: { "src/app/**/*": { regions: saoPaulo } },
    }
  : {};
