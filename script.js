/* =========================================================
   בדק צדק – Site behaviour
   Loaded in <head>: the theme is applied immediately (no flash),
   everything else runs once the page has loaded.
   ========================================================= */

/* ---------- Theme: apply before first paint ---------- */
(function applyInitialTheme() {
  let saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) { /* storage unavailable */ }
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.setAttribute("data-bs-theme", saved || (prefersDark ? "dark" : "light"));
})();

/* ---------- Accessibility settings: shared helpers ---------- */
const A11Y_KEY = "a11y";
const A11Y_DEFAULTS = { size: 0, contrast: false, gray: false, links: false, font: false, motion: false, cursor: false };
const A11Y_CLASSES = { contrast: "a11y-contrast", gray: "a11y-gray", links: "a11y-links", font: "a11y-font", motion: "a11y-no-motion", cursor: "a11y-cursor" };
const A11Y_MAX_SIZE = 3;

function loadA11y() {
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(A11Y_KEY)) || {}; } catch (e) { /* storage unavailable */ }
  return Object.assign({}, A11Y_DEFAULTS, stored);
}

function applyA11y(settings) {
  const cl = document.documentElement.classList;
  for (let i = 1; i <= A11Y_MAX_SIZE; i++) cl.toggle("a11y-size-" + i, settings.size === i);
  Object.keys(A11Y_CLASSES).forEach(function (key) { cl.toggle(A11Y_CLASSES[key], Boolean(settings[key])); });
}

applyA11y(loadA11y());   // before first paint, so there is no flash

