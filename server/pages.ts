import { pageFor, pageHead } from "../shared/pages";

export function pageStatus(pathname: string) {
  return pageFor(pathname).path === "/404" ? 404 : 200;
}
const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export function renderPage(
  template: string,
  pathname: string,
  bodies: Record<string, string> = {}
) {
  const info = pageFor(pathname);
  const head = pageHead(pathname).map(({ tag, text, attrs }) => {
    const attributes = Object.entries(attrs || {})
      .map(([k, v]) => ` ${k}="${escape(v)}"`)
      .join("");
    const start = `<${tag} data-page${attributes}>`;
    return tag === "title" || tag === "script"
      ? start + (tag === "title" ? escape(text!) : text) + `</${tag}>`
      : start;
  });
  if (info.path === "/")
    head.push(
      '<link rel="preload" as="image" imagesrcset="/brand/working-platform-640.webp 640w, /brand/working-platform-900.webp 900w, /brand/working-platform.webp 1664w" imagesizes="(max-width: 760px) 100vw, 75vw" fetchpriority="high">'
    );
  const html = template.replace("<!--site-meta-->", () => head.join("\n"));
  if (info.path === "/404")
    return html.replace("<noscript>", "<noscript><h1>Page not found</h1>");
  const body = !info.privatePage && bodies[info.path];
  return body
    ? html.replace(
        '<div id="root"></div>',
        () => '<div id="root" data-public>' + body + "</div>"
      )
    : html;
}
