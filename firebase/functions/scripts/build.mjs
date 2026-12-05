import { build } from 'esbuild';

// Bundle the source-exported shared package into the Functions artifact. Do not
// depend on sibling TypeScript source paths being present in a deploy archive.
await build({
  entryPoints: ['src/index.ts'], outfile: 'lib/index.cjs', bundle: true,
  platform: 'node', target: 'node22', format: 'cjs', sourcemap: true,
  external: ['firebase-admin', 'firebase-admin/*', 'firebase-functions', 'firebase-functions/*'],
});
