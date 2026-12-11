const normalizeApiBaseUrl = (rawValue) => {
  const trimmed = String(rawValue || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '/api/v1';
  if (/\/api\/v1$/i.test(trimmed)) return trimmed;
  return `${trimmed}/api/v1`;
};

const apiBaseUrl = normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
const serverOrigin = apiBaseUrl === '/api/v1' ? '' : apiBaseUrl.replace(/\/api\/v1$/i, '');

export const resolveAssetUrl = (url = '') => {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  if (url.startsWith('/') && serverOrigin) {
    return `${serverOrigin}${url}`;
  }
  return url;
};

export const ENV = {
  API_BASE_URL: apiBaseUrl,
  SERVER_ORIGIN: serverOrigin,
  APP_NAME: 'MechTech Engineers — Quotation Management',
};
