// Load only on the local Next.js test server via NODE_OPTIONS=--import=./e2e/fixtures/hold-member-filters.mjs.
import { existsSync } from "node:fs";
import { setTimeout } from "node:timers/promises";

const gate = process.env.E2E_MEMBER_FILTER_GATE;
const originalFetch = globalThis.fetch;
if (gate) {
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname === "127.0.0.1" && url.pathname === "/rest/v1/regions" && url.searchParams.get("select") === "id,name") {
      while (existsSync(gate)) await setTimeout(50);
    }
    return originalFetch(input, init);
  };
}
