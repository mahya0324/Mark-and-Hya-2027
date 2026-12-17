// Mobile menu: the hamburger opens it; the dark area, the Escape key
// or tapping a menu link closes it.
const menu = document.querySelector(".header__menu");
const overlay = document.querySelector(".overlay");
const mobileMenu = document.querySelector(".mobile-menu");

if (menu && overlay && mobileMenu) {
  // helps screen readers: the hamburger is a button that expands the menu
  menu.setAttribute("role", "button");
  menu.setAttribute("aria-label", "Menu");
  menu.setAttribute("aria-expanded", "false");

  const setOpen = (open) => {
    menu.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  };

  menu.addEventListener("click", (e) => {
    e.preventDefault();
    setOpen(!menu.classList.contains("open"));
  });

  // a link is also a button for keyboard users, so Space should work too
  menu.addEventListener("keydown", (e) => {
    if (e.key === " ") {
      e.preventDefault();
      menu.click();
    }
  });

  overlay.addEventListener("click", () => setOpen(false));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });

  // matters for links that stay on the same page, like #flight on the travel page
  mobileMenu.addEventListener("click", (e) => {
    if (e.target.closest("a")) setOpen(false);
  });
}
