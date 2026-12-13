import config from "../vitest.config.ts";
const config5 = {
  ...config,
  test: {
    include: ["scripts/finance-phase5.test.mjs"],
    testTimeout: 300000,
    fileParallelism: false,
    retry: 0,
  },
};

export default config5;
