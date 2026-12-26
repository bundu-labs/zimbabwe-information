// The get-involved application forms (snippets/ApplicationForm.jsx) render
// on the server here: no browser, no network. They check that the forms are
// open, that every control has a label, and that the privacy consent and API
// target are where the API expects them.
import { readFileSync } from "node:fs";
import { createElement, useEffect, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

// Mintlify provides the hooks as globals; snippets may not import "react".
Object.assign(globalThis, { useEffect, useRef, useState });
const { ApplicationForm } = await import("../snippets/ApplicationForm.jsx");

const source = readFileSync(
  new URL("../snippets/ApplicationForm.jsx", import.meta.url),
  "utf8",
);

const render = (kind) =>
  renderToStaticMarkup(createElement(ApplicationForm, { kind }));

const controlIds = (html) =>
  [...html.matchAll(/<(?:input|select|textarea)[^>]*\sid="([^"]+)"/g)].map(
    (m) => m[1],
  );

describe.each([
  ["businesses", "business_name"],
  ["experts", "full_name"],
])("%s form", (kind, firstField) => {
  const html = render(kind);

  it("is open, with the human check in place", () => {
    expect(html).not.toContain("Applications open soon");
    expect(html).not.toContain("Opening soon");
    expect(html).not.toMatch(/<fieldset[^>]*disabled/);
    expect(html).toContain("Send application");
    expect(html).toContain("check by Cloudflare Turnstile");
  });

  it("cannot be sent until the privacy notice is agreed to", () => {
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/);
  });

  it("labels every control", () => {
    const ids = controlIds(html);
    expect(ids.length).toBeGreaterThan(5);
    for (const id of ids) expect(html).toContain(`for="${id}"`);
  });

  it("asks for the fields the API requires, and privacy consent", () => {
    expect(html).toContain(`name="${firstField}"`);
    expect(html).toContain('name="email"');
    expect(html).toContain('name="privacy_consent"');
    expect(html).toContain('href="/privacy-policy"');
  });

  it("posts to its Nyuchi API endpoint", () => {
    expect(kind).toMatch(/^(businesses|experts)$/);
    expect(source).toContain("https://api.nyuchi.com/v1");
    expect(source).toContain("/applications/${kind}");
    expect(html).toContain(`apply-${kind}-title`);
  });
});

describe("the expert directory opt-in", () => {
  const experts = render("experts");
  const checkbox = experts.match(
    /<input[^>]*name="list_in_directory"[^>]*>/,
  )?.[0];

  it("is offered on the expert form, plainly worded and labelled", () => {
    expect(checkbox).toBeTruthy();
    expect(checkbox).toContain('type="checkbox"');
    expect(experts).toContain("List me in the public expert directory");
    expect(experts).toContain('for="apply-experts-listing"');
  });

  it("is unticked and optional", () => {
    expect(checkbox).not.toMatch(/\schecked/);
    expect(checkbox).not.toMatch(/\srequired/);
  });

  it("says contact details are never shown", () => {
    expect(experts).toContain(
      "Your email, phone and certifications are never shown",
    );
  });

  it("is sent as list_in_directory, for experts only", () => {
    expect(source).toContain(
      "payload.list_in_directory = data.list_in_directory",
    );
    expect(render("businesses")).not.toContain("list_in_directory");
  });
});

describe("what the privacy consent says is published", () => {
  // The words between the tags of the consent checkbox's label.
  const consent = (kind) => {
    const label = render(kind).match(
      /<label for="[^"]+-consent"[^>]*>(.*?)<\/label>/s,
    )?.[1];
    expect(label).toBeTruthy();
    return [...label.matchAll(/(?:^|>)([^<]+)/g)].map((m) => m[1]).join("");
  };

  it("tells a business what its listing shows, and what stays private", () => {
    const text = consent("businesses");
    expect(text).toContain("The application itself is not published.");
    expect(text).toContain(
      "its public listing can show its name, type, location, description, price range, phone, email and website.",
    );
    expect(text).toContain(
      "The contact person’s name and who we serve are never shown. Read the privacy policy.",
    );
  });

  it("tells an expert that nothing is published unless they ask for it", () => {
    expect(consent("experts")).toContain(
      "and are not published unless you choose to be listed in the expert directory. Read the privacy policy.",
    );
  });
});

describe("Mintlify constraints", () => {
  it("imports nothing (Mintlify allows only local imports)", () => {
    expect(source).not.toMatch(/^import /m);
  });

  it("has one top-level declaration, the export (Mintlify keeps only exports)", () => {
    const topLevel = source.match(/^(?:export |const |let |var |function )/gm);
    expect(topLevel).toEqual(["export "]);
  });

  it("falls back to the business form for an unknown kind", () => {
    expect(render("nonsense")).toContain('name="business_name"');
  });
});

describe("no secrets in the snippet", () => {
  it("carries only the public Turnstile site key, never a secret", () => {
    expect(source).not.toMatch(/TURNSTILE_SECRET|secret\s*[:=]/i);
    expect(source).toMatch(/TURNSTILE_SITE_KEY = "0x4[\w-]{20,}"/);
    expect(source).toContain('"CF-Turnstile-Response": token');
  });
});
