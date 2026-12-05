import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";

import { bundleLanguage, localize } from "./localize";
import type { HassEntity, HomeAssistant } from "./types";

/** Elements of the Home Assistant frontend that draw the charts. */
const CHART_ELEMENTS = ["state-history-charts", "ha-date-range-picker"];

interface CardHelpers {
  createCardElement(config: Record<string, unknown>): HTMLElement;
}

interface Scope {
  loadCardHelpers?: () => Promise<CardHelpers>;
}

type PanelRoutes = Record<
  string,
  { load?: () => Promise<unknown> } | undefined
>;

/**
 * Load panels of Home Assistant by their type: the router of the frontend
 * (`partial-panel-resolver`) knows how to load each one.
 */
async function loadPanels(components: string[]): Promise<void> {
  const resolver = document.createElement("partial-panel-resolver") as
    | (HTMLElement & {
        _getRoutes?: (panels: Record<string, unknown>) => {
          routes?: PanelRoutes;
        };
      })
    | undefined;
  const panels = Object.fromEntries(
    components.map((name) => [name, { component_name: name, url_path: name }]),
  );
  const routes = resolver?._getRoutes?.(panels)?.routes ?? {};
  await Promise.all(components.map((name) => routes[name]?.load?.()));
}

/** Elements of the charts that are not defined. */
export function missingChartElements(): string[] {
  return CHART_ELEMENTS.filter((name) => !customElements.get(name));
}

/**
 * Load the history charts and the date range picker of Home Assistant. They
 * are no public interface: the history panel brings the charts, the
 * dashboards (card helpers, energy period card) the date range picker.
 * Resolves to the elements still missing (empty: all there).
 */
