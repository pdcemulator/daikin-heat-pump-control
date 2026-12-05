import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/main";
import {
  CHARTS_KEY,
  REFRESH_MS,
  buildHistory,
  chartEntityId,
  historyStates,
  loadHaCharts,
  loadSelection,
  type DaikinDebuggerCharts,
  type ValueTexts,
} from "../src/charts";
import {
  recordingTime,
  spanText,
  viewRange,
  type StoreState,
  type StoreValue,
} from "../src/store";
import { mockHass, settle } from "./helpers";

const GET = "daikin_heat_pump_control/debug/series/get";

const TV: StoreValue = {
  id: "can.tv",
  bus: "can",
  key: "tv",
  name: "component.daikin_heat_pump_control.entity.sensor.tv.name",
  kind: "number",
  unit: "°C",
};
const TV_UART: StoreValue = { ...TV, id: "uart.tv", bus: "uart" };
const PRESSURE: StoreValue = {
  id: "uart.refrigerant_pressure",
  bus: "uart",
  key: "refrigerant_pressure",
  name: "",
  kind: "number",
  unit: "bar",
};
const PUMP: StoreValue = {
  id: "can.status_kesselpumpe",
  bus: "can",
  key: "status_kesselpumpe",
  name: "component.daikin_heat_pump_control.entity.binary_sensor.status_kesselpumpe.name",
  kind: "binary",
  unit: null,
};
const MODE: StoreValue = {
  id: "can.mode_of_operating",
  bus: "can",
  key: "mode_of_operating",
  name: "component.daikin_heat_pump_control.entity.sensor.mode_of_operating.name",
  kind: "text",
  unit: null,
};

const TEXTS: ValueTexts = {
  label: (value) => `${value.key} (${value.bus.toUpperCase()})`,
  state: (_value, state) => `«${state}»`,
  unknown: "?",
};

const SERIES = {
  "can.tv": [
    [1000, 30],
    [2000, null],
    [3000, 31.5],
  ],
  "uart.tv": [[1000, 30.2]],
  "uart.refrigerant_pressure": [[1000, 18]],
  "can.status_kesselpumpe": [
    [1000, "on"],
    [2000, "off"],
  ],
  "can.mode_of_operating": [
    [1000, "heating"],
    [2000, null],
    [3000, "defrosting"],
  ],
} as Record<string, [number, number | string | null][]>;

afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
});

describe("charts", () => {
  it("names the elements it could not load", async () => {
    expect(await loadHaCharts(10, {})).toEqual(["state-history-charts"]);
  });

  it("loads the charts through the card helpers", async () => {
    const created: string[] = [];
    const scope = {
      loadCardHelpers: () =>
        Promise.resolve({
          createCardElement: (config: Record<string, unknown>) => {
            created.push(config.type as string);
            if (!customElements.get("state-history-charts"))
              customElements.define(
                "state-history-charts",
                class extends HTMLElement {},
              );
            return document.createElement("div");
          },
        }),
    };
    expect(await loadHaCharts(100, scope)).toEqual([]);
    expect(created).toEqual(["history-graph"]);
    // once there, nothing is created again
    expect(await loadHaCharts(100, scope)).toEqual([]);
    expect(created).toHaveLength(1);
  });

  it("builds the history: lines per unit, time lines in order", () => {
    const history = buildHistory(
      [MODE, TV, PUMP, PRESSURE, TV_UART],
      SERIES,
      TEXTS,
    );
    expect(history.line.map((chart) => chart.unit)).toEqual(["°C", "bar"]);
    expect(history.line[0]!.data.map((entity) => entity.name)).toEqual([
      "tv (CAN)",
      "tv (UART)",
    ]);
    expect(history.line[0]!.data[0]!.states).toEqual([
      { state: "30", last_changed: 1000 },
      { state: "unknown", last_changed: 2000 },
      { state: "31.5", last_changed: 3000 },
    ]);
    expect(history.timeline.map((entity) => entity.entity_id)).toEqual([
      "sensor.daikin_log_can_mode_of_operating",
      "binary_sensor.daikin_log_can_status_kesselpumpe",
    ]);
    expect(history.timeline[0]!.data).toEqual([
      { state: "heating", state_localize: "«heating»", last_changed: 1000 },
      { state: "unknown", state_localize: "?", last_changed: 2000 },
      {
        state: "defrosting",
        state_localize: "«defrosting»",
        last_changed: 3000,
      },
    ]);
    // a value without points is left out
    expect(buildHistory([TV], {}, TEXTS)).toEqual({ line: [], timeline: [] });
    expect(chartEntityId({ ...TV, key: "4_way_valve" })).toBe(
      "sensor.daikin_log_can_4_way_valve",
    );
  });

  it("gives the values of a history states for the charts", () => {
    const states = historyStates(buildHistory([TV, PUMP, MODE], SERIES, TEXTS));
    expect(states["sensor.daikin_log_can_tv"]?.attributes).toMatchObject({
      unit_of_measurement: "°C",
      state_class: "measurement",
    });
    expect(
      states["binary_sensor.daikin_log_can_status_kesselpumpe"]?.state,
    ).toBe("off");
    expect(
      states["sensor.daikin_log_can_mode_of_operating"]?.attributes,
    ).toMatchObject({
      device_class: "enum",
      options: ["heating", "defrosting"],
    });
  });

  it("keeps the chosen values in the browser", () => {
    expect(loadSelection()).toEqual([]);
    localStorage.setItem(CHARTS_KEY, "{broken");
    expect(loadSelection()).toEqual([]);
    localStorage.setItem(
      CHARTS_KEY,
      JSON.stringify({ selected: ["can.tv", 3] }),
    );
    expect(loadSelection()).toEqual(["can.tv"]);
  });

  it("works out the time span of the views", () => {
    const store = { first: 1000, last: 9000 } as StoreState;
    expect(viewRange(store, undefined, undefined)).toEqual({
      start: 1000,
      end: 9000,
      following: true,
    });
    expect(viewRange(store, 2000, undefined)).toEqual({
      start: 7000,
      end: 9000,
      following: true,
    });
    expect(viewRange(store, 2000, 5000)).toEqual({
      start: 3000,
      end: 5000,
      following: false,
    });
    expect(viewRange(store, 20000, 99999).start).toBe(1000);
    expect(viewRange(undefined, undefined, undefined, 42)).toEqual({
      start: 42,
      end: 42,
      following: true,
    });
    expect(recordingTime("20261201T171915Z")?.toISOString()).toBe(
      "2026-12-01T17:19:15.000Z",
    );
    expect(recordingTime("x")).toBeUndefined();
    expect(spanText(300000)).toBe("5 min");
    expect(spanText(7200000)).toBe("2 h");
  });
});

