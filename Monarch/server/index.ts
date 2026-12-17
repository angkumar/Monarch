import app from './app';
import { refreshAllBusinesses } from './services/notifications';

const port = Number(
  process.env.MONARCH_PORT ??
    (process.env.NODE_ENV === 'production' ? process.env.PORT : undefined) ??
    8787,
);
const maxUploadMb = Math.max(1, Number(process.env.MAX_UPLOAD_MB ?? 10));

const server = Bun.serve({
  port,
  fetch: app.fetch,
  maxRequestBodySize: (maxUploadMb + 2) * 1024 * 1024,
});

console.log(`MONARCH API listening on http://127.0.0.1:${server.port}`);

if (process.env.DISABLE_JOBS !== 'true') {
  setTimeout(() => {
    try {
      refreshAllBusinesses();
    } catch (error) {
      console.error('Initial notification refresh failed', error);
    }
  }, 5_000);
  setInterval(() => {
    refreshAllBusinesses();
  }, 15 * 60 * 1000);
}
