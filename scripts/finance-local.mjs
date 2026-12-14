// Local-only harness. Keys, fictional accounts and sessions stay in ignored tmp/.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { phase1Target, runPhase1 } from "./finance-phase1-local.mjs";
const command = process.argv[2];
const project = /^project_id\s*=\s*"([\w-]+)"/m.exec(
  readFileSync("supabase/config.toml", "utf8"),
)?.[1];
const phase1 = phase1Target(project);
const port = phase1?.app ?? "3217";
if (!phase1 && project !== "eclesia") throw new Error("Unexpected local project");
if (phase1 && (existsSync("supabase/.temp/project-ref") ||
  readdirSync(".").some(name => name.startsWith(".env") && name !== ".env.example"))) {
  throw new Error("Use a clean, unlinked archive for Phase 1");
}
// Some unrelated E2E suites talk directly to a different Docker project.
// Do not run an unrestricted Playwright selection against this isolated fixture.
const phase1Specs = [
  "query", "transactions", "mobile-entry", "reports", "mobile-documents",
  "mobile-overview", "mobile-pwa", "shell",
].map(name => `e2e/finance-${name}.spec.ts`);
if (project === "eclesiaf3") phase1Specs.push("e2e/finance-recovery.spec.ts");
if (phase1 && command === "e2e" && process.argv.length > 3)
  throw new Error("Phase 1 runs its fixed single-worker Playwright selection");
