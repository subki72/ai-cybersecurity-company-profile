import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

interface ListenerEntry {
  handler: (event: Record<string, unknown>) => unknown;
}

class MockClassList {
  private readonly tokens = new Set<string>();

  public add(token: string): void {
    this.tokens.add(token);
  }

  public contains(token: string): boolean {
    return this.tokens.has(token);
  }

  public toggle(token: string): boolean {
    if (this.tokens.has(token)) {
      this.tokens.delete(token);
      return false;
    }
    this.tokens.add(token);
    return true;
  }
}

class MockElement {
  public id = "";
  public value = "";
  public textContent = "";
  public className = "";
  public classList = new MockClassList();
  public attributes = new Map<string, string>();
  public listeners = new Map<string, ListenerEntry[]>();
  public parentElement: MockElement | null = null;
  public children: MockElement[] = [];
  public scrolled = false;
  public resetCalled = false;
  private innerHtmlWrites = 0;

  public get innerHTML(): string {
    return "";
  }

  public set innerHTML(_val: string) {
    this.innerHtmlWrites += 1;
  }

  public getInnerHtmlWriteCount(): number {
    return this.innerHtmlWrites;
  }

  public setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  public getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  public addEventListener(
    type: string,
    handler: (event: Record<string, unknown>) => unknown,
  ): void {
    const list = this.listeners.get(type) ?? [];
    list.push({ handler });
    this.listeners.set(type, list);
  }

  public async dispatch(type: string, event: Record<string, unknown> = {}): Promise<void> {
    for (const entry of this.listeners.get(type) ?? []) {
      await entry.handler(event);
    }
  }

  public scrollIntoView(): void {
    this.scrolled = true;
  }

  public reset(): void {
    this.resetCalled = true;
  }

  public insertAdjacentElement(_pos: string, el: MockElement): void {
    el.parentElement = this.parentElement;
    if (this.parentElement) {
      this.parentElement.children.push(el);
    }
  }

  public querySelector(selector: string): MockElement | null {
    if (selector === 'input[type="email"]' || selector === ".newsletter-feedback") {
      return (
        this.children.find(
          (child) =>
            (selector === 'input[type="email"]' && child.attributes.get("type") === "email") ||
            (selector === ".newsletter-feedback" &&
              child.className.includes("newsletter-feedback")),
        ) ?? null
      );
    }
    return null;
  }
}

function createScriptEnvironment(options: {
  protocol?: string;
  fetchImpl?: (url: string, init?: Record<string, unknown>) => Promise<Record<string, unknown>>;
}) {
  const elementsById = new Map<string, MockElement>();
  const queryMap = new Map<string, MockElement>();
  const queryAllMap = new Map<string, MockElement[]>();

  const documentMock = {
    readyState: "complete",
    addEventListener: (_ev: string, _fn: () => void) => undefined,
    getElementById: (id: string) => elementsById.get(id) ?? null,
    querySelector: (selector: string) => {
      if (selector === "#") {
        throw new Error("Invalid selector '#'");
      }
      return queryMap.get(selector) ?? null;
    },
    querySelectorAll: (selector: string) => queryAllMap.get(selector) ?? [],
    createElement: (_tag: string) => new MockElement(),
  };

  const windowObj: Record<string, unknown> = {
    location: { protocol: options.protocol ?? "https:" },
  };

  const context = vm.createContext({
    window: windowObj,
    document: documentMock,
    fetch: options.fetchImpl,
  });

  return { elementsById, queryMap, queryAllMap, windowObj, context };
}

