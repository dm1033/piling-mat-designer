import "dotenv/config";
import { createServer } from "node:http";
import { createApp, serveStatic } from "./http";

async function startServer() {
  const app = createApp();
  const server = createServer(app);
  if (process.env.NODE_ENV === "development") {
    const { setupVite } = await import("./vite");
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  const port = Number(process.env.PORT || 3000);
  server.listen(port, "0.0.0.0", () =>
    console.log("Serving HTTP on port", port)
  );
  process.once("SIGTERM", () => server.close(() => process.exit(0)));
}

startServer().catch(error => {
  console.error("Server startup failed", error.message);
  process.exitCode = 1;
});
