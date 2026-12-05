import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/main";
import {
  CHARTS_KEY,
  DaikinDebuggerCharts,
  buildHistory,
  chartEntityId,
  historyStates,
  loadCharts,
  loadHaCharts,
  type StoreKeys,
  type StoreValue,
  type ValueTexts,
} from "../src/charts";
import { mockHass, settle } from "./helpers";

const KEYS = "daikin_heat_pump_control/debug/series/keys";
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
    expect(await loadHaCharts(10, {})).toEqual([
      "state-history-charts",
      "ha-date-range-picker",
    ]);
  });

  it("loads the charts through the card helpers", async () => {
    const created: string[] = [];
    const scope = {
      loadCardHelpers: () =>
        Promise.resolve({
          createCardElement: (config: Record<string, unknown>) => {
            created.push(config.type as string);
            for (const name of ["state-history-charts", "ha-date-range-picker"])
              if (!customElements.get(name))
                customElements.define(name, class extends HTMLElement {});
            return document.createElement("div");
          },
        }),
    };
    expect(await loadHaCharts(100, scope)).toEqual([]);
    expect(created).toEqual(["history-graph", "energy-date-selection"]);
    // once there, nothing is created again
    expect(await loadHaCharts(100, scope)).toEqual([]);
    expect(created).toHaveLength(2);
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

  it("keeps its settings in the browser", () => {
    expect(loadCharts()).toEqual({ open: false, selected: [] });
    localStorage.setItem(CHARTS_KEY, "{broken");
    expect(loadCharts()).toEqual({ open: false, selected: [] });
    localStorage.setItem(
      CHARTS_KEY,
      JSON.stringify({ open: true, selected: ["can.tv", 3] }),
    );
    expect(loadCharts()).toEqual({ open: true, selected: ["can.tv"] });
  });
});

