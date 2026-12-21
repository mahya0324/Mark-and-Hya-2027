/* =========================================================
   ALBUM PAGE: year filter, "Show more", photo wall layout, photo viewer.
   Without JavaScript every photo still shows, and a click opens the big photo.
   ========================================================= */
(function () {
  const wall = document.getElementById("wall");
  if (!wall) return;

  const PAGE_SIZE = 40; // photos shown at first, and added by every "Show more" click

  const items = Array.from(wall.querySelectorAll(".wall_item"));
  const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
  const moreButton = document.getElementById("wall-more");
  const emptyNote = document.getElementById("wall-empty");
  const status = document.getElementById("wall-status");

  let filter = "all";
  let limit = PAGE_SIZE;

  // the photos that belong to the chosen filter, in page order
  const matching = () =>
    items.filter((li) => filter === "all" || li.dataset.year === filter);

  /* ---------- the wall layout (a tidy masonry) ----------
     Each photo is given a height in tiny 8px rows, so photos of any shape pack neatly
     and photos that are already on screen never jump when more are added. */
  const ROW = 8;
  wall.classList.add("is-masonry");

  function layout() {
    const gap = parseFloat(getComputedStyle(wall).columnGap) || 0;
    items.forEach((li) => {
      if (li.hidden) return;
      const img = li.querySelector("img");
      const width = li.getBoundingClientRect().width;
      const natW = img.naturalWidth || Number(img.getAttribute("width")) || 4;
      const natH = img.naturalHeight || Number(img.getAttribute("height")) || 3;
      li.style.gridRowEnd = "span " + Math.ceil((width * (natH / natW) + gap) / ROW);
    });
  }
  items.forEach((li) => li.querySelector("img").addEventListener("load", layout));
  if ("ResizeObserver" in window) {
    let lastWidth = 0;
    new ResizeObserver(() => {
      const width = wall.clientWidth;
      if (width !== lastWidth) {
        lastWidth = width;
        layout();
      }
    }).observe(wall);
  } else {
    window.addEventListener("resize", layout);
  }

  /* ---------- filter + show more ---------- */
  function render() {
    const list = matching();
    items.forEach((li) => (li.hidden = true));
    list.slice(0, limit).forEach((li) => (li.hidden = false));

    emptyNote.hidden = list.length > 0;
    moreButton.hidden = list.length <= limit;
    if (!list.length) status.textContent = "";
    else if (list.length <= limit) status.textContent = list.length + (list.length === 1 ? " photo" : " photos");
    else status.textContent = "Showing " + limit + " of " + list.length + " photos";

    filterButtons.forEach((button) => {
      const on = button.dataset.filter === filter;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-pressed", String(on));
    });
    layout();
  }

  filterButtons.forEach((button) =>
    button.addEventListener("click", () => {
      filter = button.dataset.filter;
      limit = PAGE_SIZE;
      render();
    })
  );

  moreButton.addEventListener("click", () => {
    const firstNew = matching()[limit]; // the first photo that is about to appear
    limit += PAGE_SIZE;
    render();
    if (firstNew) firstNew.querySelector("a").focus({ preventScroll: true });
  });

  render();

  /* ---------- the photo viewer ---------- */
  const box = document.getElementById("lightbox");
  if (!box || typeof box.showModal !== "function") return; // old browser: links open the big photo

  const bigImage = box.querySelector(".lightbox_img");
  const counter = box.querySelector(".lightbox_count");
  let list = [];
  let index = 0;

  function show(i) {
    index = (i + list.length) % list.length;
    const link = list[index].querySelector("a");
    bigImage.classList.add("is-loading");
    bigImage.onload = () => bigImage.classList.remove("is-loading");
    bigImage.src = link.href;
    bigImage.alt = link.querySelector("img").alt;
    counter.textContent = index + 1 + " / " + list.length;
    // get the neighbours ready so swiping feels instant
    [index - 1, index + 1].forEach((n) => {
      const neighbour = list[(n + list.length) % list.length];
      if (neighbour) new Image().src = neighbour.querySelector("a").href;
    });
  }

  wall.addEventListener("click", (event) => {
    const link = event.target.closest(".wall_link");
    if (!link) return;
    event.preventDefault();
    list = matching();
    show(list.indexOf(link.closest(".wall_item")));
    document.body.style.overflow = "hidden";
    box.showModal();
  });

  box.querySelector(".lightbox_close").addEventListener("click", () => box.close());
  box.querySelector(".lightbox_prev").addEventListener("click", () => show(index - 1));
  box.querySelector(".lightbox_next").addEventListener("click", () => show(index + 1));
  box.addEventListener("close", () => (document.body.style.overflow = ""));

  // clicking the dark area around the photo closes it
  box.addEventListener("click", (event) => {
    if (event.target === box || event.target.classList.contains("lightbox_figure")) box.close();
  });

  box.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(index - 1);
    if (event.key === "ArrowRight") show(index + 1);
  });

  // swipe left / right on a phone
  let startX = null;
  let startY = null;
  box.addEventListener("touchstart", (event) => {
    startX = event.changedTouches[0].clientX;
    startY = event.changedTouches[0].clientY;
  }, { passive: true });
  box.addEventListener("touchend", (event) => {
    if (startX === null) return;
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(dx < 0 ? index + 1 : index - 1);
  }, { passive: true });
})();
