import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/main";
import {
  MAX_LINES,
  SETTINGS_KEY,
  eventText,
  exportLog,
  formatDevice,
  formatLine,
  gzipped,
  formatTime,
  LOG_FORMAT,
  isWarning,
  loadSettings,
  parseLog,
  saveSettings,
  type DaikinDebuggerPanel,
  type DebugDevice,
  type DebugLine,
} from "../src/debugger";
import { mockHass, settle, type MockHass } from "./helpers";

const SUBSCRIBE = "daikin_heat_pump_control/debug/subscribe";
const TIME = new Date(2026, 10, 29, 14, 47, 15, 649).getTime();

const CAN_LINE: DebugLine = {
  bus: "can",
  dir: "rx",
  time: TIME,
  esp: 247577,
  can_id: "180",
  data: "D2 00 FA 01 80 00 3C",
  values: [
    {
      key: "max_dhw_loading",
      name: "component.daikin_heat_pump_control.entity.number.max_dhw_loading.name",
      value: "60 min",
    },
  ],
};

const UART_LINE: DebugLine = {
  bus: "uart",
  dir: "tx",
  time: TIME,
  esp: 1000,
  data: "03 40 20 9C",
};

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
  vi.restoreAllMocks();
});

const DEVICE: DebugDevice = {
  integration: "2026.11.6",
  indoor_unit: "141532",
  indoor_unit_name: "Rotex HPSU compact V4 · 508 (H/C) DB · 500 l · 141532",
  outdoor_unit: null,
  uart_protocol: "auto",
  uart_detected_protocol: "i",
  master: true,
  bridges: [
    {
      name: "hpsu-uart",
      buses: ["uart"],
      bridge: "2.0.0",
      esphome: "2026.11.1",
    },
  ],
  survey: null,
};

async function panel(
  buses: string[] | Error = ["can"],
  device?: DebugDevice,
  dev = false,
): Promise<{ element: DaikinDebuggerPanel; hass: MockHass }> {
  const hass = mockHass([], {
    "daikin_heat_pump_control/debug/info":
      buses instanceof Error ? buses : { buses, device, dev },
  });
  hass.localize = (key: string) =>
    key.endsWith("max_dhw_loading.name") ? "Max. Ladezeit" : "";
  hass.loadBackendTranslation = vi.fn(() => Promise.resolve());
  const element = document.createElement("daikin-debugger-panel");
  element.hass = hass;
  document.body.appendChild(element);
  await settle();
  await element.updateComplete;
  return { element, hass };
}

const root = (element: DaikinDebuggerPanel): ShadowRoot => element.shadowRoot!;

const checkboxes = (element: DaikinDebuggerPanel): HTMLInputElement[] => [
  ...root(element).querySelectorAll<HTMLInputElement>(
    ".controls input[type=checkbox]",
  ),
];

async function click(
  element: DaikinDebuggerPanel,
  selector: string,
): Promise<void> {
  root(element).querySelector<HTMLElement>(selector)!.click();
  await settle();
  await element.updateComplete;
}

async function check(
  element: DaikinDebuggerPanel,
  index: number,
  on = true,
): Promise<void> {
  const box = checkboxes(element)[index]!;
  box.checked = on;
  box.dispatchEvent(new Event("change"));
  await settle();
  await element.updateComplete;
}

async function send(
  element: DaikinDebuggerPanel,
  hass: MockHass,
  lines: DebugLine[],
): Promise<void> {
  const callbacks = hass.subscriptions[SUBSCRIBE]!;
  callbacks[callbacks.length - 1]!({ lines });
  await element.updateComplete;
}

const shownLines = (element: DaikinDebuggerPanel): string[] =>
  [...root(element).querySelectorAll(".line:not(.device)")].map(
    // Lit markers are comments; the text itself must not be padded.
    (line) => line.textContent ?? "",
  );

