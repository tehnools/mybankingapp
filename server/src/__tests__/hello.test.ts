import { InMemoryLogRecordExporter } from "@opentelemetry/sdk-logs"
import { H3 } from "h3"
import { describe, expect, it } from "vitest"

import { createServerContainer } from "../container"
import { createHealthHandler, createHelloHandler } from "../handlers/hello"
import { createLoggerFromEnv, createNoopLogger, createOtelLogger, createSdkLogger } from "../logging/logger"

describe("Nitro + h3 container & REST handlers (hello world)", () => {
  it("resolves /health and /hello via container-injected handlers", async () => {
    const fixedDate = new Date("2026-01-01T00:00:00.000Z")
    const container = createServerContainer({
      now: (): Date => fixedDate,
      logger: createNoopLogger(),
    })

    const app = new H3().get("/health", createHealthHandler(container)).get("/hello", createHelloHandler(container))

    const healthRes = await app.request("/health")
    expect(healthRes.status).toBe(200)
    await expect(healthRes.json()).resolves.toEqual({
      ok: true,
      timestamp: "2026-01-01T00:00:00.000Z",
    })

    const defaultHelloRes = await app.request("/hello")
    expect(defaultHelloRes.status).toBe(200)
    await expect(defaultHelloRes.json()).resolves.toEqual({
      message: "Hello world from Nitro + h3",
    })

    const namedHelloRes = await app.request("/hello?name=Noel")
    expect(namedHelloRes.status).toBe(200)
    await expect(namedHelloRes.json()).resolves.toEqual({
      message: "Hello Noel from Nitro + h3",
    })
  })
})

describe("OpenTelemetry SDK logger adapters", () => {
  it("emits OTel log records via InMemoryLogRecordExporter without leaking input PII", async () => {
    const memoryExporter = new InMemoryLogRecordExporter()
    const { logger, provider } = createSdkLogger(memoryExporter, "mybankingapp-server", false)

    const container = createServerContainer({ logger })
    const app = new H3().get("/hello", createHelloHandler(container))

    await app.request("/hello?name=SecretUserName")
    await provider.forceFlush()

    const records = memoryExporter.getFinishedLogRecords()
    expect(records).toHaveLength(1)
    expect(records[0]?.body).toBe("http.request")
    expect(records[0]?.attributes["route"]).toBe("/hello")
    expect(records[0]?.attributes["ok"]).toBe(true)
    expect(records[0]?.resource.attributes["service.name"]).toBe("mybankingapp-server")
    expect(JSON.stringify(records[0]?.attributes)).not.toContain("SecretUserName")

    await provider.shutdown()
  })

  it("creates console, noop, and otel loggers via createLoggerFromEnv", () => {
    expect(() => createLoggerFromEnv({ LOG_PROVIDER: "noop" })).not.toThrow()
    expect(() => createLoggerFromEnv({ LOG_PROVIDER: "console" })).not.toThrow()
    expect(() =>
      createLoggerFromEnv({
        LOG_PROVIDER: "otel",
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://otel-collector:4318",
      }),
    ).not.toThrow()
    expect(() => createOtelLogger({ endpoint: "http://localhost:4318/" })).not.toThrow()
  })
})
