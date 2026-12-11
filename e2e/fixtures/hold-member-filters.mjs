// Load only on the local Next.js test server via NODE_OPTIONS=--import=./e2e/fixtures/hold-member-filters.mjs.
import { existsSync } from "node:fs";
import { setTimeout } from "node:timers/promises";

const filterGate = process.env.E2E_MEMBER_FILTER_GATE;
const accessGate = process.env.E2E_MEMBER_ACCESS_GATE;
const originalFetch = globalThis.fetch;
if (filterGate || accessGate) {
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname === "127.0.0.1") {
      if (url.pathname === "/rest/v1/rpc/get_my_access_context") {
        while (accessGate && existsSync(accessGate)) await setTimeout(50);
      }
      const columns = url.searchParams.get("select");
      if (url.pathname === "/rest/v1/regions" && columns === "id,name") {
        while (filterGate && existsSync(filterGate)) await setTimeout(50);
      }
    }
    return originalFetch(input, init);
  };
}