describe("formatting", () => {
  it("formats the time", () => {
    expect(formatTime(TIME)).toBe("14:47:15.649");
  });

  it("formats a CAN answer with the entity name", () => {
    expect(formatLine(CAN_LINE, "de", () => "Max. Ladezeit")).toBe(
      "14:47:15.649 [247577] CAN  RX 180 D2 00 FA 01 80 00 3C | " +
        "Max. Ladezeit: 60 min",
    );
  });

  it("marks unconfirmed values", () => {
    const line: DebugLine = {
      ...CAN_LINE,
      values: [
        { key: "flow_rate", name: "", value: "900 L/h", unconfirmed: true },
      ],
    };
    expect(formatLine(line, "en")).toContain("| flow_rate: 900 L/h (?)");
  });

  it("falls back to the key and shows requests", () => {
    expect(formatLine(CAN_LINE, "en")).toContain("| max_dhw_loading: 60 min");
    expect(formatLine(UART_LINE, "en")).toBe(
      "14:47:15.649 [1000] UART TX 03 40 20 9C",
    );
  });

  it("names the events", () => {
    expect(eventText("de", { kind: "no_answer", key: "tv" })).toBe(
      "keine Antwort: tv",
    );
    expect(eventText("en", { kind: "no_answer", register: "21" })).toBe(
      "no answer: 0x21",
    );
    expect(eventText("en", { kind: "nak" })).toBe("rejected (NAK)");
    expect(eventText("en", { kind: "overflow", count: 3 })).toBe(
      "bridge buffer overflow: 3 lost",
    );
    const line: DebugLine = {
      ...UART_LINE,
      dir: "event",
      data: undefined,
      event: { kind: "no_answer", register: "61" },
    };
    expect(formatLine(line, "en")).toBe(
      "14:47:15.649 [1000] UART -- | no answer: 0x61",
    );
  });

  it("marks faults", () => {
    expect(isWarning(CAN_LINE)).toBe(false);
    expect(isWarning({ ...CAN_LINE, event: { kind: "unknown" } })).toBe(false);
    expect(isWarning({ ...CAN_LINE, event: { kind: "detection" } })).toBe(
      false,
    );
    expect(isWarning({ ...CAN_LINE, event: { kind: "implausible" } })).toBe(
      true,
    );
  });
});

describe("log file", () => {
  it("is read back unchanged", () => {
    const event: DebugLine = {
      ...UART_LINE,
      dir: "event",
      data: undefined,
      event: { kind: "no_answer", register: "21" },
    };
    const lines = [CAN_LINE, UART_LINE, event];
    const text = exportLog(lines, DEVICE, new Date(TIME));
    expect(text.split("\n")).toHaveLength(lines.length + 3);
    expect(JSON.parse(text).exported).toBe(new Date(TIME).toISOString());
    expect(parseLog(text)).toEqual({
      device: DEVICE,
      lines: JSON.parse(JSON.stringify(lines)),
    });
    expect(parseLog(exportLog([]))).toEqual({ lines: [] });
  });

  it("refuses other files", () => {
    expect(() => parseLog("{")).toThrow();
    expect(() => parseLog("null")).toThrow();
    expect(() => parseLog('{"format": "other", "version": 1}')).toThrow();
    expect(() =>
      parseLog(`{"format": "${LOG_FORMAT}", "version": 2, "lines": []}`),
    ).toThrow();
    expect(
      parseLog(
        `{"format": "${LOG_FORMAT}", "version": 1, "lines": [], "new": 1}`,
      ),
    ).toEqual({ lines: [] });
    const file = (lines: unknown): string =>
      JSON.stringify({
        format: "daikin_heat_pump_control.debug_log",
        version: 1,
        lines,
      });
    expect(() => parseLog(file("x"))).toThrow();
    expect(() => parseLog(file([{ ...UART_LINE, bus: "lin" }]))).toThrow();
    expect(() => parseLog(file([{ ...UART_LINE, dir: "up" }]))).toThrow();
    expect(() => parseLog(file([{ ...UART_LINE, time: "now" }]))).toThrow();
    expect(() => parseLog(file([7]))).toThrow();
  });
});

