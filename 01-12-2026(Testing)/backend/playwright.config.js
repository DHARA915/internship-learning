
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./playwright",

  fullyParallel: false,

  reporter: "list",

  use: {
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: {
      "Content-Type": "application/json"
    }
  },

  webServer: {
    command: "node src/server.js",
    url: "http://localhost:3000/api/auth/test",
    reuseExistingServer: !process.env.CI,
    timeout: 30000
  }
});
