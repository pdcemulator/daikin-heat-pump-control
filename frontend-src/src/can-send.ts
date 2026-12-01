import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";

import { bundleLanguage, localize } from "./localize";
import type { HomeAssistant } from "./types";
import { DOMAIN } from "./view";

/** Length of a CAN frame of the RoCon. */
const FRAME_LENGTH = 7;
/** Byte 2 of a frame with a long register. */
const LONG_REGISTER = 0xfa;
/** Low nibble of byte 0 of a read request. */
const KIND_READ = 1;
/** Sent messages kept on the page. */
export const MAX_RESULTS = 50;

/** First fault of a typed read request. */
export type RequestFault =
  | "empty"
  | "character"
  | "incomplete_byte"
  | "not_read"
  | "too_long"
  | "too_short"
  | "long_register_short";

/**
 * Check a read request written as hex bytes, e.g. `31 00 FA 01 99`, by the
 * rules of the backend: the frame filled with zeros to seven bytes, or the
 * first fault.
 */
export function parseReadRequest(
  text: string,
): { frame: number[] } | { fault: RequestFault } {
  const tokens = text.replace(/,/g, " ").split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { fault: "empty" };
  let digits = "";
  for (const token of tokens) {
    const part =
      token.slice(0, 2).toLowerCase() === "0x" ? token.slice(2) : token;
    if (!/^[0-9a-fA-F]*$/.test(part)) return { fault: "character" };
    if (part.length === 0 || part.length % 2)
      return { fault: "incomplete_byte" };
    digits += part;
  }
  const data: number[] = [];
  for (let index = 0; index < digits.length; index += 2) {
    data.push(parseInt(digits.slice(index, index + 2), 16));
  }
  if (((data[0] ?? 0) & 0x0f) !== KIND_READ) return { fault: "not_read" };
  if (data.length > FRAME_LENGTH) return { fault: "too_long" };
  if (data.length < 3) return { fault: "too_short" };
  if (data[2] === LONG_REGISTER && data.length < 5) {
    return { fault: "long_register_short" };
  }
  while (data.length < FRAME_LENGTH) data.push(0);
  return { frame: data };
}

/** Bytes as `31 00 FA …`. */
export function formatBytes(data: number[]): string {
  return data
    .map((byte) => byte.toString(16).toUpperCase().padStart(2, "0"))
    .join(" ");
}

/** The data word of an answer: bytes 5-6 of a long, 3-4 of a short register. */
export function answerWord(
  data: string,
): { unsigned: number; signed: number } | undefined {
  const bytes = data.split(/\s+/).map((byte) => parseInt(byte, 16));
  const offset = bytes[2] === LONG_REGISTER ? 5 : 3;
  const high = bytes[offset];
  const low = bytes[offset + 1];
  if (high === undefined || low === undefined) return undefined;
  const unsigned = (high << 8) | low;
  return {
    unsigned,
    signed: unsigned & 0x8000 ? unsigned - 0x10000 : unsigned,
  };
}

interface AnswerValue {
  key: string;
  name: string;
  value: string;
}

/** A sent message and its outcome. */
export interface SendResult {
  time: number;
  sent: string;
  answer?: { can_id: string; data: string; values: AnswerValue[] } | null;
  error?: string;
}

/** Key of the section settings in the local storage of the browser. */
export const CAN_SEND_KEY = "daikin_heat_pump_control.can_send";

interface SectionSettings {
  open: boolean;
  text: string;
}

/** Return the stored section settings; broken entries get the default. */
export function loadCanSend(storage: Storage = localStorage): SectionSettings {
  let stored: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(CAN_SEND_KEY) ?? "{}");
    if (parsed && typeof parsed === "object") {
      stored = parsed as Record<string, unknown>;
    }
  } catch {
    // Unreadable: the defaults apply.
  }
  return {
    open: stored.open === true,
    text: typeof stored.text === "string" ? stored.text : "",
  };
}

