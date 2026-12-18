// Action-history path helpers. The path is replayed through screen(state).actions,
// so Back is simply "drop the last key". An action on the initial screen starts a fresh
// path; later actions (including "Start my own case" and the examples list) are pushed,
// so Back returns to the case the user was looking at.
export function pushKey(path: string[], key: string, atInitial: boolean): string[] {
  return [...(atInitial ? [] : path), key]
}

export function popKey(path: string[]): string[] {
  return path.slice(0, -1)
}

// Restores a saved action path. Long paths (many taps) are valid too, up to a sanity cap.
export function restorePath(raw: string | null): string[] {
  try {
    const path = JSON.parse(raw ?? '[]')
    if (Array.isArray(path) && path.length <= 200 && path.every(key => typeof key === 'string')) return path as string[]
  } catch { /* Storage may be unavailable or corrupt. */ }
  return []
}
