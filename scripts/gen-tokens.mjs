import { writeFileSync } from "node:fs";
const out = process.argv[2];

const student = {
  colors: {
    primary: "#6750A4",
    "on-primary": "#FFFFFF",
    "primary-container": "#EADDFF",
    "on-primary-container": "#21005D",
    secondary: "#625B71",
    "on-secondary": "#FFFFFF",
    "secondary-container": "#E8DEF8",
    "on-secondary-container": "#1D192B",
    tertiary: "#7D5260",
    "on-tertiary": "#FFFFFF",
    "tertiary-container": "#FFD8E4",
    "on-tertiary-container": "#31111D",
    error: "#B3261E",
    "on-error": "#FFFFFF",
    "error-container": "#F9DEDC",
    "on-error-container": "#410E0B",
    surface: "#FEF7FF",
    "on-surface": "#1D1B20",
    "on-surface-variant": "#49454F",
    "surface-container-low": "#F7F2FA",
    "surface-container": "#F3EDF7",
    "surface-container-high": "#ECE6F0",
    "surface-container-highest": "#E6E0E9",
    outline: "#79747E",
    "outline-variant": "#CAC4D0",
    success: "#146C2E",
    "on-success": "#FFFFFF",
    "success-container": "#C4EED0",
    "on-success-container": "#07210E",
    warning: "#7C5800",
    "on-warning": "#FFFFFF",
    "warning-container": "#FFDEA4",
    "on-warning-container": "#271900",
  },
  radius: { xs: "4px", sm: "8px", DEFAULT: "12px", md: "12px", lg: "16px", xl: "28px" },
  spacing: {
    "gutter-xs": "4px",
    "gutter-sm": "8px",
    "gutter-md": "12px",
    "gutter-lg": "16px",
    "gutter-xl": "24px",
    section: "32px",
    "page-margin": "16px",
  },
  fonts: {
    display: "var(--font-roboto)",
    headline: "var(--font-roboto)",
    title: "var(--font-roboto)",
    body: "var(--font-roboto)",
    label: "var(--font-roboto)",
    mono: "var(--font-roboto)",
  },
  text: {
    // The landing page headline (Design/stitch_leaf_faculty_evaluation_landing_page).
    "display-lg": ["48px", "56px", "-0.25px", 700],
    "display-lg-mobile": ["32px", "40px", "-0.25px", 700],
    "display-sm": ["36px", "44px", "0px", 400],
    "display-sm-mobile": ["30px", "38px", "0px", 400],
    "headline-lg": ["32px", "40px", "0px", 400],
    "headline-md": ["28px", "36px", "0px", 400],
    "headline-sm": ["24px", "32px", "0px", 400],
    "title-lg": ["22px", "28px", "0px", 400],
    "title-md": ["16px", "24px", "0.15px", 500],
    "title-sm": ["14px", "20px", "0.1px", 500],
    "body-lg": ["16px", "24px", "0.5px", 400],
    "body-md": ["14px", "20px", "0.25px", 400],
    "body-sm": ["12px", "16px", "0.4px", 400],
    "label-lg": ["14px", "20px", "0.1px", 500],
    "label-md": ["12px", "16px", "0.5px", 500],
    "label-sm": ["11px", "16px", "0.5px", 500],
  },
  motion: { "surface-enter": "250ms" },
};