export async function loadHaCharts(
  timeoutMs = 10000,
  scope: Scope = window as never,
): Promise<string[]> {
  if (missingChartElements().length === 0) return [];
  try {
    // Older frontends define the card helpers only with the dashboards.
    if (!scope.loadCardHelpers) await loadPanels(["lovelace"]);
    await loadPanels(["history"]);
    const helpers = await scope.loadCardHelpers?.();
    if (helpers) {
      helpers.createCardElement({ type: "history-graph", entities: [] });
      helpers.createCardElement({ type: "energy-date-selection" });
    }
    const missing = missingChartElements();
    await Promise.race([
      Promise.all(missing.map((name) => customElements.whenDefined(name))),
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch (err) {
    console.warn("Daikin debugger: loading the charts failed", err);
  }
  return missingChartElements();
}

const HOUR = 3600 * 1000;

/** Test data in the history format of Home Assistant (trial of the charts). */
export function sampleHistory(end: number): Record<string, unknown> {
  const start = end - 6 * HOUR;
  const points = (value: (t: number) => number) =>
    Array.from({ length: 73 }, (_, i) => {
      const t = start + i * 5 * 60 * 1000;
      return { state: value(t).toFixed(1), last_changed: t };
    });
  const wave = (t: number, period: number) =>
    Math.sin(((t - start) / period) * 2 * Math.PI);
  return {
    line: [
      {
        unit: "°C",
        identifier: "°C",
        data: [
          {
            domain: "sensor",
            name: "Vorlauf (CAN)",
            entity_id: "sensor.daikin_log_can_tv",
            states: points((t) => 30 + 3 * wave(t, 2 * HOUR)),
          },
          {
            domain: "sensor",
            name: "Vorlauf (UART)",
            entity_id: "sensor.daikin_log_uart_tv",
            states: points((t) => 30.3 + 3 * wave(t, 2 * HOUR)),
          },
        ],
      },
      {
        unit: "bar",
        identifier: "bar",
        data: [
          {
            domain: "sensor",
            name: "Kältemitteldruck (UART)",
            entity_id: "sensor.daikin_log_uart_refrigerant_pressure",
            states: points((t) => 18 + 2 * wave(t, 3 * HOUR)),
          },
        ],
      },
    ],
    timeline: [
      {
        name: "Verdichter (CAN)",
        entity_id: "binary_sensor.daikin_log_can_status_kompressor",
        data: [
          { state: "on", state_localize: "An", last_changed: start },
          {
            state: "off",
            state_localize: "Aus",
            last_changed: start + 2 * HOUR,
          },
          { state: "on", state_localize: "An", last_changed: start + 3 * HOUR },
        ],
      },
      {
        name: "Betriebsart (CAN)",
        entity_id: "sensor.daikin_log_can_mode_of_operating",
        data: [
          { state: "heating", state_localize: "Heizen", last_changed: start },
          {
            state: "defrosting",
            state_localize: "Abtauen",
            last_changed: start + 2.5 * HOUR,
          },
          {
            state: "heating",
            state_localize: "Heizen",
            last_changed: start + 2.6 * HOUR,
          },
          {
            state: "hot_water",
            state_localize: "Warmwasser",
            last_changed: start + 4 * HOUR,
          },
        ],
      },
    ],
  };
}

/** History in the format of Home Assistant (`HistoryResult`). */
export interface HistoryData {
  line: {
    unit: string;
    data: { entity_id: string; name: string; states: { state: string }[] }[];
  }[];
  timeline: {
    entity_id: string;
    name: string;
    data: { state: string }[];
  }[];
}

/**
 * States of the values of a history, as the charts of Home Assistant look
 * them up: without one a time line is drawn in the colour of "unavailable",
 * i.e. not at all. A text value is an enum with its states as options, so
 * that each state gets its own colour.
 */
export function historyStates(
  history: HistoryData,
): Record<string, HassEntity> {
  const states: Record<string, HassEntity> = {};
  for (const unit of history.line) {
    for (const entity of unit.data) {
      states[entity.entity_id] = {
        entity_id: entity.entity_id,
        state: entity.states.at(-1)?.state ?? "unknown",
        attributes: {
          friendly_name: entity.name,
          unit_of_measurement: unit.unit,
          state_class: "measurement",
        },
      };
    }
  }
  for (const entity of history.timeline) {
    const options = [...new Set(entity.data.map((item) => item.state))];
    const binary = entity.entity_id.startsWith("binary_sensor.");
    states[entity.entity_id] = {
      entity_id: entity.entity_id,
      state: entity.data.at(-1)?.state ?? "unknown",
      attributes: binary
        ? { friendly_name: entity.name }
        : { friendly_name: entity.name, device_class: "enum", options },
    };
  }
  return states;
}

/** A `context-request` event of the Lit context protocol. */
interface ContextRequest extends Event {
  context?: unknown;
  subscribe?: boolean;
  callback?: (value: unknown, unsubscribe?: () => void) => void;
}

/**
 * Charts of the logged values (trial): a button that opens the section;
 * inside the date range picker and the history charts of Home Assistant,
 * for now with test data.
 */
export class DaikinDebuggerCharts extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() private open = false;
  @state() private missing?: string[];
  @state() private end = Date.now();
  @state() private start = Date.now() - 6 * HOUR;
  private history: HistoryData = sampleHistory(
    Date.now(),
  ) as unknown as HistoryData;
  private readonly stateSubscribers = new Set<(value: unknown) => void>();

  /** The states of the charts, with the values of the history added. */
  private get chartStates(): Record<string, HassEntity | undefined> {
    return { ...(this.hass?.states ?? {}), ...historyStates(this.history) };
  }

  /**
   * Answer the charts' requests for the states (`statesContext` of Home
   * Assistant) with the values of the history, which are no entities.
   */
  private onContextRequest(event: Event): void {
    const request = event as ContextRequest;
    if (request.context !== "states" || !request.callback) return;
    event.stopPropagation();
    const callback = request.callback;
    if (request.subscribe) {
      this.stateSubscribers.add(callback);
      callback(this.chartStates, () => this.stateSubscribers.delete(callback));
    } else {
      callback(this.chartStates);
    }
  }

  private get language(): string {
    return bundleLanguage(this.hass?.locale?.language ?? this.hass?.language);
  }

  private t(key: string): string {
    return localize(this.language, `charts.${key}`);
  }

  private async toggle(): Promise<void> {
    this.open = !this.open;
    if (this.open && this.missing === undefined) {
      this.missing = await loadHaCharts();
    }
  }

  private renderBody() {
    if (this.missing === undefined)
      return html`<p class="note">${this.t("loading")}</p>`;
    if (this.missing.length > 0)
      return html`<p class="note">
        ${this.t("unavailable")} (${this.missing.join(", ")})
      </p>`;
    return html`<p class="note">${this.t("sample")}</p>
      <ha-date-range-picker
        .hass=${this.hass}
        .startDate=${new Date(this.start)}
        .endDate=${new Date(this.end)}
        time-picker
        @value-changed=${(event: CustomEvent) => {
          const value = event.detail?.value as
            { startDate?: Date; endDate?: Date } | undefined;
          if (value?.startDate) this.start = value.startDate.getTime();
          if (value?.endDate) this.end = value.endDate.getTime();
        }}
      ></ha-date-range-picker>
      <div
        class="charts"
        @context-request=${(event: Event) => this.onContextRequest(event)}
      >
        <state-history-charts
          .hass=${this.hass}
          .historyData=${this.history}
          .startTime=${new Date(this.start)}
          .endTime=${new Date(this.end)}
          .clickForMoreInfo=${false}
          sync-charts
          @hass-more-info=${(event: Event) => {
            // the values of the log are no entities: no more-info dialog
            event.stopPropagation();
          }}
        ></state-history-charts>
      </div>`;
  }

  protected override render() {
    return html`<button type="button" class="section" @click=${this.toggle}>
        ${this.open ? "▾" : "▸"} ${this.t("title")}
      </button>
      ${
        this.open
          ? html`<fieldset>
              <legend>${this.t("title")}</legend>
              ${this.renderBody()}
            </fieldset>`
          : nothing
      }`;
  }

  static override styles = css`
    :host {
      display: block;
      padding: 0 16px 8px;
    }
    button {
      font: inherit;
      padding: 6px 14px;
      border-radius: 18px;
      border: 1px solid var(--divider-color);
      background: none;
      color: var(--primary-color);
      cursor: pointer;
    }
    fieldset {
      margin: 8px 0 0;
      padding: 8px 12px 12px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color);
    }
    legend {
      padding: 0 4px;
      color: var(--secondary-text-color);
    }
    .note {
      color: var(--secondary-text-color);
    }
    state-history-charts {
      display: block;
      margin-top: 8px;
    }
  `;
}
