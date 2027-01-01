import { hydrateRoot } from "react-dom/client";
import { Trial } from "./Trial";

const app = document.getElementById("app")!;
const initial =
  app.dataset.page === "calculator"
    ? "calculator"
    : app.dataset.page === "project"
      ? "project"
      : "home";
hydrateRoot(app, <Trial initial={initial} />);