describe("device head", () => {
  it("names the models, the selection, the bridges and the survey", () => {
    const [models, versions, survey] = formatDevice(DEVICE, "en");
    expect(models).toBe(
      "Indoor unit: Rotex HPSU compact V4 · 508 (H/C) DB · 500 l · 141532 · " +
        "Outdoor unit: – · Protocol: auto (detected i) · Master: yes",
    );
    expect(versions).toBe(
      "Integration 2026.11.6 · hpsu-uart (UART): Bridge 2.0.0, ESPHome 2026.11.1",
    );
    expect(survey).toContain("No survey");
    const surveyed = formatDevice(
      {
        master: false,
        survey: {
          at: "2026-11-29T18:00:00+00:00",
          protocol: "i",
          registers: {
            "00": { result: "answer", data: "40 00" },
            "01": { result: "nak" },
            "02": { result: "nak" },
            "03": { result: "none" },
          },
        },
      },
      "de",
    );
    expect(surveyed[0]).toContain("Protokoll: – · Master: nein");
    expect(formatDevice({ master: null }, "en")[0]).toContain("Master: –");
    expect(formatDevice({ indoor_unit: "999999" }, "de")[0]).toContain(
      "Innengerät: 999999 · Außengerät: –",
    );
    expect(surveyed[1]).toBe("Integration –");
    expect(surveyed[2]).toContain("1 Antworten, 2 NAK, 1 ohne Antwort");
    expect(formatDevice(undefined, "en")).toEqual([]);
    expect(
      formatDevice(
        { uart_protocol: "auto", indoor_unit_protocol: "i" },
        "de",
      )[0],
    ).toContain("Protokoll: auto (laut Innengerät i)");
    expect(
      formatDevice(
        { integration: "2026.12.1", rocon_software: "366-02 G" },
        "de",
      )[1],
    ).toBe("Integration 2026.12.1 · Regler 366-02 G");
  });
});

describe("settings", () => {
  it("default to no bus, scrolling along and the newest line first", () => {
    expect(loadSettings()).toEqual({
      can: false,
      uart: false,
      autoScroll: true,
      newestFirst: true,
      names: "name",
    });
  });

  it("ignore broken entries", () => {
    localStorage.setItem(SETTINGS_KEY, "{broken");
    expect(loadSettings().autoScroll).toBe(true);
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ can: "yes", uart: true, names: "label" }),
    );
    expect(loadSettings()).toMatchObject({
      can: false,
      uart: true,
      names: "name",
    });
    localStorage.setItem(SETTINGS_KEY, "null");
    expect(loadSettings().can).toBe(false);
  });

  it("survive a blocked storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(loadSettings(blocked).newestFirst).toBe(true);
    expect(() =>
      saveSettings(
        {
          can: true,
          uart: true,
          autoScroll: true,
          newestFirst: true,
          names: "key",
        },
        blocked,
      ),
    ).not.toThrow();
  });
});

