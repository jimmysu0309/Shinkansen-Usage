import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [cloudflareTest({
    wrangler: { configPath: './wrangler.jsonc' },
    miniflare: { bindings: { USAGE_TOKEN: 'test-token-0123456789' } },
  })],
  test: { include: ['tests/*.test.ts'] },
});
