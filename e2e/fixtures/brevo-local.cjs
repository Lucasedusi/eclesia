// Load with NODE_OPTIONS=--require=./e2e/fixtures/brevo-local.cjs on the local Next server.
const originalFetch = globalThis.fetch;
globalThis.fetch = async function (input, init) {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname !== "api.brevo.com") return originalFetch(input, init);
  if (process.env.BREVO_API_KEY !== "local-resend-test" ||
      new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname !== "127.0.0.1") {
    throw new Error("This Brevo fixture requires a local Supabase and a fictional key.");
  }
  const request = new Request(input, init);
  return originalFetch(new URL(url.pathname, "http://127.0.0.1:" + Number(process.env.E2E_BREVO_PORT)), {
    method: "POST", headers: { "content-type": "application/json" }, body: await request.text(), signal: request.signal,
  });
};
