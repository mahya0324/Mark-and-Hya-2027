(function () {
  const root = document.querySelector("[data-countdown]");
  if (!root) return; // other pages have no countdown, so do nothing

  // Philippine time (+08:00) so guests abroad see the same moment
  const target = new Date(root.dataset.countdown).getTime();
  if (Number.isNaN(target)) return;

  const units = {
    days: root.querySelector('[data-unit="days"]'),
    hours: root.querySelector('[data-unit="hours"]'),
    minutes: root.querySelector('[data-unit="minutes"]'),
    seconds: root.querySelector('[data-unit="seconds"]'),
  };
  const message = root.querySelector("[data-countdown-message]");
  const pad = (n) => String(n).padStart(2, "0");

  function render(d, h, m, s) {
    units.days.textContent = pad(d);
    units.hours.textContent = pad(h);
    units.minutes.textContent = pad(m);
    units.seconds.textContent = pad(s);
  }

  function tick() {
    const diff = target - Date.now();

    if (diff <= 0) {
      render(0, 0, 0, 0);
      if (message && message.dataset.doneText) {
        message.textContent = message.dataset.doneText;
      }
      clearInterval(timer);
      return;
    }

    const totalSeconds = Math.floor(diff / 1000);
    render(
      Math.floor(totalSeconds / 86400),
      Math.floor((totalSeconds % 86400) / 3600),
      Math.floor((totalSeconds % 3600) / 60),
      totalSeconds % 60,
    );
  }

  const timer = setInterval(tick, 1000);
  tick();
})();
