export function mlConfiguration(urlValue: unknown, timeoutValue: unknown) {
  const base = urlValue ?? 'http://127.0.0.1:8001';
  let url: URL;
  try {
    if (typeof base !== 'string') throw new Error();
    url = new URL(base);
    if (
      url.protocol !== 'http:' ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    )
      throw new Error();
  } catch {
    throw new Error(
      'ML_API_URL debe ser una URL HTTP de loopback, sin credenciales, ruta ni parámetros.',
    );
  }
  const timeout = Number(timeoutValue ?? 3000);
  if (!Number.isInteger(timeout) || timeout < 100 || timeout > 30000)
    throw new Error('ML_API_TIMEOUT_MS debe ser un entero entre 100 y 30000.');
  return { url, timeout };
}
