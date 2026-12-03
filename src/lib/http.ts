// Every data request has a time limit: a source that hangs (it happens: EVDS, TEFAS) must fail
// like a source that is down, so the app keeps its last data instead of waiting forever.

export const FETCH_TIMEOUT_MS = 15_000;

export async function fetchWithTimeout(url: string, ms: number = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
