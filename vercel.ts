export const config = process.env.VERCEL_TARGET_ENV === "staging"
  ? {
      functions: {
        "src/app/(authenticated)/membros/(lista)/page.tsx": { regions: ["gru1"] },
        "src/app/(authenticated)/membros/*/editar/page.tsx": { regions: ["gru1"] },
        "src/app/(authenticated)/membros/novo/page.tsx": { regions: ["gru1"] },
      },
    }
  : {};