describe("debugger panel", () => {
  it("stops the live log while a recording is loaded", async () => {
    const { element } = await panel(["can", "uart"]);
    await check(element, 0, true);
    await check(element, 1, false);
    root(element)
      .querySelector("daikin-debugger-recordings")!
      .dispatchEvent(
        new CustomEvent("store-loaded", { bubbles: true, composed: true }),
      );
    await element.updateComplete;
    expect(
      checkboxes(element)
        .slice(0, 2)
        .map((box) => box.checked),
    ).toEqual([false, false]);
    root(element)
      .querySelector("daikin-debugger-charts")!
      .dispatchEvent(
        new CustomEvent("store-live", { bubbles: true, composed: true }),
      );
    await element.updateComplete;
    expect(
      checkboxes(element)
        .slice(0, 2)
        .map((box) => box.checked),
    ).toEqual([true, false]);
    // without a recording loaded before, back to live reads both buses
    root(element)
      .querySelector("daikin-debugger-charts")!
      .dispatchEvent(
        new CustomEvent("store-live", { bubbles: true, composed: true }),
      );
    await element.updateComplete;
    expect(
      checkboxes(element)
        .slice(0, 2)
        .map((box) => box.checked),
    ).toEqual([true, true]);
  });

  it("keeps the checkboxes for the next visit", async () => {
    const first = await panel(["can", "uart"]);
    await check(first.element, 0);
    await check(first.element, 2, false);
    await check(first.element, 3, false);
    first.element.remove();

    const { element, hass } = await panel(["can", "uart"]);
    expect(checkboxes(element).map((box) => box.checked)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    // The stored bus is read right away.
    expect(hass.subscriptions[SUBSCRIBE]).toHaveLength(1);
  });

  it("does not read a stored bus that is not set up", async () => {
    saveSettings({
      can: true,
      uart: true,
      autoScroll: true,
      newestFirst: true,
      names: "name",
    });
    const { element, hass } = await panel(["uart"]);
    expect(checkboxes(element)[0]!.checked).toBe(false);
    expect(checkboxes(element)[1]!.checked).toBe(true);
    expect(hass.subscriptions[SUBSCRIBE]).toHaveLength(1);
  });

  it("offers the configured buses and loads the entity names", async () => {
    const { element, hass } = await panel(["can"]);
    const [can, uart] = checkboxes(element);
    expect(can!.disabled).toBe(false);
    expect(uart!.disabled).toBe(true);
    expect(hass.loadBackendTranslation).toHaveBeenCalledWith(
      "entity",
      "daikin_heat_pump_control",
    );
    expect(root(element).querySelector(".empty")).not.toBeNull();
    expect(hass.subscriptions[SUBSCRIBE]).toBeUndefined();
  });

  it("subscribes to the chosen buses and shows the lines", async () => {
    const { element, hass } = await panel(["can", "uart"]);
    await check(element, 0);
    expect(hass.subscriptions[SUBSCRIBE]).toHaveLength(1);
    await send(element, hass, [CAN_LINE]);
    expect(shownLines(element)).toEqual([
      formatLine(CAN_LINE, "en", () => "Max. Ladezeit"),
    ]);
    await check(element, 1);
    expect(hass.subscriptions[SUBSCRIBE]).toHaveLength(2);
    await check(element, 0, false);
    await check(element, 1, false);
    expect(hass.subscriptions[SUBSCRIBE]).toHaveLength(3);
    element.remove();
  });

  it("filters, pauses, clears and keeps the newest lines", async () => {
    const { element, hass } = await panel(["can", "uart"]);
    await check(element, 0);
    await send(element, hass, [CAN_LINE, UART_LINE]);
    const newest = [
      formatLine(UART_LINE, "en"),
      formatLine(CAN_LINE, "en", () => "Max. Ladezeit"),
    ];
    expect(shownLines(element)).toEqual(newest);
    const order =
      root(element).querySelector<HTMLInputElement>(".newest-first")!;
    order.checked = false;
    order.dispatchEvent(new Event("change"));
    await element.updateComplete;
    expect(shownLines(element)).toEqual([...newest].reverse());
    order.checked = true;
    order.dispatchEvent(new Event("change"));
    await element.updateComplete;
    const filter = root(element).querySelector<HTMLInputElement>(".filter")!;
    filter.value = "9c";
    filter.dispatchEvent(new Event("input"));
    await element.updateComplete;
    expect(shownLines(element)).toHaveLength(1);
    filter.value = "";
    filter.dispatchEvent(new Event("input"));
    await element.updateComplete;

    await click(element, ".pause");
    await send(element, hass, [UART_LINE]);
    expect(shownLines(element)).toHaveLength(2);
    expect(root(element).querySelector(".status")!.textContent).toContain(
      "1 new lines",
    );
    await click(element, ".pause");
    expect(shownLines(element)).toHaveLength(3);

    await click(element, ".clear");
    expect(shownLines(element)).toHaveLength(0);
    // live: the data store of the integration is emptied as well
    expect(
      hass.calls.filter(
        (call) => call.type === "daikin_heat_pump_control/debug/store/clear",
      ),
    ).toHaveLength(1);
    await click(element, ".pause");
    await click(element, ".clear");
    await click(element, ".pause");

    const many = Array.from({ length: MAX_LINES + 10 }, (_, index) => ({
      ...UART_LINE,
      esp: index,
    }));
    await send(element, hass, many);
    expect(shownLines(element)).toHaveLength(MAX_LINES);
    // Newest first.
    expect(shownLines(element)[0]).toContain(`[${MAX_LINES + 9}]`);
    expect(shownLines(element).at(-1)).toContain("[10]");
  });

  it("names the values by entity name or key", async () => {
    const { element, hass } = await panel(["can"]);
    await check(element, 0);
    await send(element, hass, [CAN_LINE]);
    expect(shownLines(element)[0]).toContain("| Max. Ladezeit: 60 min");
    const filter = root(element).querySelector<HTMLInputElement>(".filter")!;
    filter.value = "max_dhw";
    filter.dispatchEvent(new Event("input"));
    await element.updateComplete;
    expect(shownLines(element)).toHaveLength(1);

    const names = root(element).querySelector<HTMLSelectElement>(".names")!;
    names.value = "key";
    names.dispatchEvent(new Event("change"));
    await element.updateComplete;
    expect(shownLines(element)[0]).toContain("| max_dhw_loading: 60 min");
    expect(loadSettings().names).toBe("key");
    element.remove();
    const again = await panel(["can"]);
    expect(
      root(again.element).querySelector<HTMLSelectElement>(".names")!.value,
    ).toBe("key");
  });

  it("exports the lines and shows an imported file", async () => {
    let saved: Blob | undefined;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = blob;
      return "blob:debug";
    });
    URL.revokeObjectURL = vi.fn();
    const clicked = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const { element, hass } = await panel(["can"]);
    await check(element, 0);
    await send(element, hass, [CAN_LINE]);
    await click(element, ".export");
    expect(clicked).toHaveBeenCalled();
    expect(parseLog(await saved!.text())).toEqual({ lines: [CAN_LINE] });

    const input =
      root(element).querySelector<HTMLInputElement>(".import-file")!;
    const chooser = vi
      .spyOn(input, "click")
      .mockImplementation(() => undefined);
    await click(element, ".import");
    expect(chooser).toHaveBeenCalled();
    const choose = async (file: File | undefined): Promise<void> => {
      Object.defineProperty(input, "files", {
        value: file ? [file] : [],
        configurable: true,
      });
      input.dispatchEvent(new Event("change"));
      await settle();
      await element.updateComplete;
    };
    await choose(new File([exportLog([UART_LINE], DEVICE)], "old.json"));
    expect(shownLines(element)).toEqual([formatLine(UART_LINE, "en")]);
    expect(root(element).querySelector(".status")!.textContent).toContain(
      "old.json",
    );
    // The live lines go on, the file stays in view until resumed.
    await send(element, hass, [CAN_LINE]);
    expect(shownLines(element)).toHaveLength(1);
    expect(root(element).querySelector(".pause")!.textContent).toContain(
      "Resume",
    );
    await click(element, ".export");
    expect(parseLog(await saved!.text())).toEqual({
      device: DEVICE,
      lines: [UART_LINE],
    });
    const cleared = hass.calls.length;
    await click(element, ".clear");
    expect(shownLines(element)).toHaveLength(0);
    // an imported log is cleared in the page only
    expect(
      hass.calls
        .slice(cleared)
        .some(
          (call) => call.type === "daikin_heat_pump_control/debug/store/clear",
        ),
    ).toBe(false);

    await choose(new File(["no log"], "bad.json"));
    expect(root(element).querySelector(".note")!.textContent).toContain(
      "not a log",
    );
    await choose(undefined);
    await click(element, ".pause");
    expect(shownLines(element)).toEqual([]);
    await send(element, hass, [CAN_LINE]);
    expect(shownLines(element)).toHaveLength(1);
  });

  it("loads an imported log into the data store as well", async () => {
    const { element, hass } = await panel(["can", "uart"]);
    await check(element, 0, true);
    const uploads: { path: string; body: Blob }[] = [];
    let status = 200;
    hass.fetchWithAuth = (path: string, init?: RequestInit) => {
      uploads.push({ path, body: init!.body as Blob });
      return Promise.resolve(
        new Response(status === 200 ? "{}" : "no_lines", { status }),
      );
    };
    const input =
      root(element).querySelector<HTMLInputElement>(".import-file")!;
    const choose = async (file: File): Promise<void> => {
      Object.defineProperty(input, "files", {
        value: [file],
        configurable: true,
      });
      input.dispatchEvent(new Event("change"));
      for (let i = 0; i < 5; i++) await settle();
      await element.updateComplete;
    };
    await choose(new File([exportLog([UART_LINE], DEVICE)], "my log.json"));
    expect(uploads[0]!.path).toBe(
      "/api/daikin_heat_pump_control/debug/import?name=my%20log.json",
    );
    // compressed on the way
    const head = new Uint8Array(
      await uploads[0]!.body.slice(0, 2).arrayBuffer(),
    );
    expect([...head]).toEqual([0x1f, 0x8b]);
    // like a loaded recording: the live log stops
    expect(
      checkboxes(element)
        .slice(0, 2)
        .map((box) => box.checked),
    ).toEqual([false, false]);

    // resuming leaves the imported log: the store goes back to live
    await click(element, ".pause");
    expect(
      hass.calls.some(
        (call) => call.type === "daikin_heat_pump_control/debug/store/clear",
      ),
    ).toBe(true);
    expect(
      checkboxes(element)
        .slice(0, 2)
        .map((box) => box.checked),
    ).toEqual([true, false]);

    status = 400;
    await choose(new File([exportLog([UART_LINE], DEVICE)], "x.json"));
    expect(root(element).querySelector(".note")!.textContent).toContain(
      "no_lines",
    );
    hass.fetchWithAuth = () => Promise.reject(new Error("offline"));
    await choose(new File([exportLog([UART_LINE], DEVICE)], "x.json"));
    expect(root(element).querySelector(".note")!.textContent).toContain(
      "failed",
    );
  });

  it("keeps compressed files as they are for the upload", async () => {
    const packed = new Blob([new Uint8Array([0x1f, 0x8b, 1, 2])]);
    expect(await gzipped(packed)).toBe(packed);
  });

  it("puts the head only into the copy, not into the list", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    const { element } = await panel(["uart"], DEVICE);
    expect(root(element).querySelector(".list")!.textContent).not.toContain(
      "Indoor unit",
    );
    await click(element, ".copy");
    expect(writeText).toHaveBeenCalledWith(
      formatDevice(DEVICE, "en").join("\n"),
    );
    vi.unstubAllGlobals();
  });

  it("shows the CAN send section only in a development build with CAN", async () => {
    const sendSection = (element: DaikinDebuggerPanel) =>
      root(element).querySelector("daikin-debugger-can-send");
    expect(sendSection((await panel(["can"])).element)).toBeNull();
    document.body.replaceChildren();
    expect(
      sendSection((await panel(["uart"], DEVICE, true)).element),
    ).toBeNull();
    document.body.replaceChildren();
    expect(
      sendSection((await panel(["can"], DEVICE, true)).element),
    ).not.toBeNull();
  });

  it("reads the device head again when a recording ends", async () => {
    const { element, hass } = await panel(["uart"], DEVICE);
    const info = () =>
      hass.calls.filter(
        (call) => call.type === "daikin_heat_pump_control/debug/info",
      ).length;
    expect(info()).toBe(1);
    root(element)
      .querySelector("daikin-debugger-recordings")!
      .dispatchEvent(new CustomEvent("recording-finished"));
    await settle();
    expect(info()).toBe(2);
  });

  it("copies the shown lines", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    const { element, hass } = await panel(["uart"]);
    await check(element, 1);
    await send(element, hass, [UART_LINE]);
    await send(element, hass, [{ ...UART_LINE, esp: 2000 }]);
    await click(element, ".copy");
    expect(writeText).toHaveBeenCalledWith(
      [
        formatLine({ ...UART_LINE, esp: 2000 }, "en"),
        formatLine(UART_LINE, "en"),
      ].join("\n"),
    );
    expect(root(element).querySelector(".copy")!.textContent).toContain(
      "Copied",
    );

    writeText.mockImplementation(() => Promise.reject(new Error("denied")));
    await click(element, ".copy");
    expect(root(element).querySelector(".copy")!.textContent).toContain("Copy");
    vi.unstubAllGlobals();
  });

  it("keeps the subscription across a reconnect and scrolls along", async () => {
    const { element, hass } = await panel(["can"]);
    await check(element, 0);
    const autoscroll =
      root(element).querySelector<HTMLInputElement>(".autoscroll")!;
    autoscroll.checked = false;
    autoscroll.dispatchEvent(new Event("change"));
    await element.updateComplete;
    element.remove();
    document.body.appendChild(element);
    await settle();
    expect(hass.subscriptions[SUBSCRIBE]).toHaveLength(2);
  });

  it("tells when the integration is not loaded", async () => {
    const { element } = await panel(new Error("not_loaded"));
    expect(root(element).querySelector(".note")).not.toBeNull();
    expect(checkboxes(element)[0]!.disabled).toBe(true);
  });
});
