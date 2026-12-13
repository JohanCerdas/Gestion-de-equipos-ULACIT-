import { build } from 'vite';
import { cp } from 'node:fs/promises';

await build();
await cp('assets', 'dist/assets', { recursive: true });
console.log('Compilación completa: panel de equipos y portal del campus.');
