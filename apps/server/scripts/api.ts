// Writes the description of the API that the apps' code is made from (bun run api).

import { apiDocument } from '../src/api/document';

await Bun.write(
  new URL('../../../packages/api/openapi.json', import.meta.url),
  `${JSON.stringify(apiDocument(), null, 2)}\n`,
);
