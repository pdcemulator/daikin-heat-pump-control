import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/main";
import {
  CAN_SEND_KEY,
  MAX_RESULTS,
  answerWord,
  formatBytes,
  loadCanSend,
  parseReadRequest,
  type DaikinDebuggerCanSend,
} from "../src/can-send";
import { mockHass, settle, type MockHass } from "./helpers";

const SEND = "daikin_heat_pump_control/debug/can/send";

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
  vi.restoreAllMocks();
});

async function section(
  answers: Record<string, unknown> = {},
): Promise<{ element: DaikinDebuggerCanSend; hass: MockHass }> {
  localStorage.setItem(CAN_SEND_KEY, JSON.stringify({ open: true }));
  const hass = mockHass([], answers);
  hass.localize = (key: string) => (key.endsWith("tv.name") ? "Vorlauf" : "");
  const element = document.createElement("daikin-debugger-can-send");
  element.hass = hass;
  document.body.appendChild(element);
  await settle();
  await element.updateComplete;
  return { element, hass };
}

const root = (element: DaikinDebuggerCanSend): ShadowRoot =>
  element.shadowRoot!;

const text = (element: DaikinDebuggerCanSend, selector: string): string =>
  root(element).querySelector(selector)?.textContent?.replace(/\s+/g, " ") ??
  "";

async function type(element: DaikinDebuggerCanSend, value: string) {
  const input = root(element).querySelector<HTMLInputElement>("input")!;
  input.value = value;
  input.dispatchEvent(new Event("input"));
  await element.updateComplete;
}

async function click(element: DaikinDebuggerCanSend, selector: string) {
  root(element).querySelector<HTMLElement>(selector)!.click();
  await settle();
  await element.updateComplete;
}

const sendButton = (element: DaikinDebuggerCanSend): HTMLButtonElement =>
  root(element).querySelector<HTMLButtonElement>("button.send")!;

describe("read requests", () => {
  it("fills a read request with zeros", () => {
    expect(parseReadRequest("31 00 FA 01 99")).toEqual({
      frame: [0x31, 0, 0xfa, 0x01, 0x99, 0, 0],
    });
    expect(parseReadRequest("0x31,0x00,0x05")).toEqual({
      frame: [0x31, 0, 5, 0, 0, 0, 0],
    });
    expect(parseReadRequest("3100fac0fc")).toEqual({
      frame: [0x31, 0, 0xfa, 0xc0, 0xfc, 0, 0],
    });
    expect(formatBytes([0x31, 0, 0xfa])).toBe("31 00 FA");
  });

  it.each([
    ["", "empty"],
    ["31 00 FG", "character"],
    ["31 0", "incomplete_byte"],
    ["31 0x", "incomplete_byte"],
    ["30 00 FA 01 44 00 01", "not_read"],
    ["32", "not_read"],
    ["31 00 FA 01 99 00 00 00", "too_long"],
    ["31 00", "too_short"],
    ["31 00 FA 01", "long_register_short"],
  ])("rejects %j with %s", (input, fault) => {
    expect(parseReadRequest(input)).toEqual({ fault });
  });

  it("reads the data word of an answer", () => {
    expect(answerWord("D2 00 FA 01 99 01 6E")).toEqual({
      unsigned: 366,
      signed: 366,
    });
    expect(answerWord("D2 00 05 FF 38 00 00")).toEqual({
      unsigned: 65336,
      signed: -200,
    });
    expect(answerWord("D2 00 FA")).toBeUndefined();
  });

  it("reads stored section settings", () => {
    expect(loadCanSend()).toEqual({ open: false, text: "" });
    localStorage.setItem(CAN_SEND_KEY, "{broken");
    expect(loadCanSend().open).toBe(false);
    localStorage.setItem(CAN_SEND_KEY, JSON.stringify({ open: true, text: 5 }));
    expect(loadCanSend()).toEqual({ open: true, text: "" });
  });
});

