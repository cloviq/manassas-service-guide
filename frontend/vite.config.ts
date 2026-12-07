import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], server: { proxy: { '/api': 'http://localhost:3001' }, fs: { allow: ['.', '../catalog/sources.json', '../catalog/meeting-passages.json'] } }, test: { environment: 'jsdom', setupFiles: './src/test-setup.ts' } });
