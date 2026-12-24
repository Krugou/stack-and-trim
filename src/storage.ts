const PREFIX = 'stack-and-trim:';

/** localStorage can throw (private mode, blocked cookies); the game must still run. */
export function load(key: string): string | null {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

export function save(key: string, value: string): void {
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch {
    // Not persisted; nothing else to do.
  }
}
