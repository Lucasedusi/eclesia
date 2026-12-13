import config from "../vitest.config.ts";

const phase2Config = {
  ...config,
  test: {
    include: ["scripts/finance-phase2.test.mjs"],
    reporters: [["json", { stdout: true }]],
    testTimeout: 125000,
    fileParallelism: false,
    retry: 0,
  },
};

export default phase2Config;
