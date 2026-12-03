// Colour themes of the layouts. Every layout is built once per theme.
//   bg/panel: background and panels, line: outlines, hot/cold: refrigerant, warm: water parts,
//   text/acc: text and accents, box/boxLine: value boxes, txt/lbl: value and label text.
// state: colours of the states (EEV glow, "not available", on/off, error, idle parts).
// water: palette of the water temperatures (cold, middle, hot).
// compressor: colour of the compressor symbol.

const LIGHT_STATE = {
  glowFill: "#f5b800",
  glowStroke: "#e07b00",
  glow: "rgba(240,140,20,.5)",
  na: "#d97706",
  on: "#a67c00",
  off: "#6b7a90",
  err: "#d63a3a",
  idle: "#9aa5b8",
};
const DARK_STATE = {
  glowFill: "#ffd34d",
  glowStroke: "#ffa31a",
  glow: "rgba(255,170,40,.55)",
  na: "#ff9f1a",
  on: "#ffd166",
  off: "#9aa5b8",
  err: "#ff5a5a",
  idle: "#6f7a8c",
};
const LIGHT_WATER = ["#2f62e0", "#ee8a1c", "#e0301c"];
const DARK_WATER = ["#3b6df0", "#f5a040", "#f0452c"];

export const THEMES = [
  {
    id: "dark",
    name: "Glass Dark",
    bg: "#1b2230",
    panel: "#2a3446",
    line: "#8fa3c7",
    hot: "#ff6b4a",
    cold: "#4aa8ff",
    warm: "#ff9f43",
    text: "#e8eefc",
    acc: "#ffd166",
    box: "#243044",
    boxLine: "#3b4a66",
    txt: "#e8eefc",
    lbl: "#9fb0d0",
    state: DARK_STATE,
    water: DARK_WATER,
    compressor: "#e48a60",
  },
  {
    id: "light",
    name: "Glass Light",
    bg: "#f3f5f9",
    panel: "#ffffff",
    line: "#5b6b88",
    hot: "#e5484d",
    cold: "#2f7de1",
    warm: "#f08a24",
    text: "#1c2433",
    acc: "#b38600",
    box: "#ffffff",
    boxLine: "#c9d2e3",
    txt: "#1c2433",
    lbl: "#5b6b88",
    state: LIGHT_STATE,
    water: LIGHT_WATER,
    compressor: "#c0603a",
  },
  {
    id: "petrol",
    name: "Glass Petrol",
    bg: "#0f2a2e",
    panel: "#17393f",
    line: "#7fc8c4",
    hot: "#ff7b5c",
    cold: "#38d4e8",
    warm: "#ffc15e",
    text: "#e3f6f4",
    acc: "#b8f27a",
    box: "#143339",
    boxLine: "#2b5a62",
    txt: "#e3f6f4",
    lbl: "#8fcfca",
    state: DARK_STATE,
    water: DARK_WATER,
    compressor: "#e8906a",
  },
];
