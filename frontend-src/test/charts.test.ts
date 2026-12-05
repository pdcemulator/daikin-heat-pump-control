import { describe, expect, it } from "vitest";

import {
  historyStates,
  loadHaCharts,
  sampleHistory,
  type HistoryData,
  DaikinDebuggerCharts,
} from "../src/charts";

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

  it("has test data in the history format", () => {
    const data = sampleHistory(Date.now()) as {
      line: { unit: string; data: { states: unknown[] }[] }[];
      timeline: { data: unknown[] }[];
    };
    expect(data.line.map((unit) => unit.unit)).toEqual(["°C", "bar"]);
    expect(data.line[0]!.data[0]!.states.length).toBeGreaterThan(10);
    expect(data.timeline).toHaveLength(2);
  });

  it("gives the values of a history states for the charts", () => {
    const states = historyStates(
      sampleHistory(Date.now()) as unknown as HistoryData,
    );
    expect(states["sensor.daikin_log_can_tv"]?.attributes).toMatchObject({
      unit_of_measurement: "°C",
      state_class: "measurement",
    });
    expect(
      states["binary_sensor.daikin_log_can_status_kompressor"]?.state,
    ).toBe("on");
    expect(
      states["sensor.daikin_log_can_mode_of_operating"]?.attributes,
    ).toMatchObject({
      device_class: "enum",
      options: ["heating", "defrosting", "hot_water"],
    });
  });

  it("answers the charts' requests for the states", async () => {
    for (const name of ["state-history-charts", "ha-date-range-picker"])
      if (!customElements.get(name))
        customElements.define(name, class extends HTMLElement {});
    if (!customElements.get("daikin-debugger-charts"))
      customElements.define("daikin-debugger-charts", DaikinDebuggerCharts);
    const element = document.createElement(
      "daikin-debugger-charts",
    ) as DaikinDebuggerCharts;
    document.body.appendChild(element);
    await element.updateComplete;
    element.shadowRoot!.querySelector<HTMLButtonElement>("button")!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await element.updateComplete;
    const chart = element.shadowRoot!.querySelector("state-history-charts")!;
    const answers: unknown[] = [];
    const request = Object.assign(
      new Event("context-request", { bubbles: true, composed: true }),
      {
        context: "states",
        subscribe: true,
        callback: (value: unknown) => answers.push(value),
      },
    );
    chart.dispatchEvent(request);
    expect(answers).toHaveLength(1);
    expect(
      (answers[0] as Record<string, unknown>)["sensor.daikin_log_can_tv"],
    ).toBeDefined();
    // other contexts are left to Home Assistant
    const other = Object.assign(
      new Event("context-request", { bubbles: true, composed: true }),
      { context: "hassConfig", callback: () => answers.push("config") },
    );
    chart.dispatchEvent(other);
    expect(answers).toHaveLength(1);
    element.remove();
  });
});
