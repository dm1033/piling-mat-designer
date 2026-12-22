// Produce only public, signed-out HTML. No database or payment configuration
// is read and no request, referrer, customer or account data enters the build.
import { writeFileSync, readFileSync } from "node:fs";
import { text } from "node:stream/consumers";
import { prerenderToNodeStream } from "react-dom/static";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import { trpc } from "../client/src/lib/trpc";
import App from "../client/src/App";
import { publicPages, sitemap } from "../shared/pages";

async function renderPages() {
  const bodies: Record<string, string> = {};
  if (readFileSync("dist/public/sitemap.xml", "utf8") !== sitemap())
    throw new Error("Update the public sitemap to match shared/pages.ts");
  if (
    !readFileSync("dist/public/index.html", "utf8").includes("<!--site-meta-->")
  )
    throw new Error("Missing page head placeholder");
  for (const { path } of publicPages) {
    const queryClient = new QueryClient();
    const client = trpc.createClient({ links: [] });
    const { prelude } = await prerenderToNodeStream(
      <trpc.Provider client={client} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
          <Router ssrPath={path} ssrSearch="">
            <App />
          </Router>
        </QueryClientProvider>
      </trpc.Provider>,
      {
        onError(error) {
          throw error;
        },
      }
    );
    const html = await text(prelude);
    if (!html.includes("<h1") || html.includes("<!--$!-->"))
      throw new Error("Incomplete public HTML at " + path);
    bodies[path] = html;
    queryClient.clear();
  }
  writeFileSync("dist/public-pages.json", JSON.stringify(bodies));
  console.log("Pre-rendered", Object.keys(bodies).length, "public pages.");
}
void renderPages();
