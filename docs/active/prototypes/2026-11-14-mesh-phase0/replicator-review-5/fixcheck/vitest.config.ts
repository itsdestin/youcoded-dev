import { defineConfig } from 'vitest/config';
import path from 'path';
export default defineConfig({ root: __dirname, test: { include: ['tests/mesh/replicator*.test.ts', 'src/main/mesh/replicator/*.test.ts'], environment: 'node', testTimeout: 120_000, hookTimeout: 60_000, setupFiles: [path.resolve(__dirname, 'tests/setup-waitfor.ts')], alias: { electron: path.resolve(__dirname, 'tests/__mocks__/electron.ts') }, env: { YOUCODED_NO_ANALYTICS: '1' } } });
