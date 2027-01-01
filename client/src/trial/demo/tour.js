// All playback and sharing are local. No tracking or third-party video embeds.
const film = document.querySelector("video");
const start = document.querySelector("#play");
const chapters = document.querySelector(".jump");
const buttons = Array.from(chapters.querySelectorAll("button"));
const fallback = document.querySelector("#no-video");
const transcript = document.querySelector("#transcript");

function unavailable() {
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
async function play(time) {
  try {
    start.hidden = true;
    film.controls = true;
    if (typeof time === "number") film.currentTime = time;
    await film.play();
    highlight();
  } catch (error) {
    if (error.name !== "AbortError") unavailable();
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
