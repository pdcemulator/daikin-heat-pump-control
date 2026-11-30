import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { property, query, state } from "lit/decorators.js";

import { bundleLanguage, localize } from "./localize";
import type { HomeAssistant, UnsubscribeFunc } from "./types";
import { DOMAIN } from "./view";

/** The list keeps at most this many lines; older ones are dropped. */
export const MAX_LINES = 5000;

export type DebugBus = "can" | "uart";

/** A decoded value of a log line. */
export interface DebugValue {
  key: string;
  /** Translation key of the entity name, empty without an entity. */
  name: string;
  value: string;
}

/** A line of the bus log (WebSocket `debug/subscribe`). */
export interface DebugLine {
  bus: DebugBus;
  dir: "rx" | "tx" | "event";
  /** Home Assistant time in ms. */
  time: number;
  /** ESP time in ms. */
  esp: number;
  data?: string;
  can_id?: string;
  values?: DebugValue[];
  event?: {
    kind: string;
    key?: string;
    register?: string;
    count?: number;
  };
}

/** What a register answered in the survey. */
export interface SurveyEntry {
  result: "answer" | "nak" | "none";
  data?: string;
  length?: number;
  checksum_ok?: boolean;
}

/** A finished survey of the UART registers. */
export interface Survey {
  at: string;
  protocol: string;
  registers: Record<string, SurveyEntry>;
}

/** The heat pump and the bridges (WebSocket `debug/info`, head of a log). */
export interface DebugDevice {
  integration?: string | null;
  indoor_model?: string | null;
  outdoor_model?: string | null;
  outdoor_unit?: string | null;
  uart_protocol?: string | null;
  uart_detected_protocol?: string | null;
  master?: boolean;
  bridges?: {
    name: string;
    buses: string[];
    bridge?: string | null;
    esphome?: string | null;
  }[];
  survey?: Survey | null;
}

type Localize = (key: string) => string;

const pad = (value: number, length = 2): string =>
  String(value).padStart(length, "0");

