import { build } from 'vite';
import { cp } from 'node:fs/promises';

await build();
await cp('assets', 'dist/assets', { recursive: true });
console.log('Compilación completa: aplicación local unificada.');
