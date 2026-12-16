/** Parses a JSON response, or throws on a non-OK status so the caller's error path runs. */
export async function okJson<T = unknown>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`Request failed: ${res.status}`)
  return (await res.json()) as T
}
