// Use a disposable Supabase stack. Destroy the stack and temporary directory after comparing builds.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const [command, directory] = process.argv.slice(2);
if (!["setup", "run", "cold"].includes(command) || !directory) throw new Error("Expected setup|run|cold <isolated-workdir>");
const workdir = realpathSync(directory);
const project = /^project_id\s*=\s*"(fase21[a-z0-9]+)"/m.exec(readFileSync(join(workdir, "supabase/config.toml"), "utf8"))?.[1];
if (!project || workdir === realpathSync(".")) throw new Error("Use a separate, disposable fase21 project");
const file = join(workdir, "load-sessions.json");
const app = "http://127.0.0.1:3222";
const size = 40;

async function setup() {
  const status = JSON.parse(execFileSync("npx", ["supabase", "status", "--workdir", workdir, "--output", "json"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(status.API_URL)) throw new Error("Local Supabase required");
  const admin = createClient(status.API_URL, status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const church = randomUUID();
  const regions = Array.from({ length: 2 }, randomUUID);
  const units = Array.from({ length: 10 }, randomUUID);
  const users = [];
  for (let batch = 0; batch < size; batch += 4) {
    users.push(...await Promise.all(Array.from({ length: 4 }, async () => {
      const email = `sim-${randomUUID()}@example.invalid`;
      const password = `T1!${randomUUID()}`;
      const result = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (result.error) throw new Error("Failed to create a local test account");
      const jar = new Map();
      const client = createServerClient(status.API_URL, status.PUBLISHABLE_KEY ?? status.ANON_KEY, {
        cookies: { getAll: () => [], setAll: values => values.forEach(c => jar.set(c.name, c.value)) },
      });
      const login = await client.auth.signInWithPassword({ email, password });
      if (login.error || login.data.user.id !== result.data.user.id || !jar.size) throw new Error("Local login failed");
      return { id: result.data.user.id, cookie: Array.from(jar, ([k,v]) => k + "=" + v).join("; ") };
    })));
  }
  if (new Set(users.map(u => u.id)).size !== size) throw new Error("Expected distinct users");
  const sql = `begin;
    insert into public.churches(id,name,city,state) values ('${church}','Campo Simulado','São Paulo','SP');
    insert into public.app_settings(church_id,member_code_next_number) values ('${church}',3501);
    ${regions.map((id, i) => `insert into public.regions(id,church_id,name) values ('${id}','${church}','Setor Simulado ${i}');`).join("\n")}
    ${units.map((id, i) => `insert into public.congregations(id,church_id,region_id,name,is_headquarters)
      values ('${id}','${church}','${regions[i%2]}','Unidade Simulada ${i}',${i === 0});`).join("\n")}
    ${users.map(({id}, i) => `insert into public.profiles(id,full_name,status) values ('${id}','Gestor Simulado ${i}','ACTIVE')
      on conflict(id) do update set status='ACTIVE',full_name=excluded.full_name;
      insert into public.user_church_access(profile_id,church_id,role,access_scope,status,accepted_at)
      values ('${id}','${church}','ADMIN','CHURCH','ACTIVE',now());`).join("\n")}
    insert into public.roles(church_id,name,display_order) select '${church}','Cargo Simulado '||i,i from generate_series(1,25) i;
    insert into public.members(church_id,congregation_id,member_code,full_name,gender,birth_date)
    select '${church}', ('{${units.join(",")}}'::uuid[])[1 + (i % 10)], lpad(i::text,5,'0'),
      'Pessoa Simulada '||lpad(i::text,4,'0'), (array['FEMALE','MALE'])[1 + (i % 2)],
      date '1992-01-01' + (i % 366) from generate_series(1,3500) i;
    commit;
    analyze public.members;
    analyze public.user_church_access;`;
  execFileSync("docker", ["exec", "-i", "supabase_db_" + project, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
    { input: sql, stdio: ["pipe", "ignore", "pipe"] });
  writeFileSync(file, JSON.stringify(users.map(u => u.cookie)), { mode: 0o600, flag: "wx" });
  console.log("40 authenticated accounts, 3500 members, 10 congregations, 25 roles");
}

const pages = {
  dashboard: ["/", "church-dashboard-grid", "3.500", "Aniversariantes do período", "PESSOA SIMULADA"],
  members: ["/membros", "Pessoa Simulada"],
  positions: ["/estrutura-eclesiastica/cargos", "Cargo Simulado"],
  users: ["/usuarios", "Gestor Simulado", "Usuários e acessos"],
};

async function readPage(page, cookie) {
  const [path, ...expected] = pages[page];
  const start = performance.now();
  try {
    const response = await fetch(app + path, { headers: { cookie }, redirect: "manual", signal: AbortSignal.timeout(30000) });
    const html = await response.text();
    const elapsed = performance.now() - start;
    const missing = expected.findIndex(text => !html.includes(text));
    if (response.status !== 200 || missing >= 0 || /NEXT_REDIRECT|Não foi possível carregar|\$RX\(/.test(html)) {
      return { error: `${page}:http-${response.status}:missing-${missing}` };
    }
    return { elapsed };
  } catch { return { error: page + ":transport" }; }
}

async function run() {
  const cookies = JSON.parse(readFileSync(file,"utf8"));
  if (cookies.length !== size || new Set(cookies).size !== size) throw new Error("Expected 40 distinct sessions");
  async function sample(scenario, tasks, parallel = true) {
    const results = [];
    if (parallel) results.push(...await Promise.all(tasks.map(task => task())));
    else for (const task of tasks) results.push(await task());
    const times = results.filter(r => !r.error).map(r => r.elapsed).sort((a,b) => a-b);
    const p = q => times.length ? Math.round(times[Math.ceil(q * times.length)-1]) : null;
    const errors = results.filter(r => r.error).map(r => r.error);
    console.log(JSON.stringify({ scenario, ok: times.length, failed: errors.length, errors: [...new Set(errors)],
      p50: p(.50), p95: p(.95), max: p(1) }));
    if (errors.length) process.exitCode = 1;
  }
  const tasks = (names, n = size) => cookies.slice(0,n).map((cookie,i) => () => readPage(names[i%names.length],cookie));
  if (command === "cold") return sample("cold-dashboard", tasks(["dashboard"]));
  await sample("first", tasks(["dashboard"],1));
  if (process.exitCode) return;
  await sample("warm", tasks(["dashboard"],10), false);
  for (const page of ["members", "positions", "users"]) await sample("prepare-" + page, tasks([page],1));
  if (process.exitCode) return;
  await sample("dashboard", tasks(["dashboard"]));
  await sample("members", tasks(["members"]));
  await sample("mixed", tasks(Object.keys(pages)));
}

if (command === "setup") await setup();
else await run();
