import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Light and dark mode: every text colour stays readable on the background it is used on, in both modes, on both
 * sides. Reads the generated CSS (scripts/gen-tokens.mjs), so it checks what the browser gets.
 * WCAG AA: 4.5:1 for text, 3:1 for borders, icons and large text.
 */

type Palette = Record<string, string>;

function palettes(file: string, cls: string): { light: Palette; dark: Palette } {
  const css = readFileSync(`src/styles/${file}`, "utf8");
  const block = (start: string) => {
    const i = css.indexOf(start);
    if (i < 0) throw new Error(`${file}: no block ${start}`);
    const body = css.slice(i + start.length, css.indexOf("}", i));
    return Object.fromEntries(
      [...body.matchAll(/--leaf-color-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]),
    );
  };
  return { light: block(`.${cls} {`), dark: block(`:root[data-theme="dark"] .${cls} {`) };
}

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

/** [foreground, background, minimum ratio] */
const STUDENT: [string, string, number][] = [
  ["on-primary", "primary", 4.5],
  ["on-primary-container", "primary-container", 4.5],
  ["on-secondary-container", "secondary-container", 4.5],
  ["on-tertiary-container", "tertiary-container", 4.5],
  ["on-error", "error", 4.5],
  ["on-error-container", "error-container", 4.5],
  ["on-success", "success", 4.5],
  ["on-success-container", "success-container", 4.5],
  ["on-warning", "warning", 4.5],
  ["on-warning-container", "warning-container", 4.5],
  ["on-surface", "surface", 4.5],
  ["on-surface-variant", "surface", 4.5],
  ["on-surface-variant", "surface-container-low", 4.5],
  ["on-surface-variant", "surface-container", 4.5],
  ["on-surface", "surface-container-highest", 4.5],
  ["primary", "surface", 4.5],
  ["primary", "surface-container-low", 4.5],
  ["error", "surface", 4.5],
  ["success", "surface", 3],
  ["outline", "surface", 3],
];

const SAO: [string, string, number][] = [
  ["on-primary", "primary", 4.5],
  ["on-primary-soft", "primary-soft", 4.5],
  ["ink", "surface", 4.5],
  ["ink", "background", 4.5],
  ["ink-2", "surface", 4.5],
  ["ink-2", "background", 4.5],
  ["ink-2", "surface-2", 4.5],
  ["primary", "surface", 4.5],
  ["danger", "surface", 4.5],
  ["on-danger", "danger", 4.5],
  ["on-danger-soft", "danger-soft", 4.5],
  ["on-success-soft", "success-soft", 4.5],
  ["on-warning-soft", "warning-soft", 4.5],
  ["on-success", "success", 4.5],
  ["on-warning", "warning", 4.5],
  ["success", "surface", 3],
  ["warning", "surface", 3],
];

describe.each([
  ["student", "student.css", "theme-student", STUDENT],
  ["SAO", "sao.css", "theme-sao", SAO],
] as const)("%s colours", (_, file, cls, pairs) => {
  const p = palettes(file, cls);

  it("dark mode sets every colour light mode sets", () => {
    expect(Object.keys(p.dark).sort()).toEqual(Object.keys(p.light).sort());
  });

  describe.each(["light", "dark"] as const)("%s", (mode) => {
    it.each(pairs)("%s on %s", (fg, bg, min) => {
      const ratio = contrast(p[mode][fg]!, p[mode][bg]!);
      expect(ratio, `${fg} on ${bg}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(min);
    });
  });

  it("the system setting gives the same dark colours as choosing Dark", () => {
    const css = readFileSync(`src/styles/${file}`, "utf8");
    const chosen = css.slice(css.indexOf(`:root[data-theme="dark"] .${cls} {`));
    const system = css.slice(css.indexOf(`:root:not([data-theme="light"]) .${cls} {`));
    const vars = (s: string) =>
      [...s.slice(0, s.indexOf("}")).matchAll(/--leaf-color-[\w-]+:\s*#\w+/g)].map((m) => m[0]);
    expect(vars(system)).toEqual(vars(chosen));
    expect(css).toMatch(/@media screen and \(prefers-color-scheme: dark\)/);
    // Dark is for screens only: a printed receipt keeps dark text on white paper.
    expect(css).toMatch(/@media screen \{\s*:root\[data-theme="dark"\]/);
  });
});
