import { readFile, writeFile } from "node:fs/promises";

// Node ESM requires .js specifiers in the published packages. The shadcn
// consumer copies raw TypeScript, so let its bundler resolve .ts and .tsx.
const registry = JSON.parse(await readFile("registry.json", "utf8"));
for (const { name } of registry.items) {
  const path = `apps/web/public/r/${name}.json`;
  const item = JSON.parse(await readFile(path, "utf8"));
  for (const file of item.files) {
    file.content = file.content.replace(
      /(from ["']\.\/[^"']+)\.js(["'])/g,
      "$1$2",
    );
  }
  await writeFile(path, JSON.stringify(item, null, 2) + "\n");
}
