"""Tests for the summary of the debug logs (scripts/analyze_logs.py)."""

import gzip
import importlib.util
import json
from pathlib import Path
import sys
from types import ModuleType
from typing import Any

import pytest

from sim.indoor import i_frame

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "analyze_logs.py"


@pytest.fixture(scope="module")
def analyze() -> ModuleType:
    """Load the script as a module."""
    spec = importlib.util.spec_from_file_location("analyze_logs", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules["analyze_logs"] = module
    spec.loader.exec_module(module)
    return module


def _hex(data: bytes) -> str:
    return data.hex(" ").upper()


def _log(device: dict[str, Any], lines: list[dict[str, Any]]) -> str:
    return json.dumps(
        {
            "format": "daikin_heat_pump_control.debug_log",
            "version": 1,
            "exported": "2026-11-29T18:00:00Z",
            "device": device,
            "lines": lines,
        }
    )


def _rx(data: bytes, **fields: Any) -> dict[str, Any]:
    return {
        "bus": "uart",
        "dir": "rx",
        "time": 0,
        "esp": 0,
        "data": _hex(data),
        **fields,
    }


def _survey(registers: dict[str, Any]) -> dict[str, Any]:
    return {"at": "2026-11-29T18:00:00Z", "protocol": "i", "registers": registers}


def test_report(analyze: ModuleType, tmp_path: Path, capsys: Any) -> None:
    """Logs are grouped by device; surveys side by side, bytes summed up."""
    device = {
        "indoor_unit": "141575",
        "outdoor_unit": "ERGA08EAV3",
        "uart_protocol": "auto",
        "uart_detected_protocol": "i",
        "rocon_software": "366-02 G",
    }
    first = _survey(
        {
            "00": {"result": "answer", "length": 13},
            "01": {"result": "nak"},
            "02": {"result": "none"},
            "63": {"result": "answer", "length": 14},
        }
    )
    second = _survey(
        {
            "00": {"result": "answer", "length": 13},
            "01": {"result": "nak"},
            "02": {"result": "none"},
            "63": {"result": "nak"},
        }
    )
    lines = [
        _rx(i_frame(0x61, bytes((0x80, 0x00, 0x25)))),
        _rx(i_frame(0x61, bytes((0x80, 0x00, 0x2B)))),
        _rx(i_frame(0x61, bytes((0x80, 0x01)))),
        _rx(i_frame(0x63, bytes((0x01,)) * 3), event={"kind": "survey_answer"}),
        _rx(b"\x15\xea", event={"kind": "nak"}),
        _rx(b"\x40\x61\x09"),
        {"bus": "can", "dir": "rx", "time": 0, "esp": 0, "data": "D2 00"},
        {"bus": "uart", "dir": "tx", "time": 0, "esp": 0, "data": "03 40 61 5B"},
    ]
    folder = tmp_path / "devices"
    (folder / "maik").mkdir(parents=True)
    (folder / "jens.json").write_text(_log({**device, "survey": first}, lines))
    (folder / "maik" / "a.json").write_text(_log({**device, "survey": second}, []))
    (folder / "other.json").write_text(
        _log({"indoor_model": "141532", "uart_protocol": "s"}, [_rx(bytes(18))])
    )
    (folder / "broken.json").write_text("{")
    (folder / "broken.json.gz").write_bytes(b"no gzip")
    (folder / "maik" / "b.json.gz").write_bytes(
        gzip.compress(_log({**device, "survey": second}, []).encode())
    )
    (folder / "foreign.json").write_text('{"format": "other"}')
    (folder / "newer.json").write_text(
        _log({"indoor_unit": "999999"}, []).replace('"version": 1', '"version": 2')
    )

    out = tmp_path / "report.md"
    assert analyze.main([str(folder), "--out", str(out)]) == 0
    text = out.read_text()
    assert "## 141575 / ERGA08EAV3 (protocol i, controller 366-02 G)" in text
    assert "Logs: jens.json, maik/a.json, maik/b.json.gz" in text
    assert "| 00 | answer 13 | answer 13 |" in text
    assert "| 63 | answer 14 | nak | nak | **differs**" in text
    assert "Same NAK / no answer in every survey: 01-02" in text
    assert "### Register 0x61: 3 frames, payload 2, 3 bytes" in text
    assert "| 0 | constant 0x80 |" in text
    assert "| 1 | 0x00..0x01, 2 values |" in text
    assert "| 2 | 0x25..0x2B, 2 values |" in text
    assert "### Register 0x63: 1 frames" in text
    # Logs of the free text field of earlier versions keep their indoor unit.
    assert "## 141532 / ? (protocol s, controller ?)" in text
    assert "No survey." in text
    assert "### Register 0x00: 1 frames, payload 16 bytes" in text
    assert "999999" not in text

    assert analyze.main([str(tmp_path / "empty")]) == 0
    assert "No logs found." in capsys.readouterr().out


def test_states(analyze: ModuleType, tmp_path: Path) -> None:
    """Frames are split by the state of the heat pump at their time."""

    def state(bus: str, key: str, value: str) -> dict[str, Any]:
        return {
            "bus": bus,
            "dir": "rx",
            "time": 0,
            "esp": 0,
            "data": "D2",
            "values": [{"key": key, "name": "", "value": value}],
        }

    lines = [
        _rx(i_frame(0x62, bytes((1,))), event={"kind": "unknown", "register": "62"}),
        state("can", "mode_of_operating", "heating"),
        _rx(i_frame(0x62, bytes((2,)))),
        state("can", "mode_of_operating", "hot_water"),
        _rx(i_frame(0x62, bytes((3,)))),
        _rx(i_frame(0x62, bytes((4,)))),
        state("uart", "defrost_operation", "on"),
        _rx(i_frame(0x62, bytes((5,)))),
        state("can", "mode_of_operating", "standby"),
        state("uart", "defrost_operation", "off"),
        _rx(i_frame(0x62, bytes((6,)))),
    ]
    folder = tmp_path / "devices"
    folder.mkdir()
    (folder / "a.json").write_text(_log({"uart_detected_protocol": "i"}, lines))
    text = analyze.report(analyze.load(folder))
    assert (
        "### Register 0x62: 6 frames (heating 1, hot water 2, defrost 1, standby 1), "
        "payload 1 bytes"
    ) in text
    assert "| Byte | All | Heating | Hot water | Defrost | Standby |" in text
    assert (
        "| 0 | 0x01..0x06, 6 values | constant 0x02 | 0x03..0x04, 2 values | "
        "constant 0x05 | constant 0x06 |"
    ) in text
    uart_only = [
        state("uart", "mode_of_operating", "heating_hot_water"),
        state("uart", "3_way_valve", "hot_water"),
    ]
    values: dict[tuple[str, str], str] = {}
    for line in uart_only:
        value = line["values"][0]
        values[("uart", value["key"])] = value["value"]
    assert analyze.pump_state(values) == "hot_water"
    values[("uart", "3_way_valve")] = "heating"
    assert analyze.pump_state(values) == "heating"
    values[("uart", "mode_of_operating")] = "standby"
    assert analyze.pump_state(values) == "standby"
    assert analyze.pump_state({}) == "unknown"


def test_ranges(analyze: ModuleType) -> None:
    """Neighbouring registers are joined."""
    assert analyze.ranges(["01", "02", "03", "05", "0A", "0B"]) == "01-03, 05, 0A-0B"
    assert analyze.ranges(["FF"]) == "FF"
    assert analyze.ranges([]) == ""


def test_frame_of(analyze: ModuleType) -> None:
    """Only complete answers count as frames."""
    assert analyze.frame_of(_hex(i_frame(0x10, b"\x01")), "i") == (0x10, b"\x01")
    assert analyze.frame_of("40 10", "i") is None
    assert analyze.frame_of("41 10 03 00 00", "i") is None
    assert analyze.frame_of("53 01 02", "s") == (0x53, b"\x01")
    assert analyze.frame_of("53", "s") is None
    assert analyze.frame_of("53 01 02", "?") is None
