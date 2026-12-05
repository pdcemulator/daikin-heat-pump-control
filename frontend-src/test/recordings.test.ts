import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/main";
import { readFile } from "../src/debugger";
import {
  RECORDINGS_KEY,
  formatDateTime,
  formatElapsed,
  formatMinutes,
  formatSize,
  formatSpan,
  loadSection,
  type DaikinDebuggerRecordings,
  type RecordingItem,
  type RecordingState,
} from "../src/recordings";
import { mockHass, settle, type MockHass } from "./helpers";

const SUBSCRIBE = "daikin_heat_pump_control/debug/recordings/subscribe";
const START = "2026-11-30T10:00:00+00:00";

const ITEM: RecordingItem = {
  id: "20261130T100000Z",
  started: START,
  ends: "2026-11-30T11:00:00+00:00",
  minutes: 60,
  buses: ["can", "uart"],
  lines: 1234,
  ended: "2026-11-30T10:30:05+00:00",
  reason: "stopped",
  size: 2 * 1024 * 1024,
};

const IDLE: RecordingState = { active: null, recordings: [ITEM], max: 20 };
const RUNNING: RecordingState = {
  active: {
    id: "20261130T120000Z",
    started: new Date(Date.now() - 3_723_000).toISOString(),
    ends: "2026-11-30T17:00:00+00:00",
    minutes: 300,
    lines: 42,
    survey: { progress: 3, total: 256 },
  },
  recordings: [],
  max: 20,
};

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
  vi.restoreAllMocks();
});

async function section(
  answers: Record<string, unknown> = {},
): Promise<{ element: DaikinDebuggerRecordings; hass: MockHass }> {
  const hass = mockHass([], answers);
  const element = document.createElement("daikin-debugger-recordings");
  element.hass = hass;
  document.body.appendChild(element);
  await settle();
  await element.updateComplete;
  return { element, hass };
}

const root = (element: DaikinDebuggerRecordings): ShadowRoot =>
  element.shadowRoot!;

async function click(
  element: DaikinDebuggerRecordings,
  selector: string,
): Promise<void> {
  root(element).querySelector<HTMLElement>(selector)!.click();
  await settle();
  await element.updateComplete;
}

async function push(
  element: DaikinDebuggerRecordings,
  hass: MockHass,
  state: RecordingState,
): Promise<void> {
  const callbacks = hass.subscriptions[SUBSCRIBE]!;
  callbacks[callbacks.length - 1]!(state);
  await element.updateComplete;
}

const text = (element: DaikinDebuggerRecordings, selector: string): string =>
  root(element).querySelector(selector)?.textContent?.replace(/\s+/g, " ") ??
  "";

describe("formatting", () => {
  it("formats durations and sizes", () => {
    expect(formatElapsed(3_723_000)).toBe("01:02:03");
    expect(formatElapsed(-5)).toBe("00:00:00");
    const local = new Date(2026, 11, 1, 15, 56, 47).toISOString();
    expect(formatDateTime(local, "de")).toBe("01.12.2026 15:56:47");
    expect(formatDateTime(local, "en")).toBe("12/01/2026 03:56:47 PM");
    expect(formatMinutes(30)).toBe("30 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatSize(null)).toBe("–");
    expect(formatSize(2048)).toBe("2 kB");
    expect(formatSize(3 * 1024 * 1024)).toBe("3.0 MB");
    expect(formatSpan(35)).toBe("35 min");
    expect(formatSpan(120)).toBe("2 h");
    expect(formatSpan(130)).toBe("2 h 10 min");
  });

  it("reads stored section settings", () => {
    expect(loadSection()).toEqual({ open: false, minutes: "complete" });
    localStorage.setItem(
      RECORDINGS_KEY,
      JSON.stringify({ open: true, minutes: 10 }),
    );
    expect(loadSection()).toEqual({ open: true, minutes: 10 });
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify({ minutes: 3 }));
    expect(loadSection().minutes).toBe("complete");
    localStorage.setItem(RECORDINGS_KEY, "{broken");
    expect(loadSection().open).toBe(false);
    localStorage.setItem(RECORDINGS_KEY, "null");
    expect(loadSection().open).toBe(false);
  });

  it("reads compressed log files", async () => {
    const plain = new File(['{"a":1}'], "log.json");
    expect(await readFile(plain)).toBe('{"a":1}');
    const stream = new Blob(['{"b":2}'])
      .stream()
      .pipeThrough(new CompressionStream("gzip"));
    const packed = new File([await new Response(stream).blob()], "log.json.gz");
    expect(await readFile(packed)).toBe('{"b":2}');
  });
});

