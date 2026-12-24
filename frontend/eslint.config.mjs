import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  // The type scale has seven sizes (text-caption .. text-name). Arbitrary
  // font sizes such as text-[13px] or text-[clamp(...)] are off the scale.
  // 16px stays allowed for phone form inputs (iOS zooms below it). The games'
  // playfields sit outside the scale, so the games folder is exempt.
  {
    files: [
      "src/components/apps/*.tsx",
      "src/components/chat/**/*.tsx",
      "src/components/editorial/**/*.tsx",
      "src/components/site/**/*.tsx",
      "src/components/util/**/*.tsx",
      "src/app/(site)/**/*.tsx",
      "src/app/error.tsx",
      "src/app/not-found.tsx",
    ],
    ignores: [
      "src/components/apps/AboutMeApp.tsx",
      "src/components/apps/SettingsApp.tsx",
      "src/components/apps/MobileSettings.tsx",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/(^|\\s|:)text-\\[(?!16px\\])(\\d|\\.|clamp|calc|min|max)/]",
          message: "Off-scale font size. Use text-caption, text-ui, text-body, text-lead, text-title, text-head or text-name.",
        },
        {
          selector: "TemplateElement[value.raw=/(^|\\s|:)text-\\[(?!16px\\])(\\d|\\.|clamp|calc|min|max)/]",
          message: "Off-scale font size. Use text-caption, text-ui, text-body, text-lead, text-title, text-head or text-name.",
        },
      ],
    },
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
    ],
  },
];

export default eslintConfig;