function saveCanSend(settings: SectionSettings): void {
  try {
    localStorage.setItem(CAN_SEND_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked.
  }
}

/**
 * Send CAN read requests (development builds only): a button that opens the
 * section, inside the text field, the send button and the sent messages.
 */
export class DaikinDebuggerCanSend extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() private open = loadCanSend().open;
  @state() private text = loadCanSend().text;
  @state() private sending = false;
  @state() private results: SendResult[] = [];

  private get language(): string {
    return bundleLanguage(this.hass?.locale?.language ?? this.hass?.language);
  }

  private t(key: string): string {
    return localize(this.language, `debugger.can_send_${key}`);
  }

  private save(): void {
    saveCanSend({ open: this.open, text: this.text });
  }

  private get parsed(): ReturnType<typeof parseReadRequest> {
    return parseReadRequest(this.text);
  }

  private async send(): Promise<void> {
    const parsed = this.parsed;
    if (!this.hass || this.sending || !("frame" in parsed)) return;
    this.sending = true;
    const data = formatBytes(parsed.frame);
    let result: SendResult;
    try {
      const answer = await this.hass.callWS<Omit<SendResult, "time">>({
        type: `${DOMAIN}/debug/can/send`,
        data,
      });
      result = { time: Date.now(), ...answer };
    } catch (error) {
      const code = (error as { code?: string }).code ?? "failed";
      const known = [
        "not_master",
        "unavailable",
        "not_sent",
        "not_dev",
        "no_can",
        "not_loaded",
        "invalid",
      ];
      result = {
        time: Date.now(),
        sent: `680#${data}`,
        error: this.t(`error_${known.includes(code) ? code : "failed"}`),
      };
    }
    this.results = [result, ...this.results].slice(0, MAX_RESULTS);
    this.sending = false;
  }

  private valueName(value: AnswerValue): string {
    return (value.name && this.hass?.localize?.(value.name)) || value.key;
  }

  private renderAnswer(result: SendResult) {
    if (result.error) return html`<span class="warning">${result.error}</span>`;
    const answer = result.answer;
    if (!answer) return html`<span class="muted">${this.t("no_answer")}</span>`;
    const word = answerWord(answer.data);
    return html`${answer.can_id}#${answer.data}
    ${
      word
        ? html`<br /><span class="muted"
              >${this.t("word")
                .replace("{unsigned}", String(word.unsigned))
                .replace("{signed}", String(word.signed))}</span
            >`
        : nothing
    }
    ${answer.values.map(
      (value) =>
        html`<br /><span class="value"
            >${this.valueName(value)}: ${value.value}</span
          >`,
    )}`;
  }

  private renderResults() {
    if (this.results.length === 0) {
      return html`<p class="empty">${this.t("empty")}</p>`;
    }
    return html`<table>
      <thead>
        <tr>
          <th>${this.t("col_time")}</th>
          <th>${this.t("col_sent")}</th>
          <th>${this.t("col_answer")}</th>
        </tr>
      </thead>
      <tbody>
        ${this.results.map(
          (result) =>
            html`<tr
              class="result"
              title=${this.t("reuse")}
              @click=${() => {
                this.text = result.sent.replace(/^[0-9A-F]{3}#/, "");
                this.save();
              }}
            >
              <td>
                ${new Date(result.time).toLocaleTimeString(this.language)}
              </td>
              <td class="frame">${result.sent}</td>
              <td class="frame">${this.renderAnswer(result)}</td>
            </tr>`,
        )}
      </tbody>
    </table>`;
  }

  protected override render() {
    const parsed = this.parsed;
    const fault =
      "fault" in parsed && this.text.trim() ? parsed.fault : undefined;
    return html`
      <button
        type="button"
        class="section"
        @click=${() => {
          this.open = !this.open;
          this.save();
        }}
      >
        ${this.open ? "▾" : "▸"} ${this.t("title")}
      </button>
      ${
        this.open
          ? html`<fieldset>
              <legend>${this.t("title")}</legend>
              <p class="hint">${this.t("hint")}</p>
              <div class="row">
                <label>
                  ${this.t("label")}
                  <input
                    class="frame-input ${fault ? "invalid" : ""}"
                    type="text"
                    spellcheck="false"
                    autocomplete="off"
                    placeholder="31 00 FA 01 99"
                    .value=${this.text}
                    @input=${(event: Event) => {
                      this.text = (event.target as HTMLInputElement).value;
                      this.save();
                    }}
                    @keydown=${(event: KeyboardEvent) => {
                      if (event.key === "Enter") void this.send();
                    }}
                  />
                </label>
                <button
                  type="button"
                  class="send"
                  ?disabled=${!("frame" in parsed) || this.sending}
                  @click=${this.send}
                >
                  ${this.t("send")}
                </button>
              </div>
              ${
                fault
                  ? html`<p class="warning fault">
                      ${this.t(`fault_${fault}`)}
                    </p>`
                  : "frame" in parsed
                    ? html`<p class="preview">
                        ${this.t("preview").replace(
                          "{frame}",
                          `680#${formatBytes(parsed.frame)}`,
                        )}
                      </p>`
                    : nothing
              }
              ${this.renderResults()}
            </fieldset>`
          : nothing
      }
    `;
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
      border-color: var(--disabled-text-color, #9e9e9e);
      opacity: 0.6;
      cursor: default;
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
    }
    label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    input {
      font: inherit;
      font-family: var(--code-font-family, monospace);
      width: 18em;
      padding: 4px 8px;
      border: 1px solid var(--divider-color);
      border-radius: 4px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
    }
    input.invalid {
      border-color: var(--error-color);
      outline-color: var(--error-color);
    }
    p {
      margin: 8px 0 0;
    }
    .hint,
    .empty,
    .muted,
    .preview {
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .warning {
      color: var(--error-color);
    }
    p.warning {
      font-size: 13px;
    }
    table {
      width: 100%;
      margin-top: 8px;
      border-collapse: collapse;
      font-size: 13px;
    }
    th,
    td {
      padding: 4px 8px 4px 0;
      text-align: left;
      vertical-align: top;
      border-bottom: 1px solid var(--divider-color);
    }
    td.frame {
      font-family: var(--code-font-family, monospace);
    }
    tr.result {
      cursor: pointer;
    }
    tr.result:hover {
      background: var(--secondary-background-color);
    }
  `;
}
