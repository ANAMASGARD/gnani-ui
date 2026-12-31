import ts from "typescript";
import { expect, it } from "vitest";
import { snippets } from "./docs";

// The docs store TSX as strings, so the app build doesn't parse these examples.
for (const [name, source] of Object.entries(snippets)) {
  if (name === "theming") continue;
  it(`compiles the ${name} example as TSX`, () => {
    const { diagnostics } = ts.transpileModule(source, {
      fileName: `${name}.tsx`,
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX },
      reportDiagnostics: true,
    });
    expect(diagnostics?.map((error) => error.messageText)).toEqual([]);
  });
}
