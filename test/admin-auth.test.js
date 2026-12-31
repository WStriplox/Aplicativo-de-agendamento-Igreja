const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const net = require("node:net");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");

const root = path.resolve(__dirname, "..");
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "agenda-auth-"));
fs.copyFileSync(path.join(root, "server.js"), path.join(fixture, "server.js"));
fs.mkdirSync(path.join(fixture, "data"));
fs.writeFileSync(path.join(fixture, "data", "appointments.json"), "[]");
const cleanEnv = { PATH: process.env.PATH || "", NODE_PATH: path.join(root, "node_modules") };
function run(env) {
  return spawnSync(process.execPath, [path.join(fixture, "server.js")], {
    cwd: fixture, env: { ...cleanEnv, ...env }, encoding: "utf8", timeout: 5000
  });
}
for (const [label, value] of [["ausente", undefined], ["vazia", ""], ["espacos", "   "]]) {
  test("recusa iniciar com ADMIN_PASSWORD " + label, () => {
    const result = run(value === undefined ? {} : { ADMIN_PASSWORD: value });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /ADMIN_PASSWORD deve ser configurada/);
  });
}
async function freePort() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
test("login e acesso administrativo exigem a senha configurada", async t => {
  const port = await freePort();
  const password = randomBytes(24).toString("hex");
  const child = spawn(process.execPath, [path.join(fixture, "server.js")], {cwd: fixture, env:{...cleanEnv, PORT:String(port), ADMIN_PASSWORD:password}, stdio:["ignore","pipe","pipe"]});
  t.after(() => child.kill());
  const base = "http://127.0.0.1:" + port;
  let ready = false;
  for (let i=0;i<70;i++) {
    try { if ((await fetch(base+"/api/health")).ok) { ready=true; break; } } catch {}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(ready, "servidor de teste nao iniciou");
  async function login(value) {
    return fetch(base+"/api/admin/login", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:value})});
  }
  assert.equal((await fetch(base+"/api/admin/appointments")).status,401);
  assert.equal((await login("")).status,401);
  assert.equal((await login(randomBytes(24).toString("hex"))).status,401);
  const result=await login(password);
  assert.equal(result.status,200);
  const {token}=await result.json();
  assert.ok(token);
  const authorized=await fetch(base+"/api/admin/appointments",{headers:{Authorization:"Bearer "+token}});
  assert.equal(authorized.status,200);
  assert.deepEqual(await authorized.json(),[]);
  assert.equal((await fetch(base+"/api/admin/logout",{method:"POST",headers:{Authorization:"Bearer "+token}})).status,200);
  assert.equal((await fetch(base+"/api/admin/appointments",{headers:{Authorization:"Bearer "+token}})).status,401);
});
