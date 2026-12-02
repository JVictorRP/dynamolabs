// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContactForm } from "../src/components/ContactForm";
import { LocaleProvider } from "../src/components/LocaleProvider";

type W = Window & { dataLayer?: unknown[] };
const events = () => ((window as W).dataLayer ?? []) as Record<string, unknown>[];
const names = () => events().map((e) => e.event);

const form = (fetchImpl: typeof fetch) =>
  render(
    <LocaleProvider lang="pt" page="home" languages={["pt"]}>
      <ContactForm endpoint="/api/lead" fetchImpl={fetchImpl} />
    </LocaleProvider>,
  );
const respond = (status: number) => vi.fn(async () => new Response("{}", { status })) as unknown as typeof fetch;
const fill = () => {
  fireEvent.change(screen.getByLabelText(/^nome/i), { target: { value: "Maria Souza" } });
  fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: "maria@exemplo.com" } });
};

beforeEach(() => {
  (window as W).dataLayer = [];
  document.documentElement.lang = "pt-BR";
});
afterEach(cleanup);

describe("ContactForm tracking", () => {
  it("form_start fires once, on the first focus, however many fields are touched", () => {
    form(respond(201));
    fireEvent.focus(screen.getByLabelText(/^nome/i));
    fireEvent.focus(screen.getByLabelText(/e-mail/i));
    fireEvent.focus(screen.getByLabelText(/^nome/i));
    expect(names()).toEqual(["form_start"]);
    expect(events()[0]).toMatchObject({ form_id: "contact_footer" });
  });

  it("generate_lead fires only after the CRM accepted the lead, with an event_id and no personal data", async () => {
    form(respond(201));
    fill();
    fireEvent.click(screen.getByRole("button", { name: /enviar/i }));
    await screen.findByText(/recebemos sua mensagem/i);

    const lead = events().find((e) => e.event === "generate_lead");
    expect(lead).toMatchObject({ form_id: "contact_footer", lang: "pt", page_type: "home" });
    expect(typeof lead?.event_id).toBe("string");
    expect(JSON.stringify(events())).not.toMatch(/maria|exemplo\.com|Souza/i);
  });

  it("no generate_lead when the validation fails or the CRM refuses (500, 400, 429)", async () => {
    for (const status of [500, 400, 429]) {
      cleanup();
      (window as W).dataLayer = [];
      form(respond(status));
      fill();
      fireEvent.click(screen.getByRole("button", { name: /enviar/i }));
      await screen.findByRole("alert");
      expect(names(), `status ${status}`).not.toContain("generate_lead");
    }
    cleanup();
    (window as W).dataLayer = [];
    form(respond(201));
    fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: "isso-nao-e-email" } });
    fireEvent.click(screen.getByRole("button", { name: /enviar/i }));
    await screen.findByRole("alert");
    expect(names()).not.toContain("generate_lead");
  });
});
