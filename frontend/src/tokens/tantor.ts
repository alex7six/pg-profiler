export const colors = {
  appBg: "#f6f4ef",
  headerBg: "#ffffff",
  panelBg: "#ffffff",
  cardBg: "#ffffff",
  panelBorder: "#ebe7df",
  headerBorder: "#ebe7df",
  inputBorder: "#e2ddd3",
  stripeBg: "#faf8f4",
  rowAlt: "#fcfbf8",
  text: "#23262b",
  textMuted: "#6a7280",
  textDim: "#a09a8e",
  accent: "#d23a2c",
  accentSoft: "#fde9e6",
  success: "#1f8a5b",
  danger: "#d23a2c",
  warn: "#c97b2a",
} as const;

export const typography = {
  ui: 'Inter, system-ui, -apple-system, sans-serif',
  mono: '"JetBrains Mono", "SF Mono", ui-monospace, Menlo, monospace',
  sizes: {
    sectionLabel: 10.5,
    cell: 12,
    cellCompact: 11,
    control: 12.5,
    controlLg: 13,
    title: 13.5,
  },
} as const;

export const spacing = {
  fieldGap: 4,
  rowGap: 10,
  buttonGap: 6,
  panelPad: 12,
  panelPadLg: 16,
  rowCompact: 24,
  rowComfortable: 30,
} as const;

export const radii = {
  control: 5,
  panel: 6,
  panelLg: 8,
  modal: 8,
} as const;

export function durationColor(ms: number): string {
  if (ms < 300) return colors.text;
  if (ms < 800) return colors.warn;
  return colors.danger;
}
