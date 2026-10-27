console.log("Hello, World!");

// Toggle the menu when the hamburger icon is clicked
const menu = document.querySelector(".header__menu");

menu.addEventListener("click", (e) => {
  e.preventDefault();
  menu.classList.toggle("open");
});

const overlay = document.querySelector(".overlay");

// Clicking the dark area closes the menu
overlay.addEventListener("click", () => {
  menu.classList.remove("open");
});