const sao = {
  colors: {
    primary: "#7B50D9",
    "on-primary": "#FFFFFF",
    "primary-soft": "#F2F0FF",
    "on-primary-soft": "#4C2A9B",
    secondary: "#2D3137",
    "on-secondary": "#FFFFFF",
    tertiary: "#B77F29",
    "on-tertiary": "#232323",
    background: "#FAFBFD",
    "on-background": "#1E2229",
    surface: "#FFFFFF",
    "on-surface": "#1E2229",
    "surface-2": "#F4F5F8",
    "on-surface-2": "#1E2229",
    ink: "#1E2229",
    "ink-2": "#62666D",
    line: "#DEE1E6",
    inverse: "#22262D",
    "on-inverse": "#FFFFFF",
    success: "#217B44",
    "on-success": "#FFFFFF",
    "success-soft": "#EAF5EE",
    "on-success-soft": "#165730",
    warning: "#AB6C00",
    "on-warning": "#0D0D0D",
    "warning-soft": "#FEF6E6",
    "on-warning-soft": "#7A4D00",
    danger: "#BE423F",
    "on-danger": "#FFFFFF",
    "danger-soft": "#FCECEC",
    "on-danger-soft": "#8F2A28",
  },
  radius: { sm: "4px", DEFAULT: "8px", md: "10px", lg: "12px", xl: "16px" },
  spacing: {
    "gutter-xs": "4px",
    "gutter-sm": "8px",
    "gutter-md": "16px",
    "gutter-lg": "24px",
    "gutter-xl": "32px",
    section: "32px",
    "page-margin": "24px",
  },
  fonts: {
    display: "var(--font-inter)",
    headline: "var(--font-inter)",
    title: "var(--font-inter)",
    body: "var(--font-inter)",
    label: "var(--font-inter)",
    mono: "var(--font-jetbrains-mono)",
  },
  text: {
    "display-lg": ["36px", "44px", "-0.75px", 700],
    "display-lg-mobile": ["28px", "34px", "-0.5px", 700],
    "headline-lg": ["24px", "32px", "-0.4px", 600],
    "headline-md": ["20px", "28px", "-0.25px", 600],
    "title-lg": ["16px", "24px", "-0.1px", 600],
    "title-md": ["14px", "20px", "0px", 600],
    "body-lg": ["15px", "22px", "0px", 400],
    "body-md": ["14px", "20px", "0px", 400],
    "body-sm": ["13px", "18px", "0px", 400],
    "label-lg": ["14px", "20px", "0px", 500],
    "label-md": ["12px", "16px", "0.1px", 500],
    "label-sm": ["11px", "14px", "0.3px", 600],
    "mono-lg": ["22px", "28px", "-0.3px", 600],
    "mono-md": ["13px", "18px", "0px", 500],
    "mono-sm": ["12px", "16px", "0px", 500],
  },
  motion: { "surface-enter": "200ms" },
};

/** Student dark: the Material 3 baseline dark scheme for #6750A4, with success and warning in the same tones. */
const studentDark = {
  primary: "#D0BCFF",
  "on-primary": "#381E72",
  "primary-container": "#4F378B",
  "on-primary-container": "#EADDFF",
  secondary: "#CCC2DC",
  "on-secondary": "#332D41",
  "secondary-container": "#4A4458",
  "on-secondary-container": "#E8DEF8",
  tertiary: "#EFB8C8",
  "on-tertiary": "#492532",
  "tertiary-container": "#633B48",
  "on-tertiary-container": "#FFD8E4",
  error: "#F2B8B5",
  "on-error": "#601410",
  "error-container": "#8C1D18",
  "on-error-container": "#F9DEDC",
  surface: "#141218",
  "on-surface": "#E6E0E9",
  "on-surface-variant": "#CAC4D0",
  "surface-container-low": "#1D1B20",
  "surface-container": "#211F26",
  "surface-container-high": "#2B2930",
  "surface-container-highest": "#36343B",
  outline: "#938F99",
  "outline-variant": "#49454F",
  success: "#8BD59C",
  "on-success": "#003919",
  "success-container": "#0F5224",
  "on-success-container": "#C4EED0",
  warning: "#F9BC48",
  "on-warning": "#422C00",
  "warning-container": "#5E4200",
  "on-warning-container": "#FFDEA4",
};

/** SAO dark: Slate at night. Same names; primary lightened so text and buttons keep their contrast. */
const saoDark = {
  primary: "#A68AF2",
  "on-primary": "#160A33",
  "primary-soft": "#2B2348",
  "on-primary-soft": "#D6CAFF",
  secondary: "#D5D9E0",
  "on-secondary": "#14171C",
  tertiary: "#E0A54B",
  "on-tertiary": "#232323",
  background: "#0F1216",
  "on-background": "#E4E7EC",
  surface: "#171B21",
  "on-surface": "#E4E7EC",
  "surface-2": "#1F242B",
  "on-surface-2": "#E4E7EC",
  ink: "#E4E7EC",
  "ink-2": "#A2A8B2",
  line: "#323943",
  inverse: "#E4E7EC",
  "on-inverse": "#171B21",
  success: "#4FC27A",
  "on-success": "#06140B",
  "success-soft": "#12301F",
  "on-success-soft": "#8FDDAA",
  warning: "#E8A33A",
  "on-warning": "#0D0D0D",
  "warning-soft": "#33260F",
  "on-warning-soft": "#F2C37A",
  danger: "#F07470",
  "on-danger": "#1A0505",
  "danger-soft": "#3A1716",
  "on-danger-soft": "#F5A9A6",
};

