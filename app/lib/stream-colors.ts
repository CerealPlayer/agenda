export const STREAM_PRESET_COLORS = [
  { hex: "#4F46E5", label: "Indigo" },
  { hex: "#059669", label: "Emerald" },
  { hex: "#D97706", label: "Amber" },
  { hex: "#E11D48", label: "Rose" },
  { hex: "#0284C7", label: "Sky" },
  { hex: "#7C3AED", label: "Violet" },
  { hex: "#0D9488", label: "Teal" },
  { hex: "#EA580C", label: "Orange" },
  { hex: "#475569", label: "Slate" },
  { hex: "#DB2777", label: "Pink" },
] as const;

export const DEFAULT_STREAM_COLOR = STREAM_PRESET_COLORS[0].hex;

export function getSoftTintBackground(hex: string, alpha = 0.14): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) {
    return "rgba(79, 70, 229, 0.14)";
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return "rgba(79, 70, 229, 0.14)";
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
