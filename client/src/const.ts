export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

export const getLoginUrl = () =>
  "/api/auth/login?returnTo=" + encodeURIComponent(window.location.pathname);