process.umask(0o077);
mkdirSync("tmp", { recursive: true });
const dockerEnv = {
  ...(phase1 ? {
    PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR,
    SUPABASE_TELEMETRY_DISABLED: "1", NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${port}`, EVENT_PAYMENT_MOCK_ENABLED: "true",
    MERCADO_PAGO_ENV: "test", BREVO_API_KEY: "",
  } : process.env),
  DOCKER_HOST: "unix:///Users/mac/.colima/eclesia/docker.sock",
};
const status = JSON.parse(
  execFileSync("node_modules/.bin/supabase", ["status", "--output", "json"], {
    env: dockerEnv,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }),
);
const db = URL.parse(status.DB_URL);
if (status.API_URL !== `http://127.0.0.1:${phase1?.api ?? "54321"}` ||
    db?.hostname !== "127.0.0.1" || db.port !== (phase1?.db ?? "54322"))
  throw new Error("Local only");
const env = {
  ...dockerEnv,
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    status.PUBLISHABLE_KEY ?? status.ANON_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
  E2E_BASE_URL: `http://127.0.0.1:${port}`,
  ...(phase1 && existsSync("tmp/member-reports/fixture.json")
    ? { E2E_MEMBER_REPORT_FIXTURE: "tmp/member-reports/fixture.json" } : {}),
  E2E_STORAGE_STATE: "tmp/finance-admin-session.json",
  E2E_FINANCE_FIXTURE: "tmp/finance-e2e-fixture.json",
  MERCADO_PAGO_MOCK_MODE: "true",
};
if (command === "setup") {
  if (phase1 && existsSync(env.E2E_FINANCE_FIXTURE)) throw new Error("Fixture already exists");
  if (phase1) {
    const existing = execFileSync("docker", [
      "exec", `supabase_db_${project}`, "psql", "-XqAt", "-U", "postgres", "-d", "postgres",
      "-c", "select exists(select from public.churches) or exists(select from auth.users)",
    ], { env: dockerEnv, encoding: "utf8" });
    if (existing.trim() !== "f") throw new Error("Phase 1 setup requires a fresh local project");
  }
  const admin = createClient(
    status.API_URL,
    status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
  );
  const map = new Map();
  let sql = readFileSync("supabase/tests/finance_fixture.sql", "utf8");
  for (const id of sql.matchAll(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g))
    map.set(id[0], randomUUID());
  const sessions = {},
    clients = [];
  const names = ["admin", "treasurer", "secretary", "observer", "operator", "mixed"];
  if (phase1) names.push("accountant");
  for (let i = 1; i <= names.length; i++) {
    const email = `finance-${randomUUID()}@example.invalid`,
      password = randomUUID() + "Az1!";
    const r = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Finance fixture" },
    });
    if (r.error) throw r.error;
    map.set(`10000000-0000-4000-8000-00000000000${i}`, r.data.user.id);
    const cookies = [];
    const client = createServerClient(
      status.API_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      {
        cookies: {
          getAll: () => cookies,
          setAll: (values) => cookies.push(...values),
        },
      },
    );
    const login = await client.auth.signInWithPassword({ email, password });
    if (login.error) throw login.error;
    clients.push(client);
    const name = names[i - 1];
    writeFileSync(
      `tmp/finance-${name}-session.json`,
      JSON.stringify({
        cookies: cookies.map((c) => ({
          name: c.name,
          value: c.value,
          domain: "127.0.0.1",
          path: "/",
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: "Lax",
        })),
        origins: [],
      }),
    );
    sessions[name] = r.data.user.id;
  }
  sql += `
    update public.profiles set status='ACTIVE' where id='${sessions.mixed}';
    insert into public.user_church_access(profile_id,church_id,role,access_scope,congregation_id,status,accepted_at)
    values ('${sessions.mixed}','20000000-0000-4000-8000-000000000001','VIEWER','CONGREGATION','30000000-0000-4000-8000-000000000001','ACTIVE','2025-01-01'),
           ('${sessions.mixed}','20000000-0000-4000-8000-000000000001','SECRETARY','CONGREGATION','30000000-0000-4000-8000-000000000002','ACTIVE','2025-01-02');
    update public.profiles set status='ACTIVE' where id='${sessions.operator}';
    insert into public.user_church_access(profile_id,church_id,role,access_scope,status)
    values ('${sessions.operator}','20000000-0000-4000-8000-000000000001','TREASURER','CHURCH','ACTIVE');`;
  if (phase1) sql += `
    update public.profiles set status='ACTIVE' where id='${sessions.accountant}';
    insert into public.user_church_access(profile_id,church_id,role,access_scope,congregation_id,status,accepted_at)
    values ('${sessions.accountant}','20000000-0000-4000-8000-000000000001','ACCOUNTANT','CONGREGATION','30000000-0000-4000-8000-000000000001','ACTIVE','2025-01-01');`;
  sql = sql.replace(/insert into auth.users[\s\S]*?;/, "");
  for (const [from, to] of map) sql = sql.replaceAll(from, to);
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      `supabase_db_${project}`,
      "psql",
      "-X",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "postgres",
      "-d",
      "postgres",
    ],
    { env: dockerEnv, input: `begin;\n${sql}\ncommit;`, stdio: ["pipe", "ignore", "pipe"] },
  );
  const fixture = {
    churchId: map.get("20000000-0000-4000-8000-000000000001"),
    unitId: map.get("30000000-0000-4000-8000-000000000001"),
    headquartersId: map.get("30000000-0000-4000-8000-000000000002"),
    sessions,
  };
  const c = clients[0];
  const rpc = async (name, payload) => {
    const r = await c.rpc(name, payload);
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  const catalog = async (entity, values) => {
    const r = await rpc("save_finance_catalog", {
      p_church_id: fixture.churchId,
      p_payload: { entity, congregationId: fixture.unitId, ...values },
    });
    return r.id;
  };
  fixture.cashMethod = await catalog("PAYMENT_METHOD", {
    name: "Dinheiro",
    kind: "CASH",
  });
  fixture.pixMethod = await catalog("PAYMENT_METHOD", {
    name: "Pix",
    kind: "PIX",
  });
  fixture.departmentId = await catalog("DEPARTMENT", {
    name: "Tesouraria",
    participatesInBase: true,
    effectiveMonth: "2026-01",
    reason: "Configuração inicial de teste",
  });
  fixture.missionsId = await catalog("DEPARTMENT", {
    name: "Missões",
    participatesInBase: false,
    effectiveMonth: "2026-01",
    reason: "Configuração inicial de teste",
  });
  fixture.titheId = await catalog("CATEGORY", {
    name: "Dízimo",
    direction: "INCOME",
    departmentId: fixture.departmentId,
    isTithe: true,
  });
  fixture.offeringId = await catalog("CATEGORY", {
    name: "Oferta de culto",
    direction: "INCOME",
    departmentId: fixture.departmentId,
    isOffering: true,
  });
  fixture.missionsOfferingId = await catalog("CATEGORY", {
    name: "Oferta de missões",
    direction: "INCOME",
    departmentId: fixture.missionsId,
    isOffering: true,
  });
  fixture.expenseId = await catalog("CATEGORY", {
    name: "Despesa predial",
    direction: "EXPENSE",
    departmentId: fixture.departmentId,
  });
  fixture.repasseId = await catalog("CATEGORY", {
    name: "Repasse", direction: "BOTH", departmentId: fixture.departmentId,
    informativeRole: "TRANSFER",
  });
  fixture.prebendId = await catalog("CATEGORY", {
    name: "Prebenda", direction: "EXPENSE", departmentId: fixture.departmentId,
    informativeRole: "PREBEND",
  });
  fixture.classificationId = await catalog("CLASSIFICATION", {
    name: "Diácono",
  });
  fixture.boxes = {};
  for (const unit of [fixture.unitId, fixture.headquartersId]) {
    fixture.boxes[unit] = {
      cash: await catalog("CASHBOX", {
        congregationId: unit,
        name: "Caixa principal",
        kind: "CASH",
        openingDate: "2026-01-01",
        openingCents: 0,
        paymentMethodIds: [fixture.cashMethod],
      }),
      bank: await catalog("CASHBOX", {
        congregationId: unit,
        name: "Conta bancária",
        kind: "BANK_ACCOUNT",
        openingDate: "2026-01-01",
        openingCents: 0,
        paymentMethodIds: [fixture.pixMethod],
      }),
    };
  }
  const member = await admin
    .from("members")
    .insert({
      church_id: fixture.churchId,
      congregation_id: fixture.headquartersId,
      full_name: "Pessoa Financeiro Teste de Nome Muito Longo Para Conferência no Celular",
      member_code: "FIN001",
    })
    .select("id")
    .single();
  if (member.error) throw new Error(member.error.message);
  fixture.memberId = member.data.id;
  const grantSQL = `insert into public.user_permission_overrides(access_id,permission_id,effect) select a.id,p.id,'ALLOW' from public.user_church_access a cross join public.permissions p where a.profile_id='${sessions.treasurer}' and a.church_id='${fixture.churchId}' and p.key in ('finance.transactions.update','finance.transactions.cancel','finance.transfers.manage','finance.statements.generate','finance.contributors.lookup') and p.deleted_at is null on conflict do nothing;`;
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      `supabase_db_${project}`,
      "psql",
      "-X",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "postgres",
      "-d",
      "postgres",
    ],
    { env: dockerEnv, input: grantSQL, stdio: ["pipe", "ignore", "pipe"] },
  );
  const rules = [
    {
      name: "Repasse",
      destination: "CATHEDRAL",
      role: "DISTRIBUTION",
      calculation: "ELIGIBLE_INCOME_PERCENT",
      percentage: "30",
    },
    {
      name: "Prebenda",
      destination: "LOCAL_PASTOR",
      role: "GROSS_PREBEND",
      capCents: 100000000,
      calculation: "ELIGIBLE_INCOME_PERCENT",
      percentage: "35",
    },
    {
      name: "Dízimo da prebenda",
      destination: "CATHEDRAL",
      role: "PREBEND_DEDUCTION",
      calculation: "GROSS_PREBEND_PERCENT",
      percentage: "10",
    },
    ...Object.entries({ Sistema: 2500, Seguro: 8600, Contador: 15000 }).map(
      ([name, amountCents]) => ({
        name,
        destination: "CATHEDRAL",
        role: "DISTRIBUTION",
        calculation: "FIXED",
        amountCents,
      }),
    ),
  ];
  for (const unit of [fixture.unitId, fixture.headquartersId])
    await rpc("save_finance_statement_rules", {
      p_church_id: fixture.churchId,
      p_payload: {
        congregationId: unit,
        effectiveMonth: "2026-10",
        retroactiveReason: "Preparação de dados fictícios para testes locais.",
        items: rules,
      },
    });
  const entry = {
    kind: "RECORD",
    mode: "SINGLE",
    direction: "INCOME",
    congregationId: fixture.headquartersId,
    date: "2026-10-01",
    cashboxId: fixture.boxes[fixture.headquartersId].cash,
    paymentMethodId: fixture.cashMethod,
    contributor: { kind: "COLLECTIVE" },
  };
  for (const [categoryId, departmentId, amountCents] of [
    [fixture.offeringId, fixture.departmentId, 1500000],
    [fixture.missionsOfferingId, fixture.missionsId, 300000],
  ])
    await rpc("execute_finance_command", {
      p_church_id: fixture.churchId,
      p_payload: {
        ...entry,
        operationKey: randomUUID(),
        items: [{ categoryId, departmentId, amountCents }],
      },
    });
  writeFileSync(env.E2E_FINANCE_FIXTURE, JSON.stringify(fixture), { mode: 0o600 });
  console.log("Local financial users and catalogs prepared.");
} else if (command === "phase7") {
  if (project !== "eclesiaf7") throw new Error("Expected private Phase 7 archive");
  const { runPhase7 } = await import("./finance-phase7-local.mjs");
  await runPhase7(env, process.argv[3]);
} else if (command === "phase4-e2e") {
  if (project !== "eclesiaf3") throw new Error("Expected the isolated finance lab C");
  const specs = ["e2e/finance-resume.spec.ts", "e2e/finance-mobile-update.spec.ts"];
  const child = spawn("npm", ["run", "test:e2e", "--", ...specs, "--workers=1", "--retries=0"], { env, stdio: "inherit" });
  child.on("exit", code => process.exit(code ?? 1));
} else if (command === "phase4-members") {
  if (project !== "eclesiaf3") throw new Error("Expected the isolated finance lab C");
  const { prepareMemberStatement } = await import("./finance-phase4-local.mjs");
  prepareMemberStatement(env);
} else if (command === "phase4") {
  if (project !== "eclesiaf3") throw new Error("Expected the isolated finance lab C");
  const { measureFinance } = await import("./finance-phase4-local.mjs");
  await measureFinance(env);
} else if (command === "phase2" || command === "phase2-login" || command === "phase2-receipts") {
  if (!["eclesiaf1b", "eclesiaf3"].includes(project)) throw new Error("Expected isolated finance lab B or C");
  const { runPhase2 } = await import("./finance-phase2-local.mjs");
  await runPhase2(env, command);
} else if (phase1 && ["populate", "check", "measure"].includes(command)) {
  await runPhase1(env, command, project);
} else {
  const args =
    command === "dev"
      ? ["run", "dev", "--", "--port", port, "--hostname", "127.0.0.1"]
      : command === "e2e"
        ? ["run", "test:e2e", "--", ...(phase1
            ? [...phase1Specs, "--workers=1", "--retries=0"]
            : process.argv.slice(3))]
        : command === "build"
          ? ["run", "build"]
          : command === "start"
            ? ["run", "start", "--", "--port", port, "--hostname", "127.0.0.1"]
            : null;
  if (!args) throw new Error("Unknown command");
  const child = spawn("npm", args, { env, stdio: "inherit" });
  child.on("exit", (code) => process.exit(code ?? 1));
}