describe("charts tab", () => {
  const STORE: StoreState = {
    source: "live",
    first: 1000,
    last: 3000,
    lines: 10,
    values: [MODE, PUMP, TV, TV_UART],
  };
  const FOLLOWING = { start: 1000, end: 3000, following: true };

  async function tab(
    answers: Record<string, unknown> = {},
    selected: string[] = [],
    store: StoreState | null = STORE,
  ) {
    if (!customElements.get("state-history-charts"))
      customElements.define(
        "state-history-charts",
        class extends HTMLElement {},
      );
    localStorage.setItem(CHARTS_KEY, JSON.stringify({ selected }));
    const hass = mockHass([], {
      [GET]: (message: Record<string, unknown>) => ({
        start:
          (message.start as number | undefined) ??
          (message.span ? 3000 - (message.span as number) : 1000),
        end: (message.end as number | undefined) ?? 3000,
        first: 1000,
        last: 3000,
        series: Object.fromEntries(
          (message.ids as string[]).map((id) => [id, SERIES[id] ?? []]),
        ),
      }),
      ...answers,
    });
    hass.localize = (key: string) =>
      ({
        [TV.name]: "Vorlauf",
        [`${MODE.name.slice(0, -5)}.state.heating`]: "Heizen",
        "component.binary_sensor.entity_component._.state.on": "An",
      })[key] ?? "";
    const element = document.createElement(
      "daikin-debugger-charts",
    ) as DaikinDebuggerCharts;
    element.hass = hass;
    element.store = store ?? undefined;
    element.range = FOLLOWING;
    document.body.appendChild(element);
    await settle();
    await element.updateComplete;
    await settle();
    await element.updateComplete;
    return { element, hass };
  }

  const root = (element: DaikinDebuggerCharts) => element.shadowRoot!;
  const gets = (hass: ReturnType<typeof mockHass>) =>
    hass.calls.filter((call) => call.type === GET);

  async function update(element: DaikinDebuggerCharts) {
    await element.updateComplete;
    await settle();
    await element.updateComplete;
  }

  it("lists the values of the shown buses and draws the chosen ones", async () => {
    const { element, hass } = await tab({}, ["can.tv", "gone"]);
    const labels = () =>
      [...root(element).querySelectorAll(".value")].map((label) =>
        label.textContent?.trim(),
      );
    expect(labels()).toEqual([
      "mode_of_operating (CAN)",
      "status_kesselpumpe (CAN)",
      "Vorlauf (CAN)",
      "Vorlauf (UART)",
    ]);
    expect(gets(hass).at(-1)).toMatchObject({ ids: ["can.tv"] });
    expect(gets(hass).at(-1)).not.toHaveProperty("start");
    expect(gets(hass).at(-1)).not.toHaveProperty("span");
    const chart = root(element).querySelector("state-history-charts") as
      (HTMLElement & { historyData?: { line: unknown[] } }) | null;
    expect(chart?.historyData?.line).toHaveLength(1);

    // choose the mode: a time line with the translated state
    const boxes =
      root(element).querySelectorAll<HTMLInputElement>(".value input");
    boxes[0]!.checked = true;
    boxes[0]!.dispatchEvent(new Event("change"));
    await update(element);
    expect(loadSelection()).toEqual([
      "can.tv",
      "gone",
      "can.mode_of_operating",
    ]);
    const history = (
      root(element).querySelector("state-history-charts") as HTMLElement & {
        historyData: { timeline: { data: { state_localize: string }[] }[] };
      }
    ).historyData;
    expect(history.timeline[0]!.data[0]!.state_localize).toBe("Heizen");

    // only the shown buses
    element.buses = ["uart"];
    await update(element);
    expect(labels()).toEqual(["Vorlauf (UART)"]);
    expect(root(element).querySelector(".muted")?.textContent).toContain(
      "0 of 1",
    );
    element.buses = ["can", "uart"];
    await update(element);

    // the filter narrows the list
    const filter = root(element).querySelector<HTMLInputElement>(".filter")!;
    filter.value = "uart";
    filter.dispatchEvent(new Event("input"));
    await element.updateComplete;
    expect(labels()).toHaveLength(1);

    // keys instead of names
    element.names = "key";
    await update(element);
    expect(labels()[0]).toBe("tv (UART)");

    // clearing the selection
    root(element).querySelector<HTMLButtonElement>(".none")!.click();
    await update(element);
    expect(root(element).querySelector("state-history-charts")).toBeNull();
    expect(loadSelection()).toEqual([]);
  });

  it("asks the time span of the page", async () => {
    const { element, hass } = await tab({}, ["can.tv"]);
    element.range = { start: 2000, end: 3000, following: true };
    await update(element);
    expect(gets(hass).at(-1)).toMatchObject({ span: 1000 });
    element.range = { start: 1500, end: 2500, following: false };
    await update(element);
    expect(gets(hass).at(-1)).toMatchObject({ start: 1500, end: 2500 });
    const count = gets(hass).length;
    // the same fixed span is not asked again
    element.store = { ...STORE, lines: 11 };
    await update(element);
    expect(gets(hass)).toHaveLength(count);
  });

  it("asks again every 10 s while the span follows the store", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(100000);
    try {
      const { element, hass } = await tab({}, ["can.tv"]);
      const count = gets(hass).length;
      element.store = { ...STORE, lines: 11 };
      await update(element);
      expect(gets(hass)).toHaveLength(count);
      now.mockReturnValue(100000 + REFRESH_MS);
      element.store = { ...STORE, lines: 12 };
      await update(element);
      expect(gets(hass)).toHaveLength(count + 1);
    } finally {
      now.mockRestore();
    }
  });

  it("answers the charts' requests for the states", async () => {
    const { element } = await tab({}, ["can.tv"]);
    const chart = root(element).querySelector("state-history-charts")!;
    const answers: unknown[] = [];
    chart.dispatchEvent(
      Object.assign(
        new Event("context-request", { bubbles: true, composed: true }),
        {
          context: "states",
          subscribe: true,
          callback: (value: unknown) => answers.push(value),
        },
      ),
    );
    expect(answers).toHaveLength(1);
    expect(
      (answers[0] as Record<string, unknown>)["sensor.daikin_log_can_tv"],
    ).toBeDefined();
    const boxes =
      root(element).querySelectorAll<HTMLInputElement>(".value input");
    boxes[1]!.checked = true;
    boxes[1]!.dispatchEvent(new Event("change"));
    await update(element);
    expect(answers.length).toBeGreaterThan(1);
    chart.dispatchEvent(
      Object.assign(
        new Event("context-request", { bubbles: true, composed: true }),
        { context: "hassConfig", callback: () => answers.push("config") },
      ),
    );
    expect(answers).not.toContain("config");
  });

  it("tells an empty store, no store yet and errors", async () => {
    let { element } = await tab({}, [], { ...STORE, values: [] });
    expect(root(element).textContent).toContain("No values");
    element.remove();
    ({ element } = await tab({}, [], null));
    expect(root(element).textContent).toContain("Loading");
    element.remove();
    ({ element } = await tab({}, []));
    expect(root(element).textContent).toContain("Choose values");
    element.remove();
    ({ element } = await tab({ [GET]: { code: "boom" } }, ["can.tv"]));
    expect(root(element).textContent).toContain("could not be loaded");
  });
});