describe("frontend browser script behavior (script.js and contact.js)", () => {
  it("should toggle mobile menu safely and avoid throwing on '#' links or missing nav", async () => {
    const repoRoot = path.resolve(import.meta.dirname, "..");
    const scriptCode = fs.readFileSync(path.join(repoRoot, "script.js"), "utf-8");

    const env = createScriptEnvironment({});
    const menuEl = new MockElement();
    const hamburgerBtn = new MockElement();
    const bareHashAnchor = new MockElement();
    bareHashAnchor.setAttribute("href", "#");
    const servicesAnchor = new MockElement();
    servicesAnchor.setAttribute("href", "#services");
    const servicesSection = new MockElement();

    env.queryMap.set("nav.navbar ul.topnav", menuEl);
    env.queryMap.set("nav.navbar .hamburger", hamburgerBtn);
    env.queryMap.set("#services", servicesSection);
    env.queryAllMap.set('a[href^="#"]', [bareHashAnchor, servicesAnchor]);

    vm.runInContext(scriptCode, env.context);
    const toggleFn = env.windowObj.toggleMenu as () => boolean;

    expect(toggleFn()).toBe(true);
    expect(menuEl.classList.contains("show")).toBe(true);
    expect(hamburgerBtn.getAttribute("aria-expanded")).toBe("true");
    expect(toggleFn()).toBe(false);
    expect(hamburgerBtn.getAttribute("aria-expanded")).toBe("false");

    let defaultPreventedOnHash = false;
    await bareHashAnchor.dispatch("click", {
      preventDefault: () => {
        defaultPreventedOnHash = true;
      },
    });
    expect(defaultPreventedOnHash).toBe(true);

    await servicesAnchor.dispatch("click", { preventDefault: () => undefined });
    expect(servicesSection.scrolled).toBe(true);

    // Missing navbar element must not throw TypeError
    env.queryMap.delete("nav.navbar ul.topnav");
    expect(toggleFn()).toBe(false);
  });

  it("should validate newsletter forms via /api/newsletter and work offline in file://", async () => {
    const repoRoot = path.resolve(import.meta.dirname, "..");
    const scriptCode = fs.readFileSync(path.join(repoRoot, "script.js"), "utf-8");

    const calls: string[] = [];
    const env = createScriptEnvironment({
      protocol: "https:",
      fetchImpl: async (url) => {
        calls.push(url);
        return {
          ok: true,
          json: async () => ({
            message: "Subscribed to CyberAI Secure threat intelligence updates.",
          }),
        };
      },
    });

    const parentBox = new MockElement();
    const form = new MockElement();
    form.parentElement = parentBox;
    const emailInput = new MockElement();
    emailInput.setAttribute("type", "email");
    emailInput.value = "  exec@cyberai.io ";
    form.children.push(emailInput);
    parentBox.children.push(form);

    env.queryAllMap.set(".newsletter-form", [form]);
    vm.runInContext(scriptCode, env.context);

    await form.dispatch("submit", { preventDefault: () => undefined });
    const feedback = parentBox.querySelector(".newsletter-feedback");

    expect(calls).toEqual(["/api/newsletter"]);
    expect(feedback?.textContent).toContain("Subscribed");
    expect(feedback?.className).toContain("success");
    expect(form.resetCalled).toBe(true);
  });

  it("should trim whitespace, reject bad email, avoid innerHTML XSS, and handle file:// offline mode in contact.js", async () => {
    const repoRoot = path.resolve(import.meta.dirname, "..");
    const contactCode = fs.readFileSync(path.join(repoRoot, "contact.js"), "utf-8");

    const env = createScriptEnvironment({ protocol: "file:" });
    const form = new MockElement();
    const nameInput = new MockElement();
    const emailInput = new MockElement();
    const messageInput = new MockElement();
    const feedbackEl = new MockElement();

    env.elementsById.set("contact-form", form);
    env.elementsById.set("name", nameInput);
    env.elementsById.set("email", emailInput);
    env.elementsById.set("message", messageInput);
    env.elementsById.set("form-feedback", feedbackEl);

    vm.runInContext(contactCode, env.context);

    // 1. Whitespace-only name must fail validation cleanly
    nameInput.value = "   ";
    emailInput.value = "user@company.com";
    messageInput.value = "Hello security team";
    await form.dispatch("submit", { preventDefault: () => undefined });

    expect(feedbackEl.className).toContain("error");
    expect(feedbackEl.textContent).toBe("Please fill in all fields!");
    expect(feedbackEl.getInnerHtmlWriteCount()).toBe(0);

    // 2. Invalid email format must fail
    nameInput.value = "Alice";
    emailInput.value = "alice@invalid";
    await form.dispatch("submit", { preventDefault: () => undefined });
    expect(feedbackEl.textContent).toBe("Please enter a valid email address.");

    // 3. Valid offline file:// submission succeeds and resets form
    emailInput.value = "alice@company.com";
    messageInput.value = "Requesting an executive AI security assessment.";
    await form.dispatch("submit", { preventDefault: () => undefined });

    expect(feedbackEl.className).toContain("success");
    expect(feedbackEl.textContent).toBe("Your message has been sent. Thank you!");
    expect(form.resetCalled).toBe(true);
    expect(feedbackEl.getInnerHtmlWriteCount()).toBe(0);
  });
});
