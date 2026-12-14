import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { compile } from 'json-schema-to-typescript';

const source = new URL('../../backend/app/schema/', import.meta.url);
const target = new URL('../src/api/generated/', import.meta.url);
const check = process.argv.includes('--check');
const definitions = JSON.parse(await readFile(new URL('definitions.json', source), 'utf8'));
const operations = JSON.parse(await readFile(new URL('operations.json', source), 'utf8'));
const banner = '// Generated from backend/app/schema. Run npm run api:generate; do not edit by hand.\n';
const properties = Object.fromEntries(Object.keys(definitions.$defs).map(name => [name, { $ref: `#/$defs/${name}` }]));
const types = await compile({ $defs: definitions.$defs, type: 'object', properties, required: Object.keys(properties), additionalProperties: false }, 'ApiSchemas', {
  bannerComment: banner.trim(), additionalProperties: true, unknownAny: true, style: { singleQuote: true, semi: true },
});
const mapping = `${banner}import type { ApiSchemas } from './types';\n\nexport interface OperationMap {\n${operations.map(op => `  ${op.id}: { input: ${op.input ? `ApiSchemas['${op.input}']` : 'undefined'}; output: ApiSchemas['${op.output}'] };`).join('\n')}\n}\nexport type OperationId = keyof OperationMap;\nexport type OperationInput<K extends OperationId> = OperationMap[K]['input'];\nexport type OperationOutput<K extends OperationId> = OperationMap[K]['output'];\n`;
const hash = createHash('sha256').update(JSON.stringify({ definitions, operations })).digest('hex');
const files = {
  'definitions.json': JSON.stringify(definitions, null, 2) + '\n',
  'operations.json': JSON.stringify(operations, null, 2) + '\n',
  'types.ts': types,
  'operations.ts': mapping,
  'source.sha256': hash + '\n',
};
if (!check) await mkdir(target, { recursive: true });
for (const [name, content] of Object.entries(files)) {
  const file = new URL(name, target);
  if (check) {
    let existing = '';
    try { existing = await readFile(file, 'utf8'); } catch { /* Missing is stale. */ }
    if (existing.replaceAll('\r\n', '\n') !== content.replaceAll('\r\n', '\n')) throw new Error(`Stale API copy: ${fileURLToPath(file)}. Run npm run api:generate after reviewing schema changes.`);
  } else await writeFile(file, content);
}
console.log(`${check ? 'Verified' : 'Generated'} frontend API schemas/types for ${operations.length} operations (${hash.slice(0, 12)}).`);
