const ACCESS_TOKEN_KEY = 'mechtech_access_token';
const REFRESH_TOKEN_KEY = 'mechtech_refresh_token';

// Clean up any legacy shared localStorage tokens from earlier sessions
if (typeof window !== 'undefined' && window.localStorage) {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export const storage = {
  getAccessToken: () => sessionStorage.getItem(ACCESS_TOKEN_KEY),
  setAccessToken: (token) => {
    if (token) {
      sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
    }
  },
  getRefreshToken: () => sessionStorage.getItem(REFRESH_TOKEN_KEY),
  setRefreshToken: (token) => {
    if (token) {
      sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
    }
  },
  clearTokens: () => {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },
};
