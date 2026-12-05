import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { property, state } from "lit/decorators.js";

import { bundleLanguage, localize } from "./localize";
import type { HassEntity, HomeAssistant, UnsubscribeFunc } from "./types";
import { DOMAIN } from "./view";

/** Elements of the Home Assistant frontend that draw the charts. */
const CHART_ELEMENTS = ["state-history-charts"];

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
 * Load the history charts of Home Assistant. They are no public interface:
 * the history panel brings them; a history graph card (card helpers) as well.
 * Resolves to the elements still missing (empty: all there).
 */
export async function loadHaCharts(
  timeoutMs = 10000,
  scope: Scope = window as never,
): Promise<string[]> {
  if (missingChartElements().length === 0) return [];
  try {
    await loadPanels(["history"]);
    if (missingChartElements().length > 0) {
      const helpers = await scope.loadCardHelpers?.();
      helpers?.createCardElement({ type: "history-graph", entities: [] });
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

/** Time between two reloads of the shown values while they follow the store. */
export const REFRESH_MS = 10000;

const MINUTE = 60 * 1000;
/** Lengths of the time span to choose (ms); undefined: the whole store. */
export const SPANS: (number | undefined)[] = [
  undefined,
  5 * MINUTE,
  15 * MINUTE,
  30 * MINUTE,
  60 * MINUTE,
  120 * MINUTE,
  300 * MINUTE,
  720 * MINUTE,
  1440 * MINUTE,
];

/** Short text of a span: "5 min", "2 h". */
export function spanText(span: number): string {
  return span < 60 * MINUTE
    ? `${span / MINUTE} min`
    : `${span / (60 * MINUTE)} h`;
}

/** Start time of a recording from its id, e.g. `20261201T171915Z`. */
export function recordingTime(id: string): Date | undefined {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(id);
  if (!match) return undefined;
  const [y = 0, mo = 1, d = 1, h = 0, mi = 0, s = 0] = match
    .slice(1)
    .map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, mi, s));
}

/** Kind of a logged value (WebSocket `debug/series/keys`). */
export type ValueKind = "number" | "binary" | "text";

/** A value of the data store of the debugger. */
export interface StoreValue {
  /** `<bus>.<key>` */
  id: string;
  bus: string;
  key: string;
  /** Translation key of the entity name, empty without an entity. */
  name: string;
  kind: ValueKind;
  unit: string | null;
}

/** Answer of `debug/series/keys`. */
export interface StoreKeys {
  /** `live`, `recording` or `import` */
  source: string;
  /** Id of the loaded recording or file name of the imported log. */
  name?: string | null;
  first: number | null;
  last: number | null;
  lines: number;
  values: StoreValue[];
}

export type Point = [number, number | string | null];

/** Answer of `debug/series/get`. */
export interface SeriesAnswer {
  start: number;
  end: number;
  /** Times of the oldest and the newest line of the store. */
  first: number;
  last: number;
  series: Record<string, Point[]>;
}

/** History in the format of Home Assistant (`HistoryResult`). */
export interface HistoryData {
  line: {
    unit: string;
    identifier: string;
    data: {
      domain: string;
      entity_id: string;
      name: string;
      states: { state: string; last_changed: number }[];
    }[];
  }[];
  timeline: {
    entity_id: string;
    name: string;
    data: { state: string; state_localize: string; last_changed: number }[];
  }[];
}

/** Entity ID of a logged value in the charts (no real entity). */
export function chartEntityId(value: StoreValue): string {
  const domain = value.kind === "binary" ? "binary_sensor" : "sensor";
  const object = `${value.bus}_${value.key}`.toLowerCase().replace(/\W/g, "_");
  return `${domain}.daikin_log_${object}`;
}

/** Names and state texts of the values, in the language of the user. */
export interface ValueTexts {
  label(value: StoreValue): string;
  state(value: StoreValue, state: string): string;
  unknown: string;
}

/**
 * Turn the answer of the store into the history of Home Assistant: numbers as
 * lines, one chart per unit; on/off and texts as time lines, in the order of
 * the chosen values.
 */
export function buildHistory(
  values: StoreValue[],
  series: Record<string, Point[]>,
  texts: ValueTexts,
): HistoryData {
  const history: HistoryData = { line: [], timeline: [] };
  for (const value of values) {
    const points = series[value.id];
    if (!points) continue;
    const entityId = chartEntityId(value);
    const name = texts.label(value);
    if (value.kind === "number") {
      const unit = value.unit ?? "";
      let chart = history.line.find((item) => item.identifier === unit);
      if (!chart) {
        chart = { unit, identifier: unit, data: [] };
        history.line.push(chart);
      }
      chart.data.push({
        domain: "sensor",
        entity_id: entityId,
        name,
        states: points.map(([time, state]) => ({
          state: state === null ? "unknown" : String(state),
          last_changed: time,
        })),
      });
      continue;
    }
    history.timeline.push({
      entity_id: entityId,
      name,
      data: points.map(([time, state]) => ({
        state: state === null ? "unknown" : String(state),
        state_localize:
          state === null ? texts.unknown : texts.state(value, String(state)),
        last_changed: time,
      })),
    });
  }
  return history;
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
    const options = [...new Set(entity.data.map((item) => item.state))].filter(
      (state) => state !== "unknown",
    );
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

/** Key of the section settings in the local storage of the browser. */
export const CHARTS_KEY = "daikin_heat_pump_control.charts";

interface ChartSettings {
  open: boolean;
  /** Chosen values (`<bus>.<key>`); kept while a value is not in the store. */
  selected: string[];
}

/** Return the stored section settings; broken entries get the default. */
export function loadCharts(storage: Storage = localStorage): ChartSettings {
  let stored: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(CHARTS_KEY) ?? "{}");
    if (parsed && typeof parsed === "object")
      stored = parsed as Record<string, unknown>;
  } catch {
    // Unreadable: the defaults apply.
  }
  return {
    open: stored.open === true,
    selected: Array.isArray(stored.selected)
      ? stored.selected.filter((id): id is string => typeof id === "string")
      : [],
  };
}