describe("charts section", () => {
  const STORE: StoreKeys = {
    source: "live",
    first: 1000,
    last: 3000,
    lines: 10,
    values: [MODE, PUMP, TV, TV_UART],
  };

  async function section(
    answers: Record<string, unknown> = {},
    selected: string[] = [],
    keysError?: string,
  ) {
    for (const name of ["state-history-charts", "ha-date-range-picker"])
      if (!customElements.get(name))
        customElements.define(name, class extends HTMLElement {});
    localStorage.setItem(CHARTS_KEY, JSON.stringify({ open: true, selected }));
    const hass = mockHass([], {
      [GET]: (message: Record<string, unknown>) => ({
        start: 1000,
        end: 3000,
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
    if (keysError)
      hass.connection.subscribeMessage = () =>
        Promise.reject({ code: keysError });
    const element = document.createElement(
      "daikin-debugger-charts",
    ) as DaikinDebuggerCharts;
    element.hass = hass;
    document.body.appendChild(element);
    await settle();
    const send = (keys: StoreKeys) => {
      for (const callback of hass.subscriptions[KEYS] ?? []) callback(keys);
    };
    return { element, hass, send };
  }

  const root = (element: DaikinDebuggerCharts) => element.shadowRoot!;

  it("lists the values of the store and draws the chosen ones", async () => {
    const { element, hass, send } = await section({}, ["can.tv", "gone"]);
    expect(root(element).textContent).toContain("Loading");
    send(STORE);
    await settle();
    await element.updateComplete;
    const labels = [...root(element).querySelectorAll(".value")].map((label) =>
      label.textContent?.trim(),
    );
    expect(labels).toEqual([
      "mode_of_operating (CAN)",
      "status_kesselpumpe (CAN)",
      "Vorlauf (CAN)",
      "Vorlauf (UART)",
    ]);
    const get = hass.calls.filter((call) => call.type === GET);
    expect(get.at(-1)).toMatchObject({ ids: ["can.tv"] });
    expect(get.at(-1)).not.toHaveProperty("start");
    const chart = root(element).querySelector("state-history-charts") as
      (HTMLElement & { historyData?: { line: unknown[] } }) | null;
    expect(chart?.historyData?.line).toHaveLength(1);

    // choose the mode: a time line with the translated state
    const boxes =
      root(element).querySelectorAll<HTMLInputElement>(".value input");
    boxes[0]!.checked = true;
    boxes[0]!.dispatchEvent(new Event("change"));
    await settle();
    await element.updateComplete;
    expect(loadCharts().selected).toEqual([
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

    // the filter narrows the list
    const filter = root(element).querySelector<HTMLInputElement>(".filter")!;
    filter.value = "uart";
    filter.dispatchEvent(new Event("input"));
    await element.updateComplete;
    expect(root(element).querySelectorAll(".value")).toHaveLength(1);

    // keys instead of names
    element.names = "key";
    await element.updateComplete;
    expect(root(element).querySelector(".value")?.textContent?.trim()).toBe(
      "tv (UART)",
    );

    // clearing the selection
    root(element).querySelector<HTMLButtonElement>(".none")!.click();
    await settle();
    await element.updateComplete;
    expect(root(element).querySelector("state-history-charts")).toBeNull();
    expect(loadCharts().selected).toEqual([]);
  });

  it("asks a chosen time span and follows the store again", async () => {
    const { element, hass, send } = await section({}, ["can.tv"]);
    send(STORE);
    await settle();
    await element.updateComplete;
    const picker = root(element).querySelector("ha-date-range-picker")!;
    picker.dispatchEvent(
      new CustomEvent("value-changed", {
        detail: {
          value: { startDate: new Date(1500), endDate: new Date(2500) },
        },
      }),
    );
    await settle();
    expect(hass.calls.filter((call) => call.type === GET).at(-1)).toMatchObject(
      {
        start: 1500,
        end: 2500,
      },
    );
    await element.updateComplete;
    root(element).querySelector<HTMLButtonElement>(".whole")!.click();
    await settle();
    expect(
      hass.calls.filter((call) => call.type === GET).at(-1),
    ).not.toHaveProperty("start");
  });

  it("reloads the values every 10 s while open", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    try {
      const { element, hass, send } = await section({}, ["can.tv"]);
      send(STORE);
      await settle();
      const count = () => hass.calls.filter((call) => call.type === GET).length;
      const before = count();
      vi.advanceTimersByTime(10000);
      await settle();
      expect(count()).toBe(before + 1);
      // closed: no more reloads
      root(element).querySelector<HTMLButtonElement>(".section")!.click();
      vi.advanceTimersByTime(20000);
      await settle();
      expect(count()).toBe(before + 1);
      expect(loadCharts().open).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("answers the charts' requests for the states", async () => {
    const { element, send } = await section({}, ["can.tv"]);
    send(STORE);
    await settle();
    await element.updateComplete;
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
    // a new answer goes to the subscribers
    const boxes =
      root(element).querySelectorAll<HTMLInputElement>(".value input");
    boxes[1]!.checked = true;
    boxes[1]!.dispatchEvent(new Event("change"));
    await settle();
    expect(answers.length).toBeGreaterThan(1);
    // other contexts are left to Home Assistant
    chart.dispatchEvent(
      Object.assign(
        new Event("context-request", { bubbles: true, composed: true }),
        { context: "hassConfig", callback: () => answers.push("config") },
      ),
    );
    expect(answers).not.toContain("config");
  });

  it("tells an empty store, a missing store and errors", async () => {
    let { element, send } = await section();
    send({ ...STORE, values: [] });
    await settle();
    await element.updateComplete;
    expect(root(element).textContent).toContain("No values");
    element.remove();

    ({ element } = await section({}, [], "no_store"));
    await element.updateComplete;
    expect(root(element).textContent).toContain("not available");
    element.remove();

    ({ element, send } = await section({ [GET]: { code: "boom" } }, [
      "can.tv",
    ]));
    send(STORE);
    await settle();
    await element.updateComplete;
    expect(root(element).textContent).toContain("could not be loaded");
  });
});