describe("recordings section", () => {
  it("is closed by default and keeps its state", async () => {
    const { element, hass } = await section();
    expect(root(element).querySelector("fieldset")).toBeNull();
    expect(hass.subscriptions[SUBSCRIBE]).toHaveLength(1);
    await click(element, ".section");
    expect(root(element).querySelector("fieldset")).not.toBeNull();
    expect(loadSection().open).toBe(true);
    element.remove();
    const again = await section();
    expect(root(again.element).querySelector("fieldset")).not.toBeNull();
  });

  it("starts a recording with the chosen duration and lists the finished ones", async () => {
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify({ open: true }));
    const { element, hass } = await section();
    await push(element, hass, IDLE);
    expect(root(element).querySelector("tr.active")).toBeNull();
    expect(text(element, ".list-title")).toContain("Recordings (1/20)");
    const row = text(element, "tbody tr");
    expect(row).toContain("00:30:05");
    expect(row).toContain("1,234");
    expect(row).toContain("2.0 MB");
    expect(row).toContain("cancelled");
    expect(text(element, "td.contents")).toBe("–");

    const minutes = root(element).querySelector<HTMLSelectElement>(".minutes")!;
    expect(
      [...minutes.options].map((option) => option.textContent?.trim()),
    ).toEqual([
      "1 min",
      "10 min",
      "30 min",
      "1 h",
      "2 h",
      "5 h",
      "Heating + DHW + defrost (max. 24 h)",
    ]);
    minutes.value = "1";
    minutes.dispatchEvent(new Event("change"));
    await click(element, "button.start");
    expect(hass.calls.at(-1)).toEqual({
      type: "daikin_heat_pump_control/debug/recording/start",
      minutes: 1,
    });
    expect(loadSection().minutes).toBe(1);
  });

  it("shows the contents and the reason of finished recordings", async () => {
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify({ open: true }));
    const { element, hass } = await section();
    const contents = {
      heating_minutes: 130,
      hot_water: 1,
      hot_water_minutes: 35,
      defrost: 2,
      defrost_minutes: 9,
    };
    await push(element, hass, {
      ...IDLE,
      recordings: [
        { ...ITEM, reason: "done", contents, master: true },
        { ...ITEM, id: "b", reason: "done", until_complete: true },
        { ...ITEM, id: "c", reason: "complete", until_complete: true },
        { ...ITEM, id: "d", reason: "restart" },
        { ...ITEM, id: "e", reason: "interrupted" },
      ],
    });
    const rows = [...root(element).querySelectorAll("tbody tr")].map(
      (row) => row.textContent?.replace(/\s+/g, " ") ?? "",
    );
    expect(rows[0]).toContain("complete");
    expect(text(element, "td.contents")).toBe(
      "Heating 2 h 10 min · DHW 1× (35 min) · Defrost 2× (9 min)",
    );
    expect(text(element, "tbody td.master")).toBe("yes");
    expect(rows[1]).toContain("incomplete after 24 h");
    expect(rows[2]).toContain("goals reached");
    expect(rows[3]).toContain("interrupted");
    expect(rows[4]).toContain("interrupted");
  });

  it("shows a running recording and stops it", async () => {
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify({ open: true }));
    const { element, hass } = await section();
    await push(element, hass, RUNNING);
    expect(text(element, ".section")).toMatch(/● 01:02:0\d/);
    expect(root(element).querySelector(".status")).toBeNull();
    expect(text(element, ".list-title")).toContain("Recordings (1/20)");
    const row = text(element, "tbody tr.active");
    expect(row).toMatch(/01:02:0\d/);
    expect(row).toContain("42");
    expect(row).toContain("running until");
    expect(row).toContain("Survey of the UART registers 3/256");
    expect(row).not.toContain("extra registers");
    expect(text(element, "tr.active td.contents").trim()).toBe("–");
    await push(element, hass, {
      ...RUNNING,
      active: {
        ...RUNNING.active!,
        contents: {
          heating_minutes: 40,
          hot_water: 1,
          hot_water_minutes: 20,
          defrost: 0,
          defrost_minutes: 0,
        },
      },
    });
    expect(text(element, "tr.active td.contents").trim()).toBe(
      "Heating 40 min · DHW 1× (20 min) · Defrost 0× (0 min)",
    );
    await push(element, hass, {
      ...RUNNING,
      active: {
        ...RUNNING.active!,
        survey: null,
        extra: { registers: ["62", "63"], interval_s: 60 },
      },
    });
    expect(text(element, "tr.active td.state")).toContain(
      "+ 2 extra registers (1/min)",
    );
    expect(
      root(element).querySelector<HTMLSelectElement>(".minutes")!.disabled,
    ).toBe(true);
    expect(root(element).querySelector(".warning")).toBeNull();
    expect(
      root(element).querySelector<HTMLButtonElement>("button.start")!.disabled,
    ).toBe(true);
    expect(text(element, "tr.active td.master")).toContain("–");
    await push(element, hass, {
      ...RUNNING,
      active: { ...RUNNING.active!, master: false },
    });
    expect(text(element, "tr.active td.master")).toContain("no");
    expect(
      root(element).querySelector("th[title]")!.getAttribute("title"),
    ).toContain("not the master");
    expect(root(element).querySelector(".empty")).toBeNull();
    await click(element, "tr.active .stop");
    expect(hass.calls.at(-1)).toEqual({
      type: "daikin_heat_pump_control/debug/recording/stop",
    });
  });

  it("downloads and deletes a recording", async () => {
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify({ open: true }));
    const clicked = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const { element, hass } = await section({
      "auth/sign_path": { path: "/api/x?authSig=1" },
    });
    await push(element, hass, IDLE);
    await click(element, ".download");
    expect(hass.calls.at(-1)).toEqual({
      type: "auth/sign_path",
      path: "/api/daikin_heat_pump_control/recordings/20261130T100000Z",
    });
    expect(clicked).toHaveBeenCalled();

    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    await click(element, ".delete");
    expect(hass.calls.at(-1)!.type).toBe("auth/sign_path");
    confirm.mockReturnValue(true);
    await click(element, ".delete");
    expect(hass.calls.at(-1)).toEqual({
      type: "daikin_heat_pump_control/debug/recording/delete",
      recording_id: "20261130T100000Z",
    });
    vi.unstubAllGlobals();
  });

  it("loads a recording into the charts", async () => {
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify({ open: true }));
    const { element, hass } = await section({
      "daikin_heat_pump_control/debug/store/load": null,
    });
    await push(element, hass, IDLE);
    const loaded: string[] = [];
    element.addEventListener("store-loaded", () => loaded.push("loaded"));
    await click(element, ".load");
    expect(hass.calls.at(-1)).toEqual({
      type: "daikin_heat_pump_control/debug/store/load",
      recording_id: "20261130T100000Z",
    });
    expect(loaded).toEqual(["loaded"]);
    hass.callWS = () => Promise.reject({ code: "not_found" });
    await click(element, ".load");
    expect(text(element, ".error")).toContain("Loading failed");
    expect(loaded).toEqual(["loaded"]);
  });

  it("tells why something did not work", async () => {
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify({ open: true }));
    const { element, hass } = await section({
      "daikin_heat_pump_control/debug/recording/start": { code: "too_many" },
      "auth/sign_path": new Error("no"),
    });
    await push(element, hass, IDLE);
    await click(element, "button.start");
    expect(text(element, ".error")).toContain("Too many recordings");
    await click(element, ".download");
    expect(text(element, ".error")).toContain("did not work");
    hass.callWS = () => Promise.reject({});
    await click(element, "button.start");
    expect(text(element, ".error")).toContain("did not work");
  });

  it("starts a recording until complete and shows its goals", async () => {
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify({ open: true }));
    const { element, hass } = await section();
    const minutes = root(element).querySelector<HTMLSelectElement>(".minutes")!;
    minutes.value = "complete";
    minutes.dispatchEvent(new Event("change"));
    await click(element, "button.start");
    expect(hass.calls.at(-1)).toEqual({
      type: "daikin_heat_pump_control/debug/recording/start",
      minutes: "complete",
    });
    expect(loadSection().minutes).toBe("complete");
    await push(element, hass, {
      ...RUNNING,
      active: {
        ...RUNNING.active!,
        until_complete: true,
        goals: {
          hot_water: "done",
          heating: "running",
          heating_minutes: 12,
          defrost: "not_needed",
          outdoor: 9,
          complete: false,
        },
      },
    });
    const goals = [...root(element).querySelectorAll(".goal")].map((goal) =>
      goal.textContent?.replace(/\s+/g, " ").trim(),
    );
    expect(goals).toEqual([
      "✔ Hot water run",
      "● 30 min heating (12 min)",
      "– Defrost (not needed, ≥ 7 °C)",
    ]);
    await push(element, hass, {
      ...RUNNING,
      active: {
        ...RUNNING.active!,
        goals: {
          hot_water: "done",
          heating: "done",
          heating_minutes: 30,
          defrost: "open",
          outdoor: 2,
          complete: true,
        },
      },
    });
    expect(text(element, ".goals")).toContain("◻ Defrost");
    expect(text(element, ".goals")).toContain("✔ 30 min heating");
    expect(text(element, ".goals")).toContain("complete – ends in 20 min");
  });

  it("tells when a recording has finished", async () => {
    const { element, hass } = await section();
    const finished = vi.fn();
    element.addEventListener("recording-finished", finished);
    await push(element, hass, IDLE);
    await push(element, hass, RUNNING);
    expect(finished).not.toHaveBeenCalled();
    await push(element, hass, IDLE);
    expect(finished).toHaveBeenCalledTimes(1);
  });

  it("subscribes again after a reconnect and keeps the time running", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const { element, hass } = await section();
    await push(element, hass, RUNNING);
    const before = text(element, ".section");
    vi.advanceTimersByTime(2000);
    await element.updateComplete;
    expect(text(element, ".section")).not.toBe(before);
    element.remove();
    document.body.appendChild(element);
    await element.updateComplete;
    expect(hass.subscriptions[SUBSCRIBE]).toHaveLength(2);
    vi.useRealTimers();
  });
});
