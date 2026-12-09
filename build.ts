await Bun.build({
  entrypoints: ["src/server.ts"],
  outdir: "dist",
  target: "bun",
  format: "esm",
  packages: "external",
});

// Top-level await needs a module, and this file has no imports.
export {};