const union = (k) => [...new Set([...Object.keys(student[k]), ...Object.keys(sao[k])])];
const r = (n) => (n === "DEFAULT" ? "" : `-${n}`);
const head =
  "/* GENERATED from the Stitch design systems. Edit the table in scripts/gen-tokens.mjs and run `node scripts/gen-tokens.mjs src/styles`. See CLAUDE.md > Design. */\n";

let t =
  head +
  `/* Maps Tailwind token names to CSS variables set per side by .theme-student / .theme-sao. */\n@theme inline {\n  --color-*: initial;\n  --color-white: #fff;\n  --color-black: #000;\n  --color-transparent: transparent;\n  --color-current: currentColor;\n`;
for (const c of union("colors")) t += `  --color-${c}: var(--leaf-color-${c});\n`;
for (const n of union("radius")) t += `  --radius${r(n)}: var(--leaf-radius${r(n)});\n`;
t += `  --radius-full: 9999px;\n`;
for (const s of union("spacing")) t += `  --spacing-${s}: var(--leaf-spacing-${s});\n`;
for (const f of union("fonts")) t += `  --font-${f}: var(--leaf-font-${f});\n`;
for (const x of union("text")) {
  t += `  --text-${x}: var(--leaf-text-${x});\n  --text-${x}--line-height: var(--leaf-text-${x}--lh);\n  --text-${x}--letter-spacing: var(--leaf-text-${x}--ls);\n  --text-${x}--font-weight: var(--leaf-text-${x}--fw);\n`;
}
t += `  --duration-state-change: 120ms;\n  --duration-surface-enter: var(--leaf-duration-surface-enter);\n  --duration-surface-exit: 150ms;\n  --ease-state-change: ease-out;\n  --ease-surface-enter: cubic-bezier(0.2, 0, 0, 1);\n  --ease-surface-exit: cubic-bezier(0.3, 0, 1, 1);\n}\n`;
writeFileSync(`${out}/tokens.css`, t);

function side(name, cls, sys, dark, comment) {
  let s =
    head +
    `/* ${comment} */
.${cls} {
  color-scheme: light;
`;
  for (const [k, v] of Object.entries(sys.colors))
    s += `  --leaf-color-${k}: ${v};
`;
  for (const [k, v] of Object.entries(sys.radius))
    s += `  --leaf-radius${r(k)}: ${v};
`;
  for (const [k, v] of Object.entries(sys.spacing))
    s += `  --leaf-spacing-${k}: ${v};
`;
  for (const [k, v] of Object.entries(sys.fonts))
    s += `  --leaf-font-${k}: ${v}, system-ui, sans-serif;
`;
  for (const [k, [size, lh, ls, fw]] of Object.entries(sys.text))
    s += `  --leaf-text-${k}: ${size};
  --leaf-text-${k}--lh: ${lh};
  --leaf-text-${k}--ls: ${ls};
  --leaf-text-${k}--fw: ${fw};
`;
  s += `  --leaf-duration-surface-enter: ${sys.motion["surface-enter"]};
}
`;
  // Dark: chosen (html[data-theme="dark"], set from the leaf-theme cookie), or the system's when nothing is chosen.
  // Screens only: printing (the receipt) always uses the light colours, so text stays dark on paper.
  if (Object.keys(dark).sort().join() !== Object.keys(sys.colors).sort().join())
    throw new Error(`${name}: the dark palette must set exactly the light palette's colours`);
  const vars = (indent) =>
    `${indent}color-scheme: dark;\n` +
    Object.entries(dark)
      .map(([k, v]) => `${indent}--leaf-color-${k}: ${v};\n`)
      .join("");
  s += `\n/* Dark on screen: chosen, or the system's when nothing is chosen (src/lib/theme.ts). Print stays light. */\n`;
  s += `@media screen {\n  :root[data-theme="dark"] .${cls} {\n${vars("    ")}  }\n}\n`;
  s += `@media screen and (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) .${cls} {\n${vars("    ")}  }\n}\n`;
  writeFileSync(`${out}/${name}.css`, s);
}
side(
  "student",
  "theme-student",
  student,
  studentDark,
  "Student side: Material 3 light and dark (Design/stitch_ctu_danao_leaf_portal/leaf_m3_design_system.md).",
);
side(
  "sao",
  "theme-sao",
  sao,
  saoDark,
  "SAO side: Slate light and dark (Design/stitch_leaf_sao_admin_portal/leaf_sao_design_system.md).",
);
console.log("ok");
