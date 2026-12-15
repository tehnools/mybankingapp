import { defineNitroConfig } from "nitropack/config"

export default defineNitroConfig({
  srcDir: "src",
  compatibilityDate: "2025-01-01",
  preset: process.env.NITRO_PRESET ?? "node-server",
})
