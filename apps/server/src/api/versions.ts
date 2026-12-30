// Which apps the server can talk to; see docs/api-versions.md. Every app says which number it
// was built for. After a breaking change: raise API, and OLDEST if older apps can't be
// answered any more. Then `bun run api`.

/** The number apps are built for now. */
export const API = 1;
/** The oldest number that still gets answers. */
export const OLDEST = 1;
