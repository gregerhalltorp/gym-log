// Writes the description of the API that the apps' code is made from (bun run api).

import { apiDocument } from '../src/api/document';
import { API } from '../src/api/versions';

const write = (file: string, text: string) =>
  Bun.write(new URL(`../../../packages/api/${file}`, import.meta.url), text);

await write('openapi.json', `${JSON.stringify(apiDocument(), null, 2)}\n`);
await write('version.ts', `// Written by \`bun run api\`.\nexport const API = ${API};\n`);
