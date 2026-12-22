export const apex = "bre470pilingmatdesign.com";
export const canonical = "www." + apex;

export function publicOrigin() {
  const value =
    process.env.PUBLIC_ORIGIN ||
    (process.env.NODE_ENV === "production"
      ? "https://" + canonical
      : "http://localhost:" + (process.env.PORT || 3000));
  const url = new URL(value);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname))
    )
  ) {
    throw new Error(
      "PUBLIC_ORIGIN must be an HTTPS origin or local development address"
    );
  }
  return url.origin;
}
