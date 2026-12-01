"""Summarize debug logs of the integration per heat pump.

Development only. Reads every exported log (`*.json`, or `*.json.gz` from a
long recording; format `daikin_heat_pump_control.debug_log`) below a folder,
by default `data/devices/`, groups them by device (indoor and outdoor unit,
UART protocol) and writes a Markdown report:

- the surveys of the UART registers side by side (answer with length, NAK or
  no answer), registers that differ between the logs marked;
- per UART register of the recorded traffic (also the extra registers of a long
  recording), per byte of the payload: constant (its value) or changing (range
  and number of different values), in all frames and split by the state of
  the heat pump at the time of the frame (heating, hot water, defrost,
  standby), taken from the decoded values of the same file.

Usage: python scripts/analyze_logs.py [folder] [--out report.md]
"""

import argparse
from collections import defaultdict
from dataclasses import dataclass, field
import gzip
import json
from pathlib import Path
import sys
from typing import Any

LOG_FORMAT = "daikin_heat_pump_control.debug_log"
# Newest format version this script reads; newer fields are passed over.
LOG_VERSION = 1
DEFAULT_FOLDER = Path(__file__).resolve().parent.parent / "data" / "devices"
I_ANSWER = 0x40


@dataclass(frozen=True, slots=True)
class DeviceKey:
    """What tells the heat pumps apart in the report."""

    indoor_unit: str
    outdoor_unit: str
    protocol: str
    software: str = "?"

    def title(self) -> str:
        """Return the heading of the device."""
        return (
            f"{self.indoor_unit} / {self.outdoor_unit} (protocol {self.protocol}, "
            f"controller {self.software})"
        )


@dataclass(slots=True)
class Device:
    """The logs of one device."""

    files: list[str] = field(default_factory=list)
    surveys: dict[str, dict[str, Any]] = field(default_factory=dict)
    # Register -> (state of the heat pump, payload) of the received frames.
    frames: dict[int, list[tuple[str, bytes]]] = field(
        default_factory=lambda: defaultdict(list)
    )


def _text(value: object) -> str:
    return str(value) if value else "?"


def device_key(device: dict[str, Any]) -> DeviceKey:
    """Return the key of the device of a log head."""
    survey = device.get("survey") or {}
    protocol = (
        device.get("uart_detected_protocol")
        or survey.get("protocol")
        or device.get("uart_protocol")
    )
    return DeviceKey(
        indoor_unit=_text(device.get("indoor_unit") or device.get("indoor_model")),
        outdoor_unit=_text(device.get("outdoor_unit")),
        protocol=_text(protocol),
        software=_text(device.get("rocon_software")),
    )


HEATING = "heating"
HOT_WATER = "hot_water"
DEFROST = "defrost"
STANDBY = "standby"
UNKNOWN = "unknown"
STATES = (HEATING, HOT_WATER, DEFROST, STANDBY)
STATE_TITLES = {
    HEATING: "Heating",
    HOT_WATER: "Hot water",
    DEFROST: "Defrost",
    STANDBY: "Standby",
}
# Kinds of lines whose bytes are no answer of a register.
NO_FRAME_KINDS = frozenset({"dropped", "detection", "nak", "overflow"})


def pump_state(values: dict[tuple[str, str], str]) -> str:
    """Return the state of the heat pump from the latest decoded values.

    The operating state of CAN wins; without it the UART operating state,
    3-way valve and defrost bit tell.
    """
    can_mode = values.get(("can", "mode_of_operating"))
    uart_mode = values.get(("uart", "mode_of_operating"))
    if can_mode == "defrosting" or values.get(("uart", "defrost_operation")) == "on":
        return DEFROST
    if can_mode is not None:
        return {"heating": HEATING, "hot_water": HOT_WATER}.get(can_mode, STANDBY)
    if uart_mode is not None:
        if (
            values.get(("uart", "3_way_valve")) == "hot_water"
            or uart_mode == "hot_water"
        ):
            return HOT_WATER
        if uart_mode in ("heating", "heating_hot_water"):
            return HEATING
        return STANDBY
    return UNKNOWN


def frame_of(data: str, protocol: str) -> tuple[int, bytes] | None:
    """Return register and payload of a received UART answer, if it is one."""
    raw = bytes.fromhex(data.replace(" ", ""))
    if protocol == "i":
        if len(raw) < 4 or raw[0] != I_ANSWER or len(raw) != 2 + raw[2]:
            return None
        return raw[1], raw[3:-1]
    if protocol == "s" and len(raw) >= 2:
        return raw[0], raw[1:-1]
    return None


