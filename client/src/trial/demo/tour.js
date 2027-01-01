// All playback and sharing are local. No tracking or third-party video embeds.
const film = document.querySelector("video");
const start = document.querySelector("#play");
const chapters = document.querySelector(".jump");
const buttons = Array.from(chapters.querySelectorAll("button"));
const fallback = document.querySelector("#no-video");
const loading = document.querySelector("#loading");
const transcript = document.querySelector("#transcript");

function unavailable() {
  loading.hidden = true;
  fallback.hidden = false;
  start.hidden = chapters.hidden = true;
  film.controls = true;
}
function highlight() {
  const current = buttons
    .filter(btn => Number(btn.dataset.time) <= film.currentTime)
    .pop();
  for (const btn of buttons) {
    if (btn === current) btn.setAttribute("aria-current", "true");
    else btn.removeAttribute("aria-current");
  }
}
// The static host may return the whole MP4 to range requests. After a user
// gesture, fetch this short film once so chapter seeks work on that host too.
const source = film.src;
let pending;
let requestNumber = 0;
async function prepareFilm() {
  loading.hidden = false;
  const response = await fetch(source, { credentials: "omit" });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.startsWith("video/mp4")
  )
    throw new Error("Video unavailable");
  const media = URL.createObjectURL(await response.blob());
  await new Promise((resolve, reject) => {
    film.addEventListener("loadedmetadata", resolve, { once: true });
    film.addEventListener("error", reject, { once: true });
    film.preload = "auto";
    film.src = media;
    film.load();
  });
  loading.hidden = true;
}
async function play(time) {
  const number = ++requestNumber;
  try {
    start.hidden = true;
    pending ??= prepareFilm();
    await pending;
    if (number !== requestNumber) return;
    film.controls = true;
    if (typeof time === "number") film.currentTime = time;
    await film.play();
    highlight();
  } catch (error) {
    if (number !== requestNumber || error.name === "AbortError") return;
    if (error.name === "NotAllowedError") film.controls = true;
    else unavailable();
  }
}
film.addEventListener("error", unavailable);
if (film.error || !film.canPlayType("video/mp4")) unavailable();
else {
  film.controls = false;
  start.hidden = chapters.hidden = false;
  highlight();
  start.addEventListener("click", () => {
    play(0);
    film.focus({ preventScroll: true });
  });
  film.addEventListener("timeupdate", highlight);
  film.addEventListener("play", () => {
    start.hidden = true;
    film.controls = true;
  });
  film.addEventListener("ended", () => {
    start.hidden = false;
    film.controls = false;
  });
  for (const btn of buttons)
    btn.addEventListener("click", () => play(Number(btn.dataset.time)));
}

function expand() {
  if (location.hash === "#transcript") transcript.open = true;
}
expand();
window.addEventListener("hashchange", expand);
document
  .querySelector('a[href="#transcript"]')
  .addEventListener("click", () => {
    transcript.open = true;
  });

const copy = document.querySelector("#copy");
const statusLine = document.querySelector("#copied");
const root = new URL(document.querySelector("link[rel=canonical]").href).origin;
const links =
  "Free piling mat calculator (preliminary only)\n" +
  root +
  "/calculator/\n\n45-second demo\n" +
  root +
  "/demo/";
copy.hidden = false;
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(links);
    statusLine.textContent = "Calculator and demo links copied.";
  } catch {
    statusLine.textContent = "Select and copy these links\n" + links;
  }
});
