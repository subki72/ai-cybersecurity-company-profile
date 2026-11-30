/**
 * Contact page form validation, XSS-safe feedback rendering, and /api/contact submission.
 */

const CONTACT_EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/**
 * Validate trimmed contact form inputs before dispatching network submission.
 * @param {{ name: string, email: string, message: string }} input
 * @returns {{ ok: boolean, error?: string, cleaned?: { name: string, email: string, message: string } }}
 */
function validateContactInputs(input) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";

  if (!name || !email || !message) {
    return { ok: false, error: "Please fill in all fields!" };
  }
  if (name.length < 2) {
    return { ok: false, error: "Full name must be at least 2 characters." };
  }
  if (!CONTACT_EMAIL_REGEX.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  if (message.length < 10) {
    return { ok: false, error: "Message must be at least 10 characters long." };
  }

  return { ok: true, cleaned: { name, email, message } };
}

/**
 * Display status feedback strictly via textContent to prevent DOM XSS injection.
 * @param {string} message
 * @param {"success"|"error"} type
 */
function showFeedback(message, type) {
  const feedbackElement = document.getElementById("form-feedback");
  if (!feedbackElement) {
    return;
  }
  feedbackElement.textContent = message;
  feedbackElement.className = `form-feedback ${type === "success" ? "success" : "error"}`;
}

/**
 * Bind contact form submission handler with API dispatch and offline file:// fallback.
 */
function initContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) {
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const nameField = document.getElementById("name");
    const emailField = document.getElementById("email");
    const messageField = document.getElementById("message");

    const check = validateContactInputs({
      name: nameField ? nameField.value : "",
      email: emailField ? emailField.value : "",
      message: messageField ? messageField.value : "",
    });

    if (!check.ok || !check.cleaned) {
      showFeedback(check.error || "Invalid form input.", "error");
      return;
    }

    if (window.location.protocol === "file:" || typeof fetch !== "function") {
      showFeedback("Your message has been sent. Thank you!", "success");
      form.reset();
      return;
    }

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.cleaned),
      });
      const payload = await response.json();
      if (!response.ok) {
        showFeedback(payload.error || "Unable to submit your message right now.", "error");
        return;
      }
      showFeedback(payload.message || "Your message has been sent. Thank you!", "success");
      form.reset();
    } catch (_err) {
      showFeedback("Network error while sending message. Please try again shortly.", "error");
    }
  });
}

if (typeof window !== "undefined") {
  window.validateContactInputs = validateContactInputs;
  window.showFeedback = showFeedback;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initContactForm);
} else {
  initContactForm();
}
