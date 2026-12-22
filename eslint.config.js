// El revisor de código: lo que la compilación no ve y sí truena en la pantalla. `npm run lint` tiene que salir en cero
// errores (lo corre `pruebas/todo.sh`). Error = se rompe algo; aviso = conviene verlo.
import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  { ignores: ["dist/**", "vendor/**", "node_modules/**", "public/**", "supabase/**"] },
  js.configs.recommended,
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", parserOptions: { ecmaFeatures: { jsx: true } }, globals: { ...globals.browser, ...globals.worker } },
    plugins: { react, "react-hooks": reactHooks },
    settings: { react: { version: "18.3" } },
    rules: {
      "react/jsx-uses-vars": "error",
      "react/jsx-uses-react": "error",
      "react/jsx-no-undef": "error",
      "react/jsx-no-duplicate-props": "error",
      "react/no-unstable-nested-components": "error",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true, varsIgnorePattern: "^(_|React$)" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-irregular-whitespace": "off",
      "no-control-regex": "off",
      "no-restricted-globals": ["error", ...["alert", "confirm", "prompt"].map(name => ({ name, message: "Se dice con avisar() y se pregunta con preguntar() o pedirTexto(): dentro de la app." }))],
      "no-restricted-properties": ["error", ...["alert", "confirm", "prompt"].map(property => ({ object: "window", property, message: "Se dice con avisar() y se pregunta con preguntar() o pedirTexto(): dentro de la app." })), { object: "localStorage", property: "clear", message: "Borra lo que todavía no ha subido." }],
    },
  },
  { files: ["src/**/*.test.js", "herramientas/**/*.{js,mjs}", "pruebas/**/*.mjs", "*.config.js"], languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { ...globals.node, ...globals.browser } }, rules: { "no-unused-vars": "off", "no-empty": "off", "no-irregular-whitespace": "off", "no-control-regex": "off" } },
];
