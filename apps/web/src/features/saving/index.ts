// Saving slice: public API. Saves the data with the account (docs/account.md). No screen of
// its own; the App page shows the panel.

export { AccountPanel } from './AccountPanel';
export { mount, needsAccount, saveNow, sendAll, status } from './mount';
export type { Sent, Status } from './saving';
export { Welcome } from './Welcome';
