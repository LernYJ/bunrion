import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // 컴퓨터에 키가 등록되어 있어도 테스트가 진짜 DB를 건드리지 않게 비운다 → 항상 메모리 저장
    env: { SUPABASE_URL: '', SUPABASE_SECRET_KEY: '' },
    exclude: ['dist/**', 'node_modules/**'],
  },
});