/** Local time of a line as `HH:MM:SS.mmm`. */
export function formatTime(time: number): string {
  const date = new Date(time);
  return (
    `${pad(date.getHours())}:${pad(date.getMinutes())}:` +
    `${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
  );
}

/** Text of an event, with the value, register or count it names. */
export function eventText(
  language: string,
  event: NonNullable<DebugLine["event"]>,
): string {
  const target =
    event.key ?? (event.register !== undefined ? `0x${event.register}` : "");
  return localize(language, `debugger.event_${event.kind}`)
    .replace("{target}", target)
    .replace("{count}", String(event.count ?? ""))
    .replace(/[:\s]+$/, "");
}

/**
 * One line of text as the list and the copy show it. Values are named by
 * `entityName` (the entity name of the integration); without a name, or
 * with the default, by their key.
 */
export function formatLine(
  line: DebugLine,
  language: string,
  entityName: Localize = () => "",
): string {
  const parts = [
    formatTime(line.time),
    `[${line.esp}]`,
    line.bus.toUpperCase().padEnd(4),
    line.dir === "event" ? "--" : line.dir.toUpperCase(),
  ];
  if (line.can_id !== undefined) parts.push(line.can_id);
  if (line.data !== undefined) parts.push(line.data);
  let text = parts.join(" ");
  for (const value of line.values ?? []) {
    const name = (value.name && entityName(value.name)) || value.key;
    text += ` | ${name}: ${value.value}`;
  }
  if (line.event) text += ` | ${eventText(language, line.event)}`;
  return text;
}

/** Whether a line is a fault rather than plain traffic. */
export function isWarning(line: DebugLine): boolean {
  const kind = line.event?.kind;
  return (
    kind !== undefined &&
    kind !== "detection" &&
    kind !== "unknown" &&
    !kind.startsWith("survey_")
  );
}

/** Lines of text of the head: models, selection, bridges and survey. */
export function formatDevice(
  device: DebugDevice | undefined,
  language: string,
): string[] {
  const t = (key: string): string => localize(language, `debugger.${key}`);
  if (!device) return [];
  const value = (text: string | null | undefined): string =>
    text || t("device_unknown");
  const protocol =
    `${value(device.uart_protocol)}` +
    (device.uart_detected_protocol
      ? ` (${t("device_detected")} ${device.uart_detected_protocol})`
      : "");
  const lines = [
    `${t("device_indoor")}: ${value(device.indoor_model)} · ` +
      `${t("device_outdoor")}: ${value(device.outdoor_model)} · ` +
      `${t("device_outdoor_unit")}: ${value(device.outdoor_unit)} · ` +
      `${t("device_protocol")}: ${protocol} · ` +
      `${t("device_master")}: ${device.master ? t("yes") : t("no")}`,
    [
      `${t("device_integration")} ${value(device.integration)}`,
      ...(device.bridges ?? []).map(
        (bridge) =>
          `${bridge.name} (${bridge.buses.join("+").toUpperCase()}): ` +
          `${t("device_bridge")} ${value(bridge.bridge)}, ` +
          `ESPHome ${value(bridge.esphome)}`,
      ),
    ].join(" · "),
  ];
  const survey = device.survey;
  if (survey) {
    const entries = Object.values(survey.registers);
    const count = (result: string): number =>
      entries.filter((entry) => entry.result === result).length;
    lines.push(
      t("device_survey")
        .replace("{at}", new Date(survey.at).toLocaleString())
        .replace("{answer}", String(count("answer")))
        .replace("{nak}", String(count("nak")))
        .replace("{none}", String(count("none"))),
    );
  } else {
    lines.push(t("device_no_survey"));
  }
  return lines;
}

/** Format of an exported log file. */
export const LOG_FORMAT = "daikin_heat_pump_control.debug_log";
export const LOG_VERSION = 1;

/** A log file: the head with the devices and the lines. */
export interface DebugLog {
  device?: DebugDevice;
  lines: DebugLine[];
}

/** Return a log file: JSON with one line of the log per line of text. */
export function exportLog(
  lines: DebugLine[],
  device?: DebugDevice,
  exported = new Date(),
): string {
  const head = JSON.stringify({
    format: LOG_FORMAT,
    version: LOG_VERSION,
    exported: exported.toISOString(),
    device: device ?? null,
  }).slice(0, -1);
  const body = lines.map((line) => JSON.stringify(line)).join(",\n");
  return `${head},"lines":[\n${body}\n]}\n`;
}

const isLine = (value: unknown): value is DebugLine => {
  if (!value || typeof value !== "object") return false;
  const line = value as Record<string, unknown>;
  return (
    (line.bus === "can" || line.bus === "uart") &&
    (line.dir === "rx" || line.dir === "tx" || line.dir === "event") &&
    typeof line.time === "number" &&
    typeof line.esp === "number"
  );
};

/** Return the head and the lines of a log file; throws if it is none. */
export function parseLog(text: string): DebugLog {
  const file: unknown = JSON.parse(text);
  const log = (file ?? {}) as Record<string, unknown>;
  if (log.format !== LOG_FORMAT || log.version !== LOG_VERSION) {
    throw new Error("not a log file of the debugger");
  }
  if (!Array.isArray(log.lines) || !log.lines.every(isLine)) {
    throw new Error("invalid lines");
  }
  const device =
    log.device && typeof log.device === "object"
      ? (log.device as DebugDevice)
      : undefined;
  return device ? { device, lines: log.lines } : { lines: log.lines };
}

/** Key of the panel settings in the local storage of the browser. */
export const SETTINGS_KEY = "daikin_heat_pump_control.debugger";

/** How the values are named: entity name or key of the integration. */
export type NameMode = "name" | "key";

/** The checkboxes and the naming of the panel; kept per browser. */
export interface DebuggerSettings {
  can: boolean;
  uart: boolean;
  autoScroll: boolean;
  newestFirst: boolean;
  names: NameMode;
}

const DEFAULT_SETTINGS: DebuggerSettings = {
  can: false,
  uart: false,
  autoScroll: true,
  newestFirst: true,
  names: "name",
};

type Flag = "can" | "uart" | "autoScroll" | "newestFirst";

/** Return the stored settings; missing or broken entries get the default. */
export function loadSettings(
  storage: Storage = localStorage,
): DebuggerSettings {
  let stored: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(SETTINGS_KEY) ?? "{}");
    if (parsed && typeof parsed === "object") {
      stored = parsed as Record<string, unknown>;
    }
  } catch {
    // Unreadable: the defaults apply.
  }
  const flag = (key: Flag): boolean =>
    typeof stored[key] === "boolean" ? stored[key] : DEFAULT_SETTINGS[key];
  return {
    can: flag("can"),
    uart: flag("uart"),
    autoScroll: flag("autoScroll"),
    newestFirst: flag("newestFirst"),
    names:
      stored.names === "name" || stored.names === "key"
        ? stored.names
        : DEFAULT_SETTINGS.names,
  };
}

/** Store the settings; a browser without storage keeps them for the page only. */
export function saveSettings(
  settings: DebuggerSettings,
  storage: Storage = localStorage,
): void {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked.
  }
}

/** CSS classes of a line in the list. */
export function lineClass(line: DebugLine): string {
  return `line ${line.dir}${isWarning(line) ? " warning" : ""}`;
}

/** Sidebar panel with the CAN and UART traffic (administrators only). */
export class DaikinDebuggerPanel extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ type: Boolean }) narrow = false;

  private settings = loadSettings();

  @state() private buses: DebugBus[] = [];
  @state() private enabled: Record<DebugBus, boolean> = {
    can: this.settings.can,
    uart: this.settings.uart,
  };
  @state() private lines: DebugLine[] = [];
  @state() private snapshot?: DebugLine[];
  @state() private missed = 0;
  @state() private filter = "";
  @state() private autoScroll = this.settings.autoScroll;
  @state() private newestFirst = this.settings.newestFirst;
  @state() private names: NameMode = this.settings.names;
  /** A loaded log file, shown instead of the live lines until resumed. */
  @state() private imported?: {
    file: string;
    device?: DebugDevice;
    lines: DebugLine[];
  };
  @state() private device?: DebugDevice;
  /** A running survey: registers done and in total. */
  @state() private surveying?: { progress: number; total: number };
  @state() private surveyMessage?: string;
  @state() private importError = false;
  @state() private notLoaded = false;
  @state() private copied = false;

  @query(".list") private list?: HTMLElement;
  @query(".import-file") private importFile?: HTMLInputElement;

  private loaded = false;
  private unsubscribe?: Promise<UnsubscribeFunc | undefined>;
  private unsubscribeSurvey?: Promise<UnsubscribeFunc | undefined>;

  private get language(): string {
    return bundleLanguage(this.hass?.locale?.language ?? this.hass?.language);
  }

  private t(key: string): string {
    return localize(this.language, `debugger.${key}`);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stop();
    this.stopSurvey();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.loaded) this.restart();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("hass") && this.hass && !this.loaded) {
      this.loaded = true;
      void this.load();
    }
  }

  protected override updated(): void {
    if (this.autoScroll && !this.paused && this.list) {
      // Follow the newest line, at the top or at the bottom.
      this.list.scrollTop = this.newestFirst ? 0 : this.list.scrollHeight;
    }
  }

  private async load(): Promise<void> {
    if (!this.hass) return;
    void this.hass.loadBackendTranslation?.("entity", DOMAIN);
    try {
      const result = await this.hass.callWS<{
        buses: DebugBus[];
        device?: DebugDevice;
      }>({
        type: `${DOMAIN}/debug/info`,
      });
      this.buses = result.buses;
      this.device = result.device;
    } catch {
      this.notLoaded = true;
    }
    this.restart();
  }

  private save(): void {
    this.settings = {
      can: this.enabled.can,
      uart: this.enabled.uart,
      autoScroll: this.autoScroll,
      newestFirst: this.newestFirst,
      names: this.names,
    };
    saveSettings(this.settings);
  }

  /** True while the list stands still: paused or showing a log file. */
  private get paused(): boolean {
    return this.snapshot !== undefined || this.imported !== undefined;
  }

  /** The lines of the list before filter and order. */
  private get source(): DebugLine[] {
    return this.imported?.lines ?? this.snapshot ?? this.lines;
  }

  /** The buses to read: checked and set up. */
  private get chosen(): DebugBus[] {
    return (["can", "uart"] as const).filter(
      (bus) => this.enabled[bus] && this.buses.includes(bus),
    );
  }

  private stop(): void {
    void this.unsubscribe?.then((unsubscribe) => unsubscribe?.());
    this.unsubscribe = undefined;
  }

  private restart(): void {
    this.stop();
    const buses = this.chosen;
    if (!this.hass || buses.length === 0) return;
    this.unsubscribe = this.hass.connection
      .subscribeMessage<{ lines: DebugLine[] }>(
        (message) => this.add(message.lines),
        { type: `${DOMAIN}/debug/subscribe`, buses },
      )
      .catch(() => undefined);
  }

  private add(lines: DebugLine[]): void {
    const all = [...this.lines, ...lines];
    this.lines = all.length > MAX_LINES ? all.slice(-MAX_LINES) : all;
    if (this.paused) this.missed += lines.length;
  }

  private toggleBus(bus: DebugBus, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.enabled = { ...this.enabled, [bus]: checked };
    this.save();
    this.restart();
  }

  private entityName = (key: string): string =>
    this.names === "name" ? (this.hass?.localize?.(key) ?? "") : "";

  /**
   * The lines shown, filtered, in the chosen order. The filter also finds the
   * keys while the names are shown.
   */
  private get shown(): { line: DebugLine; text: string }[] {
    const filter = this.filter.trim().toLowerCase();
    const shown = this.source
      .map((line) => ({
        line,
        text: formatLine(line, this.language, this.entityName),
      }))
      .filter(
        ({ line, text }) =>
          !filter ||
          text.toLowerCase().includes(filter) ||
          (line.values ?? []).some((value) => value.key.includes(filter)),
      );
    return this.newestFirst ? shown.reverse() : shown;
  }

  /** The head of the list: the devices of the file or of this instance. */
  private get head(): string[] {
    return formatDevice(
      this.imported ? this.imported.device : this.device,
      this.language,
    );
  }

  /** Copy the head and the lines in the order of the list. */
  private get text(): string {
    return [...this.head, ...this.shown.map(({ text }) => text)].join("\n");
  }

  private togglePause(): void {
    this.snapshot = this.paused ? undefined : this.lines;
    this.imported = undefined;
    this.missed = 0;
  }

  private clear(): void {
    this.lines = [];
    if (this.snapshot !== undefined) this.snapshot = [];
    if (this.imported !== undefined)
      this.imported = { ...this.imported, lines: [] };
    this.missed = 0;
  }

  private async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.text);
      this.copied = true;
      setTimeout(() => {
        this.copied = false;
      }, 2000);
    } catch {
      this.copied = false;
    }
  }

  /** Save all lines of the list (unfiltered, oldest first) as a log file. */
  private export(): void {
    const device = this.imported ? this.imported.device : this.device;
    const blob = new Blob([exportLog(this.source, device)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    link.href = url;
    link.download = `daikin-debug-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private stopSurvey(): void {
    void this.unsubscribeSurvey?.then((unsubscribe) => unsubscribe?.());
    this.unsubscribeSurvey = undefined;
    this.surveying = undefined;
  }

  /** Start the survey, or stop the running one. */
  private toggleSurvey(): void {
    if (!this.hass) return;
    if (this.surveying) {
      this.stopSurvey();
      this.surveyMessage = this.t("survey_aborted_cancelled");
      return;
    }
    this.surveying = { progress: 0, total: 256 };
    this.surveyMessage = undefined;
    this.unsubscribeSurvey = this.hass.connection
      .subscribeMessage<{
        progress?: number;
        total?: number;
        done?: boolean;
        survey?: Survey;
        aborted?: string;
      }>(
        (message) => {
          if (message.progress !== undefined) {
            this.surveying = {
              progress: message.progress,
              total: message.total ?? 256,
            };
          } else if (message.done) {
            this.device = { ...this.device, survey: message.survey ?? null };
            this.surveyMessage = this.t("survey_done");
            this.stopSurvey();
          } else if (message.aborted) {
            this.surveyMessage = this.t(`survey_aborted_${message.aborted}`);
            this.stopSurvey();
          }
        },
        { type: `${DOMAIN}/debug/survey` },
      )
      .catch((error: { code?: string }) => {
        this.surveying = undefined;
        this.surveyMessage = this.t(`survey_error_${error.code ?? "failed"}`);
        return undefined;
      });
  }

  private chooseImport(): void {
    this.importFile?.click();
  }

  /** Show a log file instead of the live lines; the live lines go on. */
  private async import(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const log = parseLog(await file.text());
      this.imported = {
        file: file.name,
        device: log.device,
        lines: log.lines.slice(-MAX_LINES),
      };
      this.snapshot = undefined;
      this.missed = 0;
      this.importError = false;
    } catch {
      this.importError = true;
    }
  }

  private checkbox(bus: DebugBus) {
    const present = this.buses.includes(bus);
    return html`<label class=${present ? "" : "absent"}>
      <input
        type="checkbox"
        .checked=${this.enabled[bus] && present}
        ?disabled=${!present}
        @change=${(event: Event) => this.toggleBus(bus, event)}
      />
      ${this.t(`${bus}_logs`)}
    </label>`;
  }

  protected override render() {
    const shown = this.shown;
    const paused = this.paused;
    return html`
      <div class="toolbar">
        <ha-menu-button
          .hass=${this.hass}
          .narrow=${this.narrow}
        ></ha-menu-button>
        <div class="title">Daikin Debugger</div>
      </div>
      <div class="controls">
        ${this.checkbox("can")} ${this.checkbox("uart")}
        <input
          class="filter"
          type="search"
          .value=${this.filter}
          placeholder=${this.t("filter")}
          @input=${(event: Event) => {
            this.filter = (event.target as HTMLInputElement).value;
          }}
        />
        <button type="button" class="pause" @click=${this.togglePause}>
          ${paused ? this.t("resume") : this.t("pause")}
        </button>
        <button type="button" class="clear" @click=${this.clear}>
          ${this.t("clear")}
        </button>
        <button type="button" class="copy" @click=${this.copy}>
          ${this.copied ? this.t("copied") : this.t("copy")}
        </button>
        <button type="button" class="export" @click=${this.export}>
          ${this.t("export")}
        </button>
        <button type="button" class="import" @click=${this.chooseImport}>
          ${this.t("import")}
        </button>
        ${
          this.buses.includes("uart")
            ? html`<button
                type="button"
                class="survey"
                @click=${this.toggleSurvey}
              >
                ${
                  this.surveying
                    ? this.t("survey_cancel")
                        .replace("{progress}", String(this.surveying.progress))
                        .replace("{total}", String(this.surveying.total))
                    : this.t("survey_start")
                }
              </button>`
            : nothing
        }
        <input
          class="import-file"
          type="file"
          accept=".json,application/json"
          hidden
          @change=${this.import}
        />
        <label>
          ${this.t("names")}
          <select
            class="names"
            .value=${this.names}
            @change=${(event: Event) => {
              this.names = (event.target as HTMLSelectElement)
                .value as NameMode;
              this.save();
            }}
          >
            <option value="name" ?selected=${this.names === "name"}>
              ${this.t("names_name")}
            </option>
            <option value="key" ?selected=${this.names === "key"}>
              ${this.t("names_key")}
            </option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            class="autoscroll"
            .checked=${this.autoScroll}
            @change=${(event: Event) => {
              this.autoScroll = (event.target as HTMLInputElement).checked;
              this.save();
            }}
          />
          ${this.t("autoscroll")}
        </label>
        <label>
          <input
            type="checkbox"
            class="newest-first"
            .checked=${this.newestFirst}
            @change=${(event: Event) => {
              this.newestFirst = (event.target as HTMLInputElement).checked;
              this.save();
            }}
          />
          ${this.t("newest_first")}
        </label>
      </div>
      ${this.notLoaded ? html`<p class="note">${this.t("not_loaded")}</p>` : ""}
      ${
        this.importError
          ? html`<p class="note">${this.t("import_error")}</p>`
          : ""
      }
      ${
        this.surveyMessage
          ? html`<p class="note survey-message">${this.surveyMessage}</p>`
          : ""
      }
      <div class="status">
        ${this.t("lines").replace("{count}", String(shown.length))}
        ${
          this.imported
            ? html` ·
              ${this.t("imported")
                .replace("{file}", this.imported.file)
                .replace("{count}", String(this.missed))}`
            : paused
              ? html` ·
                ${this.t("paused").replace("{count}", String(this.missed))}`
              : nothing
        }
      </div>
      <div class="list">
        ${this.head.map((text) => html`<div class="line device">${text}</div>`)}
        ${
          shown.length === 0
            ? html`<div class="empty">${this.t("empty")}</div>`
            : shown.map(
                // No whitespace around the text: the line keeps it (pre).
                ({ line, text }) =>
                  html`<div class=${lineClass(line)}>${text}</div>`,
              )
        }
      </div>
    `;
  }

  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100vh;
      background: var(--primary-background-color);
      color: var(--primary-text-color);
    }
    .toolbar {
      display: flex;
      align-items: center;
      height: var(--header-height, 56px);
      flex: none;
      padding: 0 12px;
      box-sizing: border-box;
      background: var(--app-header-background-color, var(--primary-color));
      color: var(--app-header-text-color, var(--text-primary-color));
      border-bottom: var(--app-header-border-bottom, none);
    }
    .title {
      flex: 1;
      margin-left: 12px;
      font-size: 20px;
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
      padding: 12px 16px 4px;
    }
    label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
    }
    label.absent {
      color: var(--disabled-text-color);
      cursor: default;
    }
    .filter {
      flex: 1;
      min-width: 160px;
      font: inherit;
      padding: 6px 10px;
      border-radius: 6px;
      border: 1px solid var(--divider-color);
      background: var(--card-background-color);
      color: var(--primary-text-color);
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
    .note {
      margin: 4px 16px;
      color: var(--error-color);
    }
    .status {
      padding: 0 16px 8px;
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .list {
      flex: 1;
      overflow: auto;
      margin: 0 16px 16px;
      padding: 8px;
      border-radius: 8px;
      background: var(--card-background-color);
      font-family: var(--code-font-family, monospace);
      font-size: 12px;
      line-height: 1.35;
    }
    .line {
      white-space: pre;
    }
    .line.device {
      color: var(--primary-color);
      white-space: pre-wrap;
    }
    .line.tx {
      color: var(--secondary-text-color);
    }
    .line.warning {
      color: var(--error-color);
    }
    .empty {
      color: var(--secondary-text-color);
    }
  `;
}
