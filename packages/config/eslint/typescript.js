const tseslint = require("typescript-eslint");
const base = require("./base");

/** @type {import("eslint").Linter.Config[]} */
module.exports = tseslint.config(
  ...base,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
);
