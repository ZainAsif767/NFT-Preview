"use strict";

const messages = {
  saved: "Saved in this browser",
  removed: "Removed from saved artworks",
  storageError: "Couldn’t update saved artwork. Check browser storage settings.",
  copied: "Link copied",
  copyError: "Copy the selected link using your device’s copy command.",
};

const save = document.getElementById("save");
const bookmark = "equilibrium-3429-saved";
const notice = document.getElementById("notice");
let hideNotice;
function showSaved(saved) {
  save.setAttribute("aria-pressed", String(saved));
  save.querySelector("span").textContent = saved ? "Saved" : "Save";
}

try {
  showSaved(localStorage.getItem(bookmark) === "true");
} catch {
  // Leave the control available to retry if storage permissions change.
}
save.addEventListener("click", () => {
  const saved = save.getAttribute("aria-pressed") !== "true";
  try {
    if (saved) localStorage.setItem(bookmark, "true");
    else localStorage.removeItem(bookmark);
    showSaved(saved);
    notice.textContent = saved ? messages.saved : messages.removed;
  } catch {
    notice.textContent = messages.storageError;
  }
  clearTimeout(hideNotice);
  hideNotice = window.setTimeout(() => notice.textContent = "", 3200);
});
window.addEventListener("storage", event => {
  if (!event.key || event.key === bookmark) showSaved(event.newValue === "true");
});

/** @type {HTMLDialogElement} */
const sharing = document.querySelector("dialog.sharing");
const address = sharing.querySelector("input");
const feedback = sharing.querySelector('[role="status"]');
document.getElementById("share").addEventListener("click", () => {
  address.value = location.origin + location.pathname;
  feedback.textContent = "";
  sharing.showModal();
});
address.addEventListener("click", () => address.select());
document.getElementById("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(address.value);
    feedback.textContent = messages.copied;
  } catch {
    address.focus();
    address.select();
    feedback.textContent = messages.copyError;
  }
});

/** @type {HTMLDialogElement} */
const viewer = document.querySelector("dialog.viewer");
/** @type {HTMLElement} */
const stage = viewer.querySelector(".stage");
const printImage = stage.querySelector("img");
const percentage = viewer.querySelector("output");
const increase = viewer.querySelector("button#in");
const decrease = viewer.querySelector("button#out");
const reset = document.getElementById("fit");
let scale = 1;
let x = 0;
let y = 0;

function clamp(value, limit) {
  return Math.max(-limit, Math.min(value, limit));
}

function render() {
  const size = Math.min(stage.clientWidth, stage.clientHeight) * scale;
  x = clamp(x, Math.max(0, (size - stage.clientWidth) / 2));
  y = clamp(y, Math.max(0, (size - stage.clientHeight) / 2));
  printImage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  stage.classList.toggle("zoomed", scale > 1);
}

// Keep the pixel under the pointer fixed as the print grows.
function zoom(level, anchorX = 0, anchorY = 0) {
  const next = Math.max(1, Math.min(4, level));
  x = anchorX + (x - anchorX) * next / scale;
  y = anchorY + (y - anchorY) * next / scale;
  scale = next;
  percentage.value = scale * 100 + "%";
  increase.toggleAttribute("disabled", scale === 4);
  decrease.toggleAttribute("disabled", scale === 1);
  render();
}

function point(event) {
  const box = stage.getBoundingClientRect();
  return [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2];
}

increase.addEventListener("click", () => zoom(scale + .5));
decrease.addEventListener("click", () => zoom(scale - .5));
reset.addEventListener("click", () => zoom(1));
new ResizeObserver(render).observe(stage);
stage.addEventListener("wheel", event => {
  if (event.ctrlKey || !event.deltaY) return;
  event.preventDefault();
  zoom(scale - Math.sign(event.deltaY) * .5, ...point(event));
}, { passive: false });

let drag;
stage.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  stage.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y, moved: false };
});
stage.addEventListener("pointermove", event => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (Math.hypot(dx, dy) < 5 && !drag.moved) return;
  drag.moved = true;
  x = drag.x + dx;
  y = drag.y + dy;
  render();
});
stage.addEventListener("pointerup", event => {
  if (drag?.id !== event.pointerId || drag.moved) return;
  zoom(scale >= 4 ? 1 : scale + 1, ...point(event));
});
stage.addEventListener("lostpointercapture", () => drag = null);

viewer.addEventListener("keydown", event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  switch (event.key) {
    case "ArrowRight": x -= 60; break;
    case "ArrowLeft": x += 60; break;
    case "ArrowDown": y -= 60; break;
    case "ArrowUp": y += 60; break;
    case "+": case "=": zoom(scale + .5); break;
    case "-": zoom(scale - .5); break;
    case "0": zoom(1); break;
    default: return;
  }
  event.preventDefault();
  render();
});

if (typeof viewer.showModal === "function") {
  document.querySelector(".actions").removeAttribute("hidden");
  for (const link of document.querySelectorAll("main a")) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", event => {
      if (event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
      event.preventDefault();
      viewer.showModal();
      zoom(1);
    });
  }
}