document.addEventListener("DOMContentLoaded", function () {
  const root = document.documentElement;
  const desktopQuery = window.matchMedia("(min-width: 992px)");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // No smooth scrolling or counting animations when the visitor asked for less motion
  function motionOff() { return reducedMotionQuery.matches || root.classList.contains("a11y-no-motion"); }
  function scrollBehavior() { return motionOff() ? "auto" : "smooth"; }

  /* ---------- Theme switch ---------- */
  const switches = document.querySelectorAll("[data-theme-toggle]");
  const labels = document.querySelectorAll("[data-theme-label]");

  function syncThemeUI() {
    const isDark = root.getAttribute("data-bs-theme") === "dark";
    switches.forEach(function (btn) { btn.setAttribute("aria-checked", String(isDark)); });
    labels.forEach(function (el) { el.textContent = isDark ? "מצב כהה" : "מצב בהיר"; });
  }

  switches.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const next = root.getAttribute("data-bs-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-bs-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) { /* ignore */ }
      syncThemeUI();
    });
  });
  syncThemeUI();

  /* ---------- Side navigation: sliding indicator ---------- */
  const nav = document.getElementById("sideNav");
  const indicator = nav.querySelector(".side-nav__indicator");
  const links = Array.prototype.slice.call(nav.querySelectorAll(".nav-link"));

  function moveIndicator() {
    const active = nav.querySelector(".nav-link.active") || links[0];
    links.forEach(function (l) { if (l === active) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current"); });
    if (!active || !active.offsetHeight) return;
    indicator.style.transform = "translateY(" + active.offsetTop + "px)";
    indicator.style.height = active.offsetHeight + "px";
  }

  // Bootstrap ScrollSpy fires this whenever the active section changes
  document.body.addEventListener("activate.bs.scrollspy", moveIndicator);
  window.addEventListener("resize", moveIndicator);
  window.addEventListener("load", moveIndicator);
  moveIndicator();

  /* ---------- Side navigation: mobile drawer ---------- */
  const sidebarEl = document.getElementById("sidebar");
  sidebarEl.addEventListener("shown.bs.offcanvas", moveIndicator);

  links.forEach(function (link) {
    link.addEventListener("click", function (e) {
      // On mobile: close the drawer first, then scroll to the section
      if (desktopQuery.matches || !sidebarEl.classList.contains("show")) return;
      e.preventDefault();
      const target = document.querySelector(link.getAttribute("href"));
      sidebarEl.addEventListener("hidden.bs.offcanvas", function () {
        if (target) target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
        history.replaceState(null, "", link.getAttribute("href"));
      }, { once: true });
      bootstrap.Offcanvas.getOrCreateInstance(sidebarEl).hide();
    });
  });

  /* ---------- Reveal on scroll ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el, i) {
      el.style.transitionDelay = (i % 4) * 70 + "ms";
      revealObserver.observe(el);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Animated counters ---------- */
  const counters = document.querySelectorAll("[data-count]");

  // The moving digits are hidden from screen readers; they read the final value instead
  document.querySelectorAll(".stat__num").forEach(function (num) {
    const countEl = num.querySelector("[data-count]");
    if (!countEl) return;
    const finalText = num.textContent.replace(countEl.textContent, countEl.getAttribute("data-count")).trim();
    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    while (num.firstChild) visual.appendChild(num.firstChild);
    const srText = document.createElement("span");
    srText.className = "visually-hidden";
    srText.textContent = finalText;
    num.append(visual, srText);
  });

  if (motionOff() || !("IntersectionObserver" in window)) {
    counters.forEach(function (el) { el.textContent = el.getAttribute("data-count"); });
  } else {
    const counterObserver = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        animateCount(entry.target);
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { counterObserver.observe(el); });
  }

  function animateCount(el) {
    const target = parseInt(el.getAttribute("data-count"), 10) || 0;
    const duration = 1400;
    const start = performance.now();
    function tick(now) {
      const p = Math.min((now - start) / duration, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Contact form (Bootstrap validation) ---------- */
  const form = document.getElementById("contactForm");
  const submitBtn = document.getElementById("submitBtn");
  const spinner = submitBtn.querySelector(".spinner-border");
  const btnText = submitBtn.querySelector(".btn-text");
  const success = document.getElementById("formSuccess");

  // Mark a field invalid for screen readers and point it at its error message
  function markField(field) {
    const error = document.getElementById(field.id + "-error");
    if (field.validity.valid) {
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
    } else {
      field.setAttribute("aria-invalid", "true");
      if (error) field.setAttribute("aria-describedby", error.id);
    }
  }
  const fields = form.querySelectorAll("input, select, textarea");

  // Re-check a field as soon as the visitor fixes it
  form.addEventListener("input", function (e) {
    if (form.classList.contains("was-validated")) markField(e.target);
  });
  form.addEventListener("change", function (e) {
    if (form.classList.contains("was-validated")) markField(e.target);
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    success.classList.add("d-none");

    // Trim so that spaces alone don't pass as a name / description
    ["name", "message"].forEach(function (id) {
      const el = document.getElementById(id);
      el.value = el.value.trim();
    });

    if (!form.checkValidity()) {
      form.classList.add("was-validated");
      fields.forEach(markField);
      const firstInvalid = form.querySelector(":invalid");
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    submitBtn.disabled = true;
    spinner.classList.remove("d-none");
    btnText.textContent = "שולח...";

    // Placeholder: replace this timeout with a real request (fetch to your backend / form service).
    setTimeout(function () {
      submitBtn.disabled = false;
      spinner.classList.add("d-none");
      btnText.textContent = "שליחת פנייה";
      form.reset();
      form.classList.remove("was-validated");
      fields.forEach(markField);
      success.classList.remove("d-none");
    }, 1200);
  });

  /* ---------- Links inside a popup that jump to a section ---------- */
  // Close the popup first, then scroll, so the page isn't locked while scrolling
  document.querySelectorAll("[data-modal-jump]").forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      const modalEl = link.closest(".modal");
      const target = document.querySelector(link.getAttribute("href"));
      modalEl.addEventListener("hidden.bs.modal", function () {
        if (target) target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
        history.replaceState(null, "", link.getAttribute("href"));
      }, { once: true });
      bootstrap.Modal.getOrCreateInstance(modalEl).hide();
    });
  });

  /* ---------- Opening a popup from inside a side panel ---------- */
  // Close the panel first, then show the popup (Bootstrap shows one at a time)
  document.querySelectorAll("[data-open-modal]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const modalEl = document.querySelector(btn.getAttribute("data-open-modal"));
      const panelEl = btn.closest(".offcanvas");
      const show = function () { bootstrap.Modal.getOrCreateInstance(modalEl).show(); };
      if (panelEl && panelEl.classList.contains("show")) {
        panelEl.addEventListener("hidden.bs.offcanvas", show, { once: true });
        bootstrap.Offcanvas.getOrCreateInstance(panelEl).hide();
      } else {
        show();
      }
    });
  });

  /* ---------- Accessibility panel ---------- */
  const a11y = loadA11y();
  const sizeButtons = document.querySelectorAll("[data-a11y-size]");
  const sizeValue = document.querySelector("[data-a11y-size-value]");
  const toggles = document.querySelectorAll("[data-a11y-toggle]");

  function saveA11y() {
    try { localStorage.setItem(A11Y_KEY, JSON.stringify(a11y)); } catch (e) { /* ignore */ }
  }

  function syncA11yUI() {
    applyA11y(a11y);
    sizeValue.textContent = (100 + a11y.size * 12.5) + "%";
    sizeButtons.forEach(function (btn) {
      const step = parseInt(btn.getAttribute("data-a11y-size"), 10);
      // aria-disabled (not disabled) so keyboard focus stays on the button at the limit
      btn.setAttribute("aria-disabled", String((step < 0 && a11y.size === 0) || (step > 0 && a11y.size === A11Y_MAX_SIZE)));
    });
    toggles.forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(Boolean(a11y[btn.getAttribute("data-a11y-toggle")])));
    });
    // Text size changes move the nav links, so the highlight has to follow
    moveIndicator();
  }

  sizeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const step = parseInt(btn.getAttribute("data-a11y-size"), 10);
      a11y.size = Math.min(A11Y_MAX_SIZE, Math.max(0, a11y.size + step));
      saveA11y();
      syncA11yUI();
    });
  });

  toggles.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const key = btn.getAttribute("data-a11y-toggle");
      a11y[key] = !a11y[key];
      // Stopping motion mid-count: show the final numbers straight away
      if (key === "motion" && a11y.motion) {
        counters.forEach(function (el) { el.textContent = el.getAttribute("data-count"); });
      }
      saveA11y();
      syncA11yUI();
    });
  });

  document.querySelector("[data-a11y-reset]").addEventListener("click", function () {
    Object.assign(a11y, A11Y_DEFAULTS);
    saveA11y();
    syncA11yUI();
  });

  syncA11yUI();

  /* ---------- Footer year ---------- */
  document.getElementById("year").textContent = new Date().getFullYear();
});
