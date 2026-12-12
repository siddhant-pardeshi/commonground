// Lets Node's test runner load the TypeScript sources directly. Node strips
// types from .ts files, but it does not resolve extensionless imports or the
// "server-only" guard, so both are handled here. Nothing else is changed.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const STUBS = { "server-only": "export {};" };

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier in STUBS) {
      return { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true };
    }
    if (!specifier.startsWith(".") || !context.parentURL) return nextResolve(specifier, context);
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (error?.code !== "ERR_MODULE_NOT_FOUND" && error?.code !== "ERR_UNSUPPORTED_DIR_IMPORT") throw error;
      const parent = new URL(context.parentURL);
      for (const suffix of [".ts", ".tsx", ".mts", "/index.ts"]) {
        const candidate = new URL(`${specifier}${suffix}`, parent);
        if (existsSync(fileURLToPath(candidate))) return nextResolve(candidate.href, context);
      }
      throw error;
    }
  },
});
