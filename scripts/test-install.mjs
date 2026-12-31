// Serve real package tarballs to isolated clients, including Deno's npm: resolver.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
await exec("pnpm", ["pack:packages"]);
const packages = new Map();
for (const dir of ["ui", "hooks"]) {
  const { name, version } = JSON.parse(
    await readFile(`packages/${dir}/package.json`, "utf8"),
  );
  const path = `dist/${name}-${version}.tgz`;
  const data = await readFile(path);
  const { stdout } = await exec("tar", ["-xOf", path, "package/package.json"]);
  packages.set(name, { data, manifest: JSON.parse(stdout) });
}
const root = await mkdtemp(join(tmpdir(), "gnani-install-"));
const server = createServer((req, res) => {
  const path = req.url.slice(1).split("?")[0];
  const pkg = packages.get(path.split("/")[0]);
  if (!pkg) {
    res
      .writeHead(302, { Location: `https://registry.npmjs.org/${path}` })
      .end();
    return;
  }
  const { manifest, data } = pkg;
  const { name, version } = manifest;
  if (path.endsWith(".tgz")) {
    res
      .writeHead(200, { "content-type": "application/octet-stream" })
      .end(data);
    return;
  }
  const dist = {
    tarball: `${registry}${name}/-/${name}-${version}.tgz`,
    shasum: createHash("sha1").update(data).digest("hex"),
    integrity: "sha512-" + createHash("sha512").update(data).digest("base64"),
  };
  res.writeHead(200, { "content-type": "application/json" }).end(
    JSON.stringify({
      name,
      "dist-tags": { latest: version },
      versions: { [version]: { ...manifest, dist } },
    }),
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const registry = `http://127.0.0.1:${server.address().port}/`;
const smoke = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { VoiceAgent, Orb, VoiceOrb } from 'gnani-ui'
import { useVoiceAgent } from 'gnani-ui-hooks'
function Demo() {
  const agent = useVoiceAgent({ respond: async clip => clip })
  if (typeof agent.getInputVolume !== 'function' || typeof agent.getOutputVolume !== 'function') throw new Error('Missing volume getters')
  return React.createElement(VoiceAgent, { ...agent, variant: 'vesper' })
}
const html = renderToStaticMarkup(React.createElement(Demo))
if (!html.includes('data-variant="vesper"')) throw new Error('Missing planet variant')
if (Orb !== VoiceOrb || !renderToStaticMarkup(React.createElement(Orb, {agentState:'talking'})).includes('data-status="speaking"')) throw new Error('Missing Orb export')
if (!html.includes('Start call') || !import.meta.resolve('gnani-ui/styles.css').endsWith('styles.css')) throw new Error('Package smoke check failed')
`;
try {
  for (const client of ["pnpm", "npm", "bun", "yarn", "deno"]) {
    const cwd = join(root, client);
    await mkdir(cwd);
    await writeFile(
      join(cwd, "package.json"),
      JSON.stringify({ name: "voice-consumer", private: true, type: "module" }),
    );
    await writeFile(
      join(cwd, ".npmrc"),
      `registry=${registry}\naudit=false\nfund=false\n`,
    );
    await writeFile(join(cwd, "smoke.mjs"), smoke);
    const env = {
      ...process.env,
      npm_config_registry: registry,
      NPM_CONFIG_REGISTRY: registry,
      YARN_CACHE_FOLDER: join(cwd, ".yarn-cache"),
      BUN_INSTALL_CACHE_DIR: join(cwd, ".bun-cache"),
    };
    const version = client === "yarn" ? "18.2.0" : "19";
    const deps = [
      `react@${version}`,
      `react-dom@${version}`,
      ...packages.keys(),
    ];
    const args =
      client === "deno"
        ? ["add", ...deps.map((name) => "npm:" + name)]
        : [
            client === "npm" ? "install" : "add",
            ...deps,
            "--registry",
            registry,
          ];
    const runtime = ["bun", "deno"].includes(client) ? client : "node";
    console.log(`Installing with ${client}…`);
    await exec(client, args, { cwd, env, timeout: 120000 });
    await exec(
      runtime,
      client === "deno"
        ? ["run", "--allow-env=NODE_ENV", "smoke.mjs"]
        : ["smoke.mjs"],
      { cwd, env, timeout: 30000 },
    );
    console.log(`${client} passed`);
  }
} finally {
  server.close();
  await rm(root, { recursive: true, force: true });
}
