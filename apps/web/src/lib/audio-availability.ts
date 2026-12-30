export const AUDIO_PROBE_INIT: RequestInit = {
  method: 'GET',
  headers: { Range: 'bytes=0-0' },
};

// The service worker only precaches GET responses, so probing with HEAD breaks
// offline. A plain GET with a one-byte Range works both online and against the
// GET precache offline, and cancelling the body prevents buffering the mp3.
export async function probeAudio(
  url: string,
  fetchImpl: (input: string, init?: RequestInit) => Promise<Response> = fetch,
): Promise<boolean> {
  try {
    const response = await fetchImpl(url, AUDIO_PROBE_INIT);
    try {
      await response.body?.cancel();
    } catch {
      // The status is all we need; ignoring body cancellation failures is safe.
    }
    return response.ok;
  } catch {
    return false;
  }
}
