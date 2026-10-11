// Vinext protects every dev route from foreign browser origins. Device routes
// have their own revocable bearer authentication; this narrowly scoped adapter
// carries the extension origin through that check without opening other routes.
export const DEVICE_ORIGIN_HEADER = 'x-orbit-preview-device-origin';
export function adaptDevicePreview(request) {
  delete request.headers[DEVICE_ORIGIN_HEADER];
  if (request.rawHeaders) request.rawHeaders = request.rawHeaders.filter((_, i, all) => all[i - i % 2].toLowerCase() !== DEVICE_ORIGIN_HEADER);
  const host = request.headers.host || '';
  const origin = request.headers.origin;
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
    || !/^\/api\/extension\/device\/[a-z]+(?:\?|$)/.test(request.url || '')
    || !/^chrome-extension:\/\/[a-p]{32}$/.test(origin || '')
    || (request.method !== 'OPTIONS' && !/^Bearer [A-Za-z0-9_.-]+$/.test(request.headers.authorization || ''))) return;
  request.headers[DEVICE_ORIGIN_HEADER] = origin;
  delete request.headers.origin;
  // Cloudflare constructs the Worker Request from rawHeaders, not headers.
  if (request.rawHeaders) {
    request.rawHeaders = request.rawHeaders.filter((_, i, all) => all[i - i % 2].toLowerCase() !== 'origin');
    request.rawHeaders.push(DEVICE_ORIGIN_HEADER, origin);
  }
}
export function extensionDevicePreview() {
  return {
    name: 'orbit-extension-device-preview',
    apply: 'serve',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        adaptDevicePreview(request);
        next();
      });
    },
  };
}
