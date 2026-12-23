/* =========================================================
   RSVP PAGE
   The guest types an invitation code, then answers one question at a time:
   ceremony > reception > overnight stay > where to stay.
   The replies are saved in your Google Sheet by the Apps Script backend.
   ========================================================= */
(function () {
  "use strict";

  /* >>> PASTE YOUR WEB APP LINK HERE (see the "RSVP Setup Guide") <<<
     It looks like https://script.google.com/macros/s/AKfy.../exec */
  const RSVP_API =
    "https://script.google.com/macros/s/AKfycbxCAbiTMDWC_2y6pVHIazAqytdxJKrOfoA9Hvy4w22mJzn3Mk8T4ma8HRoG1PayYAbw/exec";

  const params = new URLSearchParams(window.location.search);
  const MOCK = params.get("mock") === "1"; // rsvp.html?mock=1 is a TEST MODE: nothing is sent or saved
  const configured = /^https?:\/\//i.test(RSVP_API);

  const $ = (id) => document.getElementById(id);
  const el = {};
  [
    "form",
    "banner",
    "codeStep",
    "codeGo",
    "codeError",
    "notOpen",
    "closed",
    "main",
    "welcome",
    "changeCode",
    "stepNames",
    "namesBox",
    "namesHint",
    "stepCeremony",
    "checksCeremony",
    "declineNote",
    "stepReception",
    "checksReception",
    "stepOvernight",
    "checksOvernight",
    "stepStay",
    "stayOptions",
    "stayNote",
    "stepContact",
    "phone",
    "message",
    "website",
    "submitError",
    "submit",
    "done",
    "doneTitle",
    "doneText",
    "doneList",
    "doneEdit",
  ].forEach((name) => {
    el[name] = $(
      "rsvp-" + name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()),
    );
  });
  el.codeInput = $("rsvp-code"); // the box where the guest types the invitation code
  if (!el.form) return;

  const MESSAGES = {
    empty_code: "Please type your invitation code.",
    invalid_code:
      "We couldn’t find that code. Please check it and try again, or contact us.",
    closed: "RSVPs are now closed. Please contact us.",
    bad_names:
      "Please check the names. Each guest needs a full name, and no name can be repeated.",
    bad_phone: "Please enter a valid contact number.",
    bad_stay: "Please choose where your group will stay.",
    stay_full:
      "Sorry, that option has just filled up. Please choose another one.",
    limit_reached:
      "We’ve reached our guest limit, so we can’t add more guests online. Please contact us.",
    busy: "We’re getting a lot of replies right now. Please try again in a moment.",
    server:
      "Something went wrong on our side. Please try again, or contact us.",
    network:
      "We couldn’t reach the server. Please check your connection and try again, or contact us.",
  };

  /* ---------- talking to the backend ---------- */
  async function fetchJson(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch(
        url,
        Object.assign({ signal: controller.signal }, options),
      );
      if (!res.ok) throw new Error("http " + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  /* TEST MODE ONLY (rsvp.html?mock=1). Codes: DEMO1 to DEMO7 (1 to 7 guests), EDIT3 (can change its reply), CLOSED.
     Type these words in the message box to test errors: "test full", "test offline", "test busy", "test stay full". */
  const MOCK_STAY = [
    {
      key: "room",
      label: "Room",
      note: "Charged separately. We will send the rate and the payment details after your reply.",
      full: false,
    },
    {
      key: "cottage",
      label: "Cottage",
      note: "Details will follow.",
      full: true,
    },
    { key: "tent", label: "Tent", note: "Details will follow.", full: false },
    {
      key: "car",
      label: "Car",
      note: "You sleep in your own vehicle at the resort’s parking area.",
      full: false,
    },
  ];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const mock = {
    async lookup(code) {
      await wait(300);
      const c = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
      const demo = /^DEMO([1-7])$/.exec(c);
      if (c === "CLOSED")
        return {
          ok: true,
          seats: 3,
          shared: true,
          canEdit: false,
          closed: true,
          stay: MOCK_STAY,
        };
      if (demo)
        return {
          ok: true,
          seats: Number(demo[1]),
          shared: true,
          canEdit: false,
          replied: false,
          label: "",
          closed: false,
          stay: MOCK_STAY,
        };
      if (c === "EDIT3")
        return {
          ok: true,
          seats: 3,
          shared: false,
          canEdit: true,
          replied: true,
          label: "Cruz family",
          closed: false,
          stay: MOCK_STAY,
        };
      return { ok: false, error: "invalid_code" };
    },
    async submit(data) {
      await wait(700);
      const text = (data.message + " " + data.stayNote).toLowerCase();
      if (text.includes("test offline")) throw new Error("offline");
      if (text.includes("test busy")) return { ok: false, error: "busy" };
      if (text.includes("test full"))
        return { ok: false, error: "limit_reached" };
      if (text.includes("test stay full")) {
        MOCK_STAY[0].full = true;
        return { ok: false, error: "stay_full" };
      }
      return { ok: true, canEdit: /^EDIT3$/i.test(data.code) };
    },
  };

  const api = {
    lookup: (code) =>
      MOCK
        ? mock.lookup(code)
        : fetchJson(
            RSVP_API +
              (RSVP_API.includes("?") ? "&" : "?") +
              "action=lookup&code=" +
              encodeURIComponent(code),
          ),
    submit: (data) =>
      MOCK
        ? mock.submit(data)
        : fetchJson(RSVP_API, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(data),
          }),
  };

  /* ---------- state ---------- */
  let info = null; // what the backend said about the code
  let code = "";
  let people = []; // one entry per seat: { name, ceremony, reception, overnight }
  let stayChoice = "";

  const show = (node, on) => {
    node.hidden = !on;
  };
  const clean = (s) => s.replace(/\s+/g, " ").trim();
  const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

  function setBusy(button, busy, label) {
    if (!button.dataset.label) button.dataset.label = button.textContent;
    button.disabled = busy;
    button.textContent = busy ? label : button.dataset.label;
  }
  function setError(node, message) {
    node.textContent = message || "";
    show(node, Boolean(message));
  }

  /* ---------- step 1: the code ---------- */
  async function checkCode(raw) {
    const value = raw.trim();
    if (!value) return setError(el.codeError, MESSAGES.empty_code);
    setBusy(el.codeGo, true, "Checking…");
    try {
      const res = await api.lookup(value);
      if (!res.ok)
        return setError(el.codeError, MESSAGES[res.error] || MESSAGES.server);
      setError(el.codeError, "");
      code = value;
      info = res;
      if (res.closed) {
        show(el.codeStep, false);
        show(el.closed, true);
        return;
      }
      startForm();
    } catch (e) {
      setError(el.codeError, MESSAGES.network);
    } finally {
      setBusy(el.codeGo, false);
    }
  }

  function startForm() {
    people = Array.from({ length: info.seats }, () => ({
      name: "",
      ceremony: false,
      reception: false,
      overnight: false,
    }));
    stayChoice = "";
    el.namesBox.textContent = "";
    el.checksCeremony.textContent = "";
    el.checksReception.textContent = "";
    el.checksOvernight.textContent = "";
    el.stayNote.value = "";
    el.phone.value = "";
    el.message.value = "";
    setError(el.submitError, "");

    // the welcome line
    const greeting = info.label ? "Hello, " + info.label + "! " : "Welcome! ";
    el.welcome.textContent =
      greeting +
      "Your invitation is for up to " +
      plural(info.seats, "guest") +
      "." +
      (info.replied
        ? " We already have a reply for this invitation. If you send a new one, it will replace the old one."
        : "");
    el.namesHint.textContent =
      info.seats === 1
        ? "Please type your full name."
        : "Please type the full name of each guest in your party (up to " +
          info.seats +
          "). Leave the extra boxes empty.";

    // one name box per seat
    people.forEach((person, i) => {
      const wrap = document.createElement("div");
      wrap.className = "rsvp_field";
      const label = document.createElement("label");
      label.htmlFor = "rsvp-name-" + i;
      label.textContent =
        i === 0 ? "Your full name" : "Guest " + (i + 1) + " (full name)";
      const input = document.createElement("input");
      Object.assign(input, {
        id: "rsvp-name-" + i,
        type: "text",
        className: "rsvp_input",
        maxLength: 60,
        autocomplete: "off",
      });
      if (i === 0) input.setAttribute("aria-required", "true");
      input.addEventListener("input", () => {
        person.name = input.value;
        refresh();
      });
      wrap.append(label, input);
      el.namesBox.appendChild(wrap);
    });

    buildStayOptions();
    show(el.codeStep, false);
    show(el.closed, false);
    show(el.done, false);
    show(el.main, true);
    refresh();
    $("rsvp-name-0").focus();
  }

  /* ---------- the stay options (they come from your Sheet) ---------- */
  function buildStayOptions() {
    el.stayOptions.textContent = "";
    info.stay.forEach((option) => {
      const label = document.createElement("label");
      label.className = "rsvp_option" + (option.full ? " is-full" : "");
      const input = document.createElement("input");
      Object.assign(input, {
        type: "radio",
        name: "stay",
        value: option.key,
        disabled: option.full,
        checked: !option.full && stayChoice === option.key,
      });
      input.addEventListener("change", () => (stayChoice = option.key));
      const text = document.createElement("span");
      text.className = "rsvp_option_text";
      const title = document.createElement("span");
      title.className = "rsvp_option_label";
      title.textContent = option.label + (option.full ? " (fully booked)" : "");
      text.appendChild(title);
      if (option.note) {
        const note = document.createElement("span");
        note.className = "rsvp_option_note";
        note.textContent = option.note;
        text.appendChild(note);
      }
      label.append(input, text);
      el.stayOptions.appendChild(label);
    });
    if (info.stay.find((o) => o.key === stayChoice && o.full)) stayChoice = "";
  }

  /* ---------- the questions appear one by one ---------- */
  const named = (p) => clean(p.name).length > 0;

  function makeCheck(step, i) {
    const label = document.createElement("label");
    label.className = "rsvp_check";
    label.dataset.i = i;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.addEventListener("change", () => {
      people[i][step] = input.checked;
      // unticking an earlier question clears the later ones for that person
      if (!people[i].ceremony)
        people[i].reception = people[i].overnight = false;
      if (!people[i].reception) people[i].overnight = false;
      refresh();
    });
    const text = document.createElement("span");
    text.className = "rsvp_check_text";
    label.append(input, text);
    return label;
  }

  // keeps the tick boxes of one question in step with the names, without rebuilding the ones you are using
  function reconcile(box, step, eligible) {
    const want = people
      .map((p, i) => i)
      .filter((i) => named(people[i]) && eligible(people[i]));
    Array.from(box.children).forEach((child) => {
      if (!want.includes(Number(child.dataset.i))) child.remove();
    });
    want.forEach((i) => {
      let item = box.querySelector('[data-i="' + i + '"]');
      if (!item) {
        item = makeCheck(step, i);
        const next = Array.from(box.children).find(
          (c) => Number(c.dataset.i) > i,
        );
        box.insertBefore(item, next || null);
      }
      item.querySelector(".rsvp_check_text").textContent = clean(
        people[i].name,
      );
      item.querySelector("input").checked = people[i][step];
    });
  }

  function refresh() {
    const anyName = people.some(named);
    const anyCeremony = people.some((p) => named(p) && p.ceremony);
    const anyReception = people.some(
      (p) => named(p) && p.ceremony && p.reception,
    );
    const anyOvernight = people.some(
      (p) => named(p) && p.ceremony && p.reception && p.overnight,
    );
    show(el.stepCeremony, anyName);
    show(el.declineNote, anyName && !anyCeremony);
    show(el.stepReception, anyCeremony);
    show(el.stepOvernight, anyReception);
    show(el.stepStay, anyOvernight);
    show(el.stepContact, anyName);
    reconcile(el.checksCeremony, "ceremony", () => true);
    reconcile(el.checksReception, "reception", (p) => p.ceremony);
    reconcile(
      el.checksOvernight,
      "overnight",
      (p) => p.ceremony && p.reception,
    );
  }

  /* ---------- sending ---------- */
  function validate() {
    const filled = people.filter(named);
    if (!named(people[0]) || clean(people[0].name).length < 2)
      return {
        message: "Please type your full name.",
        field: $("rsvp-name-0"),
      };
    const seen = {};
    for (const p of filled) {
      const key = clean(p.name).toLowerCase();
      if (key.length < 2 || seen[key])
        return { message: MESSAGES.bad_names, field: $("rsvp-name-0") };
      seen[key] = true;
    }
    const anyOvernight = filled.some(
      (p) => p.ceremony && p.reception && p.overnight,
    );
    if (anyOvernight && !stayChoice)
      return {
        message: MESSAGES.bad_stay,
        field: el.stayOptions.querySelector("input:not(:disabled)"),
      };
    const digits = el.phone.value.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15)
      return { message: MESSAGES.bad_phone, field: el.phone };
    return null;
  }

  async function sendReply(event) {
    event.preventDefault();
    if (el.main.hidden) return checkCode(el.codeInput.value); // pressing Enter in the code box
    const problem = validate();
    if (problem) {
      setError(el.submitError, problem.message);
      if (problem.field) problem.field.focus();
      return;
    }
    setError(el.submitError, "");

    const payload = {
      action: "submit",
      code: code,
      people: people.filter(named).map((p) => ({
        name: clean(p.name),
        ceremony: p.ceremony,
        reception: p.ceremony && p.reception,
        overnight: p.ceremony && p.reception && p.overnight,
      })),
      stay: "",
      stayNote: clean(el.stayNote.value),
      phone: el.phone.value.trim(),
      message: el.message.value.trim(),
      website: el.website.value, // the hidden trap box for robots
    };
    if (payload.people.some((p) => p.overnight)) payload.stay = stayChoice;
    else payload.stayNote = "";

    setBusy(el.submit, true, "Sending…");
    try {
      const res = await api.submit(payload);
      if (!res.ok) {
        setError(el.submitError, MESSAGES[res.error] || MESSAGES.server);
        if (res.error === "stay_full") {
          const fresh = await api.lookup(code); // the stay options changed, show the new ones
          if (fresh.ok) {
            info = fresh;
            buildStayOptions();
          }
        }
        return;
      }
      showDone(res, payload);
    } catch (e) {
      setError(el.submitError, MESSAGES.network);
    } finally {
      setBusy(el.submit, false);
    }
  }

  function showDone(res, payload) {
    const attending = payload.people.filter((p) => p.ceremony);
    el.doneList.textContent = "";
    if (!attending.length) {
      el.doneTitle.textContent = "Thank you for letting us know";
      el.doneText.textContent =
        "We’re sorry you can’t make it, and you will be missed.";
    } else {
      el.doneTitle.textContent = "Thank you!";
      el.doneText.textContent =
        "We’ve received your reply. We can’t wait to celebrate with you.";
      payload.people.forEach((p) => {
        const li = document.createElement("li");
        const parts = p.ceremony ? ["ceremony"] : ["can’t make it"];
        if (p.reception) parts.push("reception");
        if (p.overnight)
          parts.push(
            "overnight (" +
              (info.stay.find((o) => o.key === payload.stay) || {}).label +
              ")",
          );
        li.textContent = p.name + ": " + parts.join(", ");
        el.doneList.appendChild(li);
      });
    }
    show(el.doneEdit, Boolean(res.canEdit));
    show(el.main, false);
    show(el.done, true);
    el.done.focus();
  }

  /* ---------- buttons ---------- */
  el.form.addEventListener("submit", sendReply);
  el.codeGo.addEventListener("click", () => checkCode(el.codeInput.value));
  el.changeCode.addEventListener("click", () => {
    show(el.main, false);
    show(el.done, false);
    show(el.codeStep, true);
    el.codeInput.value = "";
    el.codeInput.focus();
  });
  el.doneEdit.addEventListener("click", () => {
    show(el.done, false);
    show(el.main, true);
    $("rsvp-name-0").focus();
  });

  /* ---------- start ---------- */
  show(el.banner, MOCK);
  if (!configured && !MOCK) {
    // safety: never pretend to collect replies when the backend is not connected yet
    show(el.codeStep, false);
    show(el.notOpen, true);
    return;
  }
  const fromLink = params.get("code");
  if (fromLink) {
    el.codeInput.value = fromLink;
    checkCode(fromLink);
  }
})();
