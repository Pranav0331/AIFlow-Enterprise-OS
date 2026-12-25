import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["tests/**/*.{test,spec}.{ts,tsx}", "src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", "dist", "e2e"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html", "lcov"],
      include: [
        "convex/lib/**/*.ts",
        "convex/departments.ts",
        "convex/policies.ts",
        "convex/join.ts",
        "convex/tenants.ts",
        "convex/users.ts",
        "convex/requests.ts",
        "convex/agents.ts",
        "convex/analytics.ts",
        "convex/auditLogs.ts",
        "convex/notion.ts",
        "convex/externalActions.ts",
        "convex/agentWorkflow.ts",
        "src/lib/userUtils.ts",
        "src/lib/teamNames.ts",
        "src/lib/requestUtils.ts",
        "src/i18n/util.ts",
        "src/components/auth/**/*.tsx",
        "src/components/dashboard/RequestsTable.tsx",
        "src/components/dashboard/NewRequestForm.tsx",
        "src/pages/login/index.tsx",
        "src/pages/signup/index.tsx",
      ],
      exclude: ["convex/_generated/**", "**/*.d.ts"],
    },
  },
});