def load(folder: Path) -> dict[DeviceKey, Device]:
    """Read the logs below a folder; files of another format are skipped."""
    devices: dict[DeviceKey, Device] = defaultdict(Device)
    paths = sorted([*folder.rglob("*.json"), *folder.rglob("*.json.gz")])
    for path in paths:
        try:
            data = path.read_bytes()
            if path.suffix == ".gz":
                data = gzip.decompress(data)
            log = json.loads(data.decode("utf-8"))
        except OSError, EOFError, UnicodeDecodeError, ValueError:
            continue
        if not isinstance(log, dict) or log.get("format") != LOG_FORMAT:
            continue
        version = log.get("version")
        if not isinstance(version, int) or version > LOG_VERSION:
            continue
        head = log.get("device") or {}
        key = device_key(head)
        device = devices[key]
        name = str(path.relative_to(folder))
        device.files.append(name)
        if survey := head.get("survey"):
            device.surveys[name] = survey
        values: dict[tuple[str, str], str] = {}
        for line in log.get("lines", []):
            bus = line.get("bus")
            for value in line.get("values") or ():
                values[(str(bus), str(value.get("key")))] = str(value.get("value"))
            if bus != "uart" or line.get("dir") != "rx":
                continue
            kind = (line.get("event") or {}).get("kind")
            if kind in NO_FRAME_KINDS or not line.get("data"):
                continue
            if (frame := frame_of(line["data"], key.protocol)) is not None:
                device.frames[frame[0]].append((pump_state(values), frame[1]))
    return dict(devices)


def _survey_cell(entry: dict[str, Any] | None) -> str:
    if entry is None:
        return ""
    if entry.get("result") == "answer":
        length = entry.get("length")
        return "answer" if length is None else f"answer {length}"
    return str(entry.get("result"))


def ranges(registers: list[str]) -> str:
    """Return registers (two hex digits, sorted) as ranges, e.g. `01-0F, 11`."""
    parts: list[str] = []
    numbers = [int(register, 16) for register in registers]
    start = previous = numbers[0] if numbers else 0
    for number in [*numbers[1:], None]:
        if number is not None and number == previous + 1:
            previous = number
            continue
        parts.append(
            f"{start:02X}" if start == previous else f"{start:02X}-{previous:02X}"
        )
        if number is not None:
            start = previous = number
    return ", ".join(parts) if numbers else ""


def survey_table(surveys: dict[str, dict[str, Any]]) -> list[str]:
    """Return the surveys side by side; registers without any answer are summed up."""
    names = list(surveys)
    registers = sorted(
        {register for survey in surveys.values() for register in survey["registers"]}
    )
    rows: list[str] = []
    silent: list[str] = []
    for register in registers:
        cells = [
            _survey_cell(surveys[name]["registers"].get(register)) for name in names
        ]
        if all(cell in ("nak", "none", "") for cell in cells) and len(set(cells)) == 1:
            silent.append(register)
            continue
        mark = " **differs**" if len(set(cells)) > 1 else ""
        rows.append(f"| {register} | {' | '.join(cells)} |{mark}")
    lines = [
        f"| Register | {' | '.join(names)} |",
        f"|---|{'---|' * len(names)}",
        *rows,
    ]
    if silent:
        lines += ["", f"Same NAK / no answer in every survey: {ranges(silent)}"]
    return lines


def _byte_cell(payloads: list[bytes], index: int) -> str:
    """Return whether a byte is constant or changes in the payloads."""
    distinct = sorted({payload[index] for payload in payloads if len(payload) > index})
    if not distinct:
        return ""
    if len(distinct) == 1:
        return f"constant 0x{distinct[0]:02X}"
    return f"0x{distinct[0]:02X}..0x{distinct[-1]:02X}, {len(distinct)} values"


def byte_rows(frames: list[tuple[str, bytes]]) -> list[str]:
    """Return per byte whether it is constant or changes: all, then per state."""
    payloads = [payload for _, payload in frames]
    by_state = {
        state: [payload for frame_state, payload in frames if frame_state == state]
        for state in STATES
    }
    rows: list[str] = []
    for index in range(max(len(payload) for payload in payloads)):
        cells = [
            _byte_cell(payloads, index),
            *(_byte_cell(by_state[state], index) for state in STATES),
        ]
        rows.append(f"| {index} | {' | '.join(cells)} |")
    return rows


def report(devices: dict[DeviceKey, Device]) -> str:
    """Return the report in Markdown."""
    out = ["# Debug logs", ""]
    if not devices:
        out.append("No logs found.")
    for key, device in sorted(devices.items(), key=lambda item: item[0].title()):
        out += [f"## {key.title()}", "", f"Logs: {', '.join(device.files)}", ""]
        if device.surveys:
            out += ["### Survey", "", *survey_table(device.surveys), ""]
        else:
            out += ["No survey.", ""]
        titles = " | ".join(STATE_TITLES[state] for state in STATES)
        for register in sorted(device.frames):
            frames = device.frames[register]
            lengths = sorted({len(payload) for _, payload in frames})
            counts = ", ".join(
                f"{STATE_TITLES[state].lower()} {count}"
                for state in STATES
                if (count := sum(1 for frame in frames if frame[0] == state))
            )
            out += [
                f"### Register 0x{register:02X}: {len(frames)} frames"
                f"{f' ({counts})' if counts else ''}, "
                f"payload {', '.join(map(str, lengths))} bytes",
                "",
                f"| Byte | All | {titles} |",
                f"|---|---|{'---|' * len(STATES)}",
                *byte_rows(frames),
                "",
            ]
    return "\n".join(out).rstrip() + "\n"


def main(argv: list[str] | None = None) -> int:
    """Write the report of the logs below a folder."""
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("folder", nargs="?", type=Path, default=DEFAULT_FOLDER)
    parser.add_argument("--out", type=Path, help="file for the report")
    args = parser.parse_args(argv)
    text = report(load(args.folder))
    if args.out is None:
        sys.stdout.write(text)
    else:
        args.out.write_text(text, encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
