// Which app we are, to Google and to our server. All of it is public and has to be: it's in
// the page anyway. The "API key" only says which project a login belongs to; it opens nothing.
// See docs/google-cloud.md.

export const FIREBASE_KEY = 'AIzaSyAZUvQ47Vot8x20eKi_xMRLs-3Uqkt_YbU';
export const GOOGLE_CLIENT =
  '350989884499-475illvtg7etmfv1ktimt3uu961v2sv5.apps.googleusercontent.com';

/** With `bun run dev`, the server on this computer (`bun run server`). */
export const SERVER = import.meta.env?.DEV
  ? 'http://localhost:8080'
  : 'https://server-ctwgfxrpaa-ma.a.run.app';
