const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// Run the TypeScript in Node with local replacements for native dependencies.
function loadTutor(name, stubs = {}) {
  const modules = new Map();
  function load(filename) {
    if (!modules.has(filename)) {
      const module = { exports: {} };
      const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      });
      const requireFromSource = (specifier) => {
        if (Object.hasOwn(stubs, specifier)) return stubs[specifier];
        assert.ok(specifier.startsWith("."), `Unexpected dependency: ${specifier}`);
        return load(path.resolve(path.dirname(filename), specifier + ".ts"));
      };
      new Function("require", "module", "exports", outputText)(requireFromSource, module, module.exports);
      modules.set(filename, module.exports);
    }
    return modules.get(filename);
  }
  return load(path.resolve(__dirname, "../src/tutor", name + ".ts"));
}

module.exports = loadTutor;
