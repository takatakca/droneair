import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { securityHeaders } from "./src/lib/security-headers";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    tanstackStart(),
    nitro({ routeRules: { "/**": { headers: securityHeaders } } }),
    viteReact(),
    tailwindcss(),
  ],
});
