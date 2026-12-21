/* GIFTS PAGE: the "Copy" buttons.
   Each payment card has data-copy-card. The text of its [data-copy-value] element
   (the account number or mobile number you type in the HTML) is what gets copied,
   with the spaces removed, so guests can paste it straight into their app. */
(function () {
  const buttons = document.querySelectorAll("[data-copy-button]");
  if (!buttons.length) return;

  // modern way first, an older fallback for browsers that block it
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        /* fall through to the fallback */
      }
    }
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    box.setSelectionRange(0, text.length);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    box.remove();
    return ok;
  }

  buttons.forEach((button) => {
    const original = button.textContent;
    let timer;
    button.addEventListener("click", async () => {
      const card = button.closest("[data-copy-card]");
      const source = card && card.querySelector("[data-copy-value]");
      if (!source) return;

      const ok = await copyText(source.textContent.replace(/\s+/g, ""));
      button.textContent = ok ? "Copied!" : "Could not copy, please select the number";
      clearTimeout(timer);
      timer = setTimeout(() => (button.textContent = original), 2200);
    });
  });
})();
