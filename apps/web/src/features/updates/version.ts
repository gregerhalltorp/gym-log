// What to say about the app version when the app starts. Pure function only.

/**
 * `seen` is the version stored last time (null on a first start), `current` the running one.
 * Says "Updated to version x" once after a restart into a new version, and whether to store
 * `current`. The dev server ('dev') neither says nor stores anything.
 */
export function startNotice(
  seen: string | null,
  current: string,
): { notice: string | null; remember: boolean } {
  if (current === 'dev') return { notice: null, remember: false };
  return {
    notice: seen && seen !== current ? `Updated to version ${current}` : null,
    remember: seen !== current,
  };
}
