/**
 * Global client navigation, safe smooth anchor scrolling, and footer newsletter handling.
 */

const NEWSLETTER_EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/**
 * Toggle the responsive mobile navigation drawer and update aria-expanded state.
 * @returns {boolean} Whether the menu is currently expanded, or false if unavailable.
 */
function toggleMenu() {
  const menu =
    document.querySelector("nav.navbar ul.topnav") || document.querySelector("nav.navbar ul");
  const toggleBtn = document.querySelector("nav.navbar .hamburger");
  if (!menu) {
    return false;
  }
  const isOpen = menu.classList.toggle("show");
  if (toggleBtn) {
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
  }
  return isOpen;
}

/**
 * Bind hamburger menu toggle listener safely without relying on inline onclick handlers.
 */
function initNavigation() {
  const toggleBtn = document.querySelector("nav.navbar .hamburger");
  if (!toggleBtn) {
    return;
  }
  toggleBtn.addEventListener("click", () => {
    toggleMenu();
  });
}

/**
 * Enable smooth scrolling for internal hash links while guarding against "#" or missing targets.
 */
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (event) => {
      const href = anchor.getAttribute("href");
      if (!href || href === "#" || !href.startsWith("#")) {
        event.preventDefault();
        return;
      }
      const target = document.querySelector(href);
      if (!target) {
        return;
      }
      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
    });
  });
}

function getOrCreateNewsletterFeedback(form) {
  let feedback = form.parentElement
    ? form.parentElement.querySelector(".newsletter-feedback")
    : null;
  if (!feedback) {
    feedback = document.createElement("p");
    feedback.className = "newsletter-feedback";
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");
    form.insertAdjacentElement("afterend", feedback);
  }
  return feedback;
}

function setNewsletterFeedback(feedback, message, status) {
  feedback.textContent = message;
  feedback.className = `newsletter-feedback ${status === "success" ? "success" : "error"}`;
}

/**
 * Validate and submit footer newsletter subscription forms via /api/newsletter with file:// fallback.
 */
function initNewsletterForms() {
  document.querySelectorAll(".newsletter-form").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const emailInput = form.querySelector('input[type="email"]');
      const feedback = getOrCreateNewsletterFeedback(form);
      const email = emailInput ? emailInput.value.trim().toLowerCase() : "";

      if (!email || !NEWSLETTER_EMAIL_REGEX.test(email)) {
        setNewsletterFeedback(feedback, "Please enter a valid corporate email address.", "error");
        return;
      }

      if (window.location.protocol === "file:" || typeof fetch !== "function") {
        setNewsletterFeedback(feedback, "Subscribed to CyberAI Secure threat updates.", "success");
        form.reset();
        return;
      }

      try {
        const response = await fetch("/api/newsletter", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const payload = await response.json();
        if (!response.ok) {
          setNewsletterFeedback(
            feedback,
            payload.error || "Unable to subscribe. Please check your email.",
            "error",
          );
          return;
        }
        setNewsletterFeedback(
          feedback,
          payload.message || "Subscribed to CyberAI Secure threat updates.",
          "success",
        );
        form.reset();
      } catch (_err) {
        setNewsletterFeedback(feedback, "Network unavailable. Please try again shortly.", "error");
      }
    });
  });
}

function bootstrapSiteScripts() {
  initNavigation();
  initSmoothScroll();
  initNewsletterForms();
}

if (typeof window !== "undefined") {
  window.toggleMenu = toggleMenu;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrapSiteScripts);
} else {
  bootstrapSiteScripts();
}
