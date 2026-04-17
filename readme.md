# CyberAI Secure — Company Profile Website

A modern, responsive company profile website for **CyberAI Secure**, a fictional cybersecurity firm specializing in blockchain-driven AI security solutions. Built with a premium **Dark Glassmorphism** design aesthetic.

---

## Live Preview

Open `index.html` in any modern browser — no build tools or server required.

---

## Features

- **Dark Glassmorphism UI** — Frosted-glass card effects, subtle glows, and gradient overlays
- **Fully Responsive** — Mobile-first layout with hamburger navigation for small screens
- **Multi-Page Structure** — Home, About/Services/Team, and Contact pages
- **Smooth Animations** — CSS keyframe animations and hover micro-interactions
- **Interactive Contact Form** — Client-side validation with success/error feedback
- **Pricing Section** — Three-tier project-based pricing with a highlighted "Most Popular" card
- **Testimonials & FAQ** — Trust-building sections with client success stories
- **Newsletter Signup** — Footer-integrated email subscription form
- **SEO Optimized** — Proper meta tags, semantic HTML5, and heading hierarchy

---

## Project Structure

```
CyberAI-Secure-Profile/
├── index.html          # Homepage (Hero, Metrics, Services, Pricing, Testimonials, FAQ, CTA)
├── side.html           # About Us, Core Services, Team Members, Service Details
├── contact.html        # Contact form page
├── style.css           # Global styles (shared navbar, footer, homepage sections)
├── side.css            # Styles specific to the About/Services/Team page
├── contact.css         # Styles specific to the Contact page
├── script.js           # Global JS (mobile menu toggle, smooth scroll)
├── contact.js          # Contact form validation and feedback
├── readme.md           # Project documentation
└── assets/
    ├── Logo.png        # Company logo
    ├── Kantor.png      # Hero section office image
    ├── CEO.png         # CEO team photo
    ├── CTO.png         # CTO team photo
    └── Lead AI.png     # Lead AI Researcher team photo
```

---

## Tech Stack

| Layer     | Technology                  |
|-----------|-----------------------------|
| Structure | HTML5 (Semantic)            |
| Styling   | Vanilla CSS3 (Custom Props) |
| Logic     | Vanilla JavaScript (ES6)    |
| Fonts     | Google Fonts (Outfit)       |
| Design    | Dark Glassmorphism          |

> **No frameworks, bundlers, or dependencies** — pure HTML/CSS/JS for maximum simplicity and portability.

---

## Getting Started

### Prerequisites

- Any modern web browser (Chrome, Firefox, Edge, Safari)

### Run Locally

1. **Clone the repository**
   ```bash
   git clone https://github.com/<your-username>/cyberai-secure-profile.git
   ```

2. **Open the project**
   ```bash
   cd cyberai-secure-profile
   ```

3. **Launch in browser**
   - Double-click `index.html`, or
   - Use a local server (e.g., VS Code Live Server extension)

---

## Pages Overview

| Page             | File           | Description                                           |
|------------------|----------------|-------------------------------------------------------|
| **Home**         | `index.html`   | Hero banner, trust logos, metrics, services, pricing, testimonials, FAQ, CTA |
| **About & Team** | `side.html`   | Company background, core services detail, team member profiles |
| **Contact**      | `contact.html` | Contact form with client-side validation and feedback  |

---

## Design System

### Color Palette

| Token              | Value                          | Usage              |
|--------------------|--------------------------------|---------------------|
| `--bg-color`       | `#060b19`                      | Page background     |
| `--glass-bg`       | `rgba(255, 255, 255, 0.03)`    | Glass card fill     |
| `--glass-border`   | `rgba(255, 255, 255, 0.08)`    | Glass card border   |
| `--accent`         | `#00f0ff`                      | Primary accent      |
| `--accent-glow`    | `rgba(0, 240, 255, 0.4)`       | Glow effects        |
| `--text-primary`   | `#f8fafc`                      | Headings & body     |
| `--text-secondary` | `#94a3b8`                      | Muted text          |

### Typography

- **Font Family:** Outfit (300, 400, 600, 800)
- **Headings:** 800 weight with gradient text effects
- **Body:** 300–400 weight for readability

---

## License

This project is open source and available under the [MIT License](LICENSE).

---

## Contributing

Contributions, issues, and feature requests are welcome. Feel free to open an issue or submit a pull request.