function saveCharts(settings: ChartSettings): void {
  try {
    localStorage.setItem(CHARTS_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked.
  }
}

/**
 * Charts of the logged values: a button that opens the section; inside the
 * values of the data store of the debugger to choose from, the time span
 * (whole store or the newest minutes and hours, paged) and the history charts
 * of Home Assistant.
 */
export class DaikinDebuggerCharts extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  /** How the values are named: entity name or key (setting of the debugger). */
  @property() names: "name" | "key" = "name";

  @state() private open = loadCharts().open;
  @state() private selected = loadCharts().selected;
  @state() private filter = "";
  @state() private missing?: string[];
  @state() private keys?: StoreKeys;
  @state() private error?: string;
  /** Length of the time span shown (ms); undefined: the whole store. */
  @state() private span?: number;
  /** End of the time span; undefined: the newest line (follows the store). */
  @state() private end?: number;
  @state() private history?: HistoryData;
  @state() private lastAnswer?: SeriesAnswer;

  private unsubscribeKeys?: Promise<UnsubscribeFunc | undefined>;
  private timer?: ReturnType<typeof setInterval>;
  private request = 0;
  private readonly stateSubscribers = new Set<(value: unknown) => void>();

  private get language(): string {
    return bundleLanguage(this.hass?.locale?.language ?? this.hass?.language);
  }

  private t(key: string): string {
    return localize(this.language, `charts.${key}`);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.open) this.start();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stop();
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has("hass") && this.open && !this.unsubscribeKeys) this.start();
    if (changed.has("names") && changed.get("names") !== undefined)
      this.rebuild();
  }

  private save(): void {
    saveCharts({ open: this.open, selected: this.selected });
  }

  private start(): void {
    if (!this.hass || this.unsubscribeKeys) return;
    if (this.missing === undefined) {
      void loadHaCharts().then((missing) => {
        this.missing = missing;
      });
    }
    this.unsubscribeKeys = this.hass.connection
      .subscribeMessage<StoreKeys>((keys) => this.onKeys(keys), {
        type: `${DOMAIN}/debug/series/keys`,
      })
      .catch((err: unknown) => {
        this.error = (err as { code?: string })?.code ?? "error";
        this.unsubscribeKeys = undefined;
        return undefined;
      });
    this.timer = setInterval(() => {
      if (this.end === undefined) void this.refresh();
    }, REFRESH_MS);
  }

  private stop(): void {
    void this.unsubscribeKeys?.then((unsubscribe) => unsubscribe?.());
    this.unsubscribeKeys = undefined;
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private onKeys(keys: StoreKeys): void {
    this.keys = keys;
    this.error = undefined;
    void this.refresh();
  }

  private toggle(): void {
    this.open = !this.open;
    this.save();
    if (this.open) this.start();
    else this.stop();
  }

  /** Chosen values that the store has, in the order of the list. */
  private get chosen(): StoreValue[] {
    return (this.keys?.values ?? []).filter((value) =>
      this.selected.includes(value.id),
    );
  }

  private texts(): ValueTexts {
    const localizeKey = (key: string): string =>
      (key && this.hass?.localize?.(key)) || "";
    const busName = (bus: string) => bus.toUpperCase();
    return {
      label: (value) =>
        `${
          (this.names === "name" && localizeKey(value.name)) || value.key
        } (${busName(value.bus)})`,
      state: (value, state) => {
        if (value.kind === "binary")
          return (
            localizeKey(
              `component.binary_sensor.entity_component._.state.${state}`,
            ) || state
          );
        const key = value.name.endsWith(".name")
          ? `${value.name.slice(0, -".name".length)}.state.${state}`
          : "";
        return localizeKey(key) || state;
      },
      unknown: localizeKey("state.default.unknown") || this.t("unknown"),
    };
  }

  /** Fetch the chosen values for the time span shown. */
  private async refresh(): Promise<void> {
    if (!this.hass || !this.open) return;
    const chosen = this.chosen;
    if (chosen.length === 0) {
      this.history = undefined;
      return;
    }
    const request = ++this.request;
    try {
      const answer = await this.hass.callWS<SeriesAnswer>({
        type: `${DOMAIN}/debug/series/get`,
        ids: chosen.map((value) => value.id),
        ...this.spanRequest(),
        points: Math.max(200, Math.min(2000, Math.round(this.clientWidth))),
      });
      if (request !== this.request) return;
      this.lastAnswer = answer;
      this.rebuild();
    } catch (err) {
      if (request === this.request)
        this.error = (err as { code?: string })?.code ?? "error";
    }
  }

  private rebuild(): void {
    if (!this.lastAnswer) return;
    this.history = buildHistory(
      this.chosen,
      this.lastAnswer.series,
      this.texts(),
    );
    const states = this.chartStates;
    for (const subscriber of this.stateSubscribers) subscriber(states);
  }

  private toggleValue(id: string, checked: boolean): void {
    this.selected = checked
      ? [...this.selected.filter((item) => item !== id), id]
      : this.selected.filter((item) => item !== id);
    this.save();
    void this.refresh();
  }

  /** The states of the charts, with the values of the history added. */
  private get chartStates(): Record<string, HassEntity | undefined> {
    return {
      ...(this.hass?.states ?? {}),
      ...(this.history ? historyStates(this.history) : {}),
    };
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

  /** The time span to ask: the whole store, the newest part or a fixed one. */
  private spanRequest(): Record<string, number> {
    if (this.span === undefined) return {};
    if (this.end === undefined) return { span: this.span };
    return { start: this.end - this.span, end: this.end };
  }

  private chooseSpan(span: number | undefined): void {
    this.span = span;
    this.end = undefined;
    void this.refresh();
  }

  /** Move the time span by its length; at the newest line it follows again. */
  private page(direction: -1 | 1): void {
    const answer = this.lastAnswer;
    if (this.span === undefined || !answer) return;
    const end = answer.end + direction * this.span;
    this.end = end >= answer.last ? undefined : end;
    void this.refresh();
  }

  private backToLive(): void {
    void this.hass
      ?.callWS({ type: `${DOMAIN}/debug/store/clear` })
      .catch(() => undefined);
    this.dispatchEvent(
      new CustomEvent("store-live", { bubbles: true, composed: true }),
    );
  }

  private time(at: number): string {
    return new Date(at).toLocaleString(this.language, {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  private renderValues() {
    const texts = this.texts();
    const filter = this.filter.trim().toLowerCase();
    const values = (this.keys?.values ?? []).filter(
      (value) =>
        !filter ||
        texts.label(value).toLowerCase().includes(filter) ||
        value.id.toLowerCase().includes(filter),
    );
    return html`<div class="row">
        <input
          class="filter"
          type="search"
          .value=${this.filter}
          placeholder=${this.t("filter")}
          @input=${(event: Event) => {
            this.filter = (event.target as HTMLInputElement).value;
          }}
        />
        <button
          type="button"
          class="none"
          ?disabled=${this.chosen.length === 0}
          @click=${() => {
            this.selected = [];
            this.save();
            void this.refresh();
          }}
        >
          ${this.t("none")}
        </button>
        <span class="muted">
          ${this.t("count")
            .replace("{chosen}", String(this.chosen.length))
            .replace("{count}", String(this.keys?.values.length ?? 0))}
        </span>
      </div>
      <div class="values">
        ${values.map(
          (value) =>
            html`<label class="value" title=${value.id}>
              <input
                type="checkbox"
                .checked=${this.selected.includes(value.id)}
                @change=${(event: Event) =>
                  this.toggleValue(
                    value.id,
                    (event.target as HTMLInputElement).checked,
                  )}
              />
              ${texts.label(value)}
            </label>`,
        )}
      </div>`;
  }

  private renderCharts() {
    if (this.missing === undefined)
      return html`<p class="note">${this.t("loading")}</p>`;
    if (this.missing.length > 0)
      return html`<p class="note">
        ${this.t("unavailable")} (${this.missing.join(", ")})
      </p>`;
    const answer = this.lastAnswer;
    const following = this.end === undefined;
    return html`<div class="row spans">
        ${SPANS.map(
          (span) =>
            html`<button
              type="button"
              class="span ${span === this.span ? "chosen" : ""}"
              @click=${() => this.chooseSpan(span)}
            >
              ${span === undefined ? this.t("whole") : spanText(span)}
            </button>`,
        )}
      </div>
      <div class="row">
        <button
          type="button"
          class="previous"
          ?disabled=${
            this.span === undefined || !answer || answer.start <= answer.first
          }
          @click=${() => this.page(-1)}
        >
          ◀
        </button>
        <span class="range">
          ${answer ? `${this.time(answer.start)} – ${this.time(answer.end)}` : "–"}
        </span>
        <button
          type="button"
          class="next"
          ?disabled=${this.span === undefined || following}
          @click=${() => this.page(1)}
        >
          ▶
        </button>
        ${
          following && this.keys?.source === "live"
            ? html`<span class="live">● ${this.t("live")}</span>`
            : nothing
        }
      </div>
      ${
        this.history && answer
          ? html`<div
              class="charts"
              @context-request=${(event: Event) => this.onContextRequest(event)}
            >
              <state-history-charts
                .hass=${this.hass}
                .historyData=${this.history}
                .startTime=${new Date(answer.start)}
                .endTime=${new Date(answer.end)}
                .clickForMoreInfo=${false}
                sync-charts
                @hass-more-info=${(event: Event) => {
                  // the values of the log are no entities: no more-info dialog
                  event.stopPropagation();
                }}
              ></state-history-charts>
            </div>`
          : html`<p class="note">${this.t("choose")}</p>`
      }`;
  }

  private renderBody() {
    if (this.error)
      return html`<p class="note">
        ${this.error === "no_store" ? this.t("no_store") : this.t("error")}
      </p>`;
    if (!this.keys) return html`<p class="note">${this.t("loading")}</p>`;
    return html`${this.renderSource()}
    ${
      this.keys.values.length === 0
        ? html`<p class="note">${this.t("empty")}</p>`
        : html`${this.renderValues()} ${this.renderCharts()}`
    }`;
  }

  /** A loaded recording or log file instead of the live lines, with the way back. */
  private renderSource() {
    const source = this.keys?.source;
    if (source !== "recording" && source !== "import") return nothing;
    const name = this.keys?.name ?? "";
    const started = recordingTime(name);
    const text =
      source === "import"
        ? this.t("import").replace("{file}", name)
        : this.t("recording").replace(
            "{start}",
            started ? this.time(started.getTime()) : name,
          );
    return html`<div class="row source">
      <span>${text}</span>
      <button type="button" class="live-again" @click=${this.backToLive}>
        ${this.t("back_to_live")}
      </button>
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
    button:disabled {
      color: var(--disabled-text-color, #9e9e9e);
      cursor: default;
      opacity: 0.6;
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
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
      margin-bottom: 8px;
    }
    .span.chosen {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    .spans button,
    .previous,
    .next {
      padding: 4px 10px;
    }
    .range {
      font-variant-numeric: tabular-nums;
    }
    .live {
      color: var(--error-color, #db4437);
    }
    .source {
      padding: 6px 10px;
      border-radius: 6px;
      background: var(--secondary-background-color);
    }
    .filter {
      font: inherit;
      padding: 4px 8px;
      min-width: 200px;
    }
    .values {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 2px 16px;
      max-height: 220px;
      overflow: auto;
      margin-bottom: 12px;
      padding: 4px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
    }
    .value {
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .note,
    .muted {
      color: var(--secondary-text-color);
    }
    state-history-charts {
      display: block;
      margin-top: 8px;
    }
  `;
}
