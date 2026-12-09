import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Hex colors, arbitrary color values ([#…], [rgb(…)], [color:…], [var(--color-…)]) and Tailwind palette colors (text-red-500).
// esquery regex literals must not contain "/".
const colorPattern =
  "#[0-9a-fA-F]{3,8}|\\[(?:#|rgba?\\(|hsla?\\(|oklch\\(|oklab\\(|lab\\(|lch\\(|color:|var\\(--color-)" +
  "|(?:^|[\\s:\"'`])(?:[a-z]+-)?(?:text|bg|border|ring|outline|fill|stroke|from|via|to|decoration|divide|placeholder|caret|accent|shadow)" +
  "-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\\d{2,3}\\b";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.tsx", "components/**/*.tsx"],
    ignores: ["components/ui/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXOpeningElement[name.name=/^(button|select|textarea|table|dialog|label)$/]",
          message: "Nutze die shadcn-Komponente aus @/components/ui (bunx shadcn@latest add …).",
        },
        {
          selector:
            "JSXOpeningElement[name.name='input']:not(:has(JSXAttribute[name.name='type'][value.value='hidden']))",
          message: "Nutze die shadcn-Komponente aus @/components/ui (bunx shadcn@latest add …). Erlaubt ist nur <input type=\"hidden\">.",
        },
        {
          selector: "JSXAttribute[name.name='style']",
          message: "Keine Inline-Styles, nutze Tailwind-Klassen mit Theme-Tokens.",
        },
        {
          selector: `JSXAttribute[name.name='className'] :matches(Literal[value=/${colorPattern}/], TemplateElement[value.raw=/${colorPattern}/])`,
          message:
            "Keine Hex-Farben, Tailwind-Palettenfarben (text-red-500) oder beliebigen Farbwerte, nutze Theme-Tokens (bg-primary, text-muted-foreground …).",
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    ".agents/**",
    ".claude/**",
    ".cursor/**",
    ".devin/**",
    "out/**",
    "test-results/**",
    "playwright-report/**",
    "blob-report/**",
    "build/**",
    "migrations/**",
    "src/prisma/**/*.d.ts",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
