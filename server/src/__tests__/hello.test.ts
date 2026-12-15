import { InMemoryLogRecordExporter } from "@opentelemetry/sdk-logs"
import { fetchRequestHandler } from "@trpc/server/adapters/fetch"
import { describe, expect, it } from "vitest"
import {
  createLoggerFromEnv,
  createNoopLogger,
  createOtelLogger,
  createSdkLogger,
} from "../logging/logger"
import { createServerContainer, createTrpcContext } from "../trpc/container"
import { appRouter } from "../trpc/router"

describe("tRPC container + router (hello world)", () => {
  it("resolves health and hello via container-injected caller", async () => {
    const fixedDate = new Date("2026-01-01T00:00:00.000Z")
    const container = createServerContainer({
      now: (): Date => fixedDate,
      logger: createNoopLogger(),
    })

    const caller = appRouter.createCaller({
      container,
      requestHeaders: new Headers(),
    })

    await expect(caller.health()).resolves.toEqual({
      ok: true,
      timestamp: "2026-01-01T00:00:00.000Z",
    })
    await expect(caller.hello()).resolves.toEqual({
      message: "Hello world from Nitro + h3 + tRPC",
    })
    await expect(caller.hello({ name: "Noel" })).resolves.toEqual({
      message: "Hello Noel from Nitro + h3 + tRPC",
    })
  })

  it("handles HTTP requests through fetchRequestHandler adapter", async () => {
    const container = createServerContainer({ logger: createNoopLogger() })
    const request = new Request(
      `http://localhost:3001/trpc/hello?input=${encodeURIComponent(JSON.stringify({ name: "Docker" }))}`,
    )

    const response = await fetchRequestHandler({
      endpoint: "/trpc",
      req: request,
      router: appRouter,
      createContext: ({ req }) => createTrpcContext(container, req),
    })

    expect(response.status).toBe(200)
    const body = (await response.json()) as {
      result: { data: { message: string } }
    }
    expect(body.result.data.message).toBe("Hello Docker from Nitro + h3 + tRPC")
  })
})

describe("OpenTelemetry SDK logger adapters", () => {
  it("emits OTel log records via InMemoryLogRecordExporter without leaking input PII", async () => {
    const memoryExporter = new InMemoryLogRecordExporter()
    const { logger, provider } = createSdkLogger(memoryExporter, "mybankingapp-server", false)

    const container = createServerContainer({ logger })
    const caller = appRouter.createCaller({
      container,
      requestHeaders: new Headers(),
    })

    await caller.hello({ name: "SecretUserName" })
    await provider.forceFlush()

    const records = memoryExporter.getFinishedLogRecords()
    expect(records).toHaveLength(1)
    expect(records[0]?.body).toBe("trpc.procedure")
    expect(records[0]?.attributes["procedure"]).toBe("hello")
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
