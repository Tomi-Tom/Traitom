import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vitest/config';

const ici = (c: string) => fileURLToPath(new URL(c, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@traitom/engine/mots': ici('../engine/src/mots.ts'),
      '@traitom/engine': ici('../engine/src/index.ts'),
      '@traitom/server': ici('../server/src/lib.ts'),
    },
  },
  test: { globals: true },
});