describe("send section", () => {
  it("opens and closes, and remembers the text", async () => {
    const { element } = await section();
    expect(root(element).querySelector("fieldset")).not.toBeNull();
    await type(element, "31 00 FA 01 99");
    await click(element, "button.section");
    expect(root(element).querySelector("fieldset")).toBeNull();
    expect(loadCanSend()).toEqual({ open: false, text: "31 00 FA 01 99" });
  });

  it("shows the first fault while typing and blocks sending", async () => {
    const { element, hass } = await section();
    expect(sendButton(element).disabled).toBe(true);
    expect(root(element).querySelector(".fault")).toBeNull();
    await type(element, "30");
    expect(text(element, ".fault")).toContain("Only read requests");
    expect(sendButton(element).disabled).toBe(true);
    await type(element, "31 00 FA 0");
    expect(text(element, ".fault")).toContain("Incomplete byte");
    await type(element, "31 00 FA 01");
    expect(text(element, ".fault")).toContain("Long register");
    await type(element, "31 00 FA 01 99");
    expect(root(element).querySelector(".fault")).toBeNull();
    expect(text(element, ".preview")).toContain("680#31 00 FA 01 99 00 00");
    expect(sendButton(element).disabled).toBe(false);
    expect(hass.calls.some((call) => call.type === SEND)).toBe(false);
  });

  it("sends a read request and lists the answer", async () => {
    const { element, hass } = await section({
      [SEND]: (message: { data: string }) => ({
        sent: `680#${message.data}`,
        answer: {
          can_id: "180",
          data: "D2 00 FA C0 FC 01 2C",
          values: [
            {
              key: "tv",
              name: "component.daikin_heat_pump_control.entity.sensor.tv.name",
              value: "30.0 °C",
            },
          ],
        },
      }),
    });
    await type(element, "31 00 fa c0 fc");
    await click(element, "button.send");
    expect(hass.calls.at(-1)).toEqual({
      type: SEND,
      data: "31 00 FA C0 FC 00 00",
    });
    const row = text(element, "tbody tr");
    expect(row).toContain("680#31 00 FA C0 FC 00 00");
    expect(row).toContain("180#D2 00 FA C0 FC 01 2C");
    expect(row).toContain("16 bit: 300 / signed 300");
    expect(row).toContain("Vorlauf: 30.0 °C");
  });

  it("sends with Enter, shows no answer and errors, and reuses a row", async () => {
    let reply: unknown = { sent: "680#31 00 05 00 00 00 00", answer: null };
    const { element, hass } = await section({ [SEND]: () => reply });
    await type(element, "31 00 05");
    const input = root(element).querySelector<HTMLInputElement>("input")!;
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    await settle();
    await element.updateComplete;
    expect(text(element, "tbody tr")).toContain("no answer (3 s)");

    hass.callWS = () => Promise.reject({ code: "not_master" });
    await click(element, "button.send");
    expect(text(element, "tbody tr")).toContain("not the master");
    hass.callWS = () => Promise.reject({ code: "strange" });
    await click(element, "button.send");
    expect(text(element, "tbody tr")).toContain("did not work");
    expect(root(element).querySelectorAll("tbody tr")).toHaveLength(3);

    await type(element, "");
    await click(element, "tbody tr:last-child");
    expect(root(element).querySelector<HTMLInputElement>("input")!.value).toBe(
      "31 00 05 00 00 00 00",
    );
    reply = undefined;
  });

  it("keeps at most the newest messages", async () => {
    const { element } = await section({
      [SEND]: { sent: "680#31 00 05 00 00 00 00", answer: null },
    });
    await type(element, "31 00 05");
    for (let index = 0; index < MAX_RESULTS + 2; index++) {
      await click(element, "button.send");
    }
    expect(root(element).querySelectorAll("tbody tr")).toHaveLength(
      MAX_RESULTS,
    );
  });
});
