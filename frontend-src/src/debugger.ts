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
  /** True for a value of the table that this unit has not shown yet. */
  unconfirmed?: boolean;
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
  indoor_unit?: string | null;
  /** Label of the indoor unit of the selection. */
  indoor_unit_name?: string | null;
  outdoor_unit?: string | null;
  uart_protocol?: string | null;
  uart_detected_protocol?: string | null;
  indoor_unit_protocol?: string | null;
  rocon_software?: string | null;
  rocon_c0b4?: number | null;
  master?: boolean | null;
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
    text += ` | ${name}: ${value.value}${value.unconfirmed ? " (?)" : ""}`;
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

/** Lines of text of the head of a copy: models, selection, bridges and survey. */
export function formatDevice(
  device: DebugDevice | undefined,
  language: string,
): string[] {
  const t = (key: string): string => localize(language, `debugger.${key}`);
  if (!device) return [];
  const value = (text: string | null | undefined): string =>
    text || t("device_unknown");
  const masterText = (master: boolean | null | undefined): string =>
    master === true
      ? t("yes")
      : master === false
        ? t("no")
        : t("device_unknown");
  const protocol =
    `${value(device.uart_protocol)}` +
    (device.uart_detected_protocol
      ? ` (${t("device_detected")} ${device.uart_detected_protocol})`
      : device.indoor_unit_protocol
        ? ` (${t("device_from_indoor")} ${device.indoor_unit_protocol})`
        : "");
  const lines = [
    `${t("device_indoor")}: ` +
      `${value(device.indoor_unit_name ?? device.indoor_unit)} · ` +
      `${t("device_outdoor")}: ${value(device.outdoor_unit)} · ` +
      `${t("device_protocol")}: ${protocol} · ` +
      `${t("device_master")}: ${masterText(device.master)}`,
    [
      `${t("device_integration")} ${value(device.integration)}`,
      ...(device.rocon_software
        ? [`${t("device_controller")} ${device.rocon_software}`]
        : []),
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
  // Newer fields are passed over; only a newer format version is refused.
  if (
    log.format !== LOG_FORMAT ||
    typeof log.version !== "number" ||
    log.version > LOG_VERSION
  ) {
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

/** Return the text of a log file; `.gz` files are decompressed. */
export async function readFile(file: File): Promise<string> {
  if (!file.name.endsWith(".gz")) return file.text();
  const stream = file.stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

/** The bytes of a log file compressed with gzip (as they are or compressed). */
export async function gzipped(file: Blob): Promise<Blob> {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (head[0] === 0x1f && head[1] === 0x8b) return file;
  const stream = file.stream().pipeThrough(new CompressionStream("gzip"));
  return new Response(stream).blob();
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
  /** True in a development build of Home Assistant. */
  @state() private dev = false;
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
  @state() private importError = false;
  /** Why the import did not reach the data store (charts). */
  @state() private uploadError?: string;
  @state() private notLoaded = false;
  @state() private copied = false;

  @query(".list") private list?: HTMLElement;
  @query(".import-file") private importFile?: HTMLInputElement;

  private loaded = false;
  private unsubscribe?: Promise<UnsubscribeFunc | undefined>;

  private get language(): string {
    return bundleLanguage(this.hass?.locale?.language ?? this.hass?.language);
  }

  private t(key: string): string {
    return localize(this.language, `debugger.${key}`);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stop();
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
    await this.loadInfo();
    this.restart();
  }

  /** Read the buses and the device head. */
  private loadInfo = async (): Promise<void> => {
    if (!this.hass) return;
    try {
      const result = await this.hass.callWS<{
        buses: DebugBus[];
        device?: DebugDevice;
        dev?: boolean;
      }>({
        type: `${DOMAIN}/debug/info`,
      });
      this.buses = result.buses;
      this.device = result.device;
      this.dev = result.dev === true;
      this.notLoaded = false;
    } catch {
      this.notLoaded = true;
    }
  };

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

  /** Buses read before a recording was loaded into the data store. */
  private liveBuses?: Record<DebugBus, boolean>;

  /** A recording replaced the live data: the live log stops as well. */
  private storeLoaded(): void {
    this.liveBuses ??= this.enabled;
    this.enabled = { can: false, uart: false };
    this.save();
    this.restart();
  }

  /** Back to live: the buses read before come back, an imported log goes. */
  private storeLive(): void {
    this.imported = undefined;
    this.snapshot = undefined;
    this.enabled = this.liveBuses ?? { can: true, uart: true };
    this.liveBuses = undefined;
    this.save();
    this.restart();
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

  /** The head of the copy: the devices of the file or of this instance. */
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
    if (this.imported !== undefined && this.liveBuses !== undefined) {
      // leaving the imported log: the data store goes back to live as well
      void this.hass
        ?.callWS({ type: `${DOMAIN}/debug/store/clear` })
        .catch(() => undefined);
      this.storeLive();
    }
    this.snapshot = this.paused ? undefined : this.lines;
    this.imported = undefined;
    this.missed = 0;
  }

  private clear(): void {
    // Live: the data store of the integration (charts) is emptied as well.
    if (this.imported === undefined)
      void this.hass
        ?.callWS({ type: `${DOMAIN}/debug/store/clear` })
        .catch(() => undefined);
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
      const log = parseLog(await readFile(file));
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
      return;
    }
    await this.upload(file);
  }

  /**
   * Load the log file into the data store of the integration as well (charts);
   * like a loaded recording it replaces the live data.
   */
  private async upload(file: File): Promise<void> {
    this.uploadError = undefined;
    if (!this.hass?.fetchWithAuth) return;
    try {
      const response = await this.hass.fetchWithAuth(
        `/api/${DOMAIN}/debug/import?name=${encodeURIComponent(file.name)}`,
        { method: "POST", body: await gzipped(file) },
      );
      if (!response.ok) {
        this.uploadError = (await response.text()) || String(response.status);
        return;
      }
    } catch {
      this.uploadError = "failed";
      return;
    }
    this.storeLoaded();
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
        <input
          class="import-file"
          type="file"
          accept=".json,.gz,application/json,application/gzip"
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
      <daikin-debugger-recordings
        .hass=${this.hass}
        @recording-finished=${this.loadInfo}
        @store-loaded=${this.storeLoaded}
      ></daikin-debugger-recordings>
      <daikin-debugger-charts
        .hass=${this.hass}
        .names=${this.names}
        @store-live=${this.storeLive}
      ></daikin-debugger-charts>
      ${
        this.dev && this.buses.includes("can")
          ? html`<daikin-debugger-can-send
              .hass=${this.hass}
            ></daikin-debugger-can-send>`
          : ""
      }
      ${this.notLoaded ? html`<p class="note">${this.t("not_loaded")}</p>` : ""}
      ${
        this.importError
          ? html`<p class="note">${this.t("import_error")}</p>`
          : ""
      }
      ${
        this.uploadError
          ? html`<p class="note">
              ${this.t("upload_error").replace("{reason}", this.uploadError)}
            </p>`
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
    /* The page scrolls when the open sections (charts) are high; the list
       keeps at least half the screen and scrolls inside. */
    :host {
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow-y: auto;
      background: var(--primary-background-color);
      color: var(--primary-text-color);
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 2;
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
      flex: 1 0 0;
      min-height: 50vh;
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
