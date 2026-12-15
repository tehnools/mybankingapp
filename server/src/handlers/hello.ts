import { defineEventHandler, getQuery, handleCors, type H3Event, type HTTPResponse } from "h3"
import { z } from "zod"
import type { ServerContainer } from "../container"

const HelloQuerySchema = z.object({
  name: z.string().trim().min(1).optional(),
})

const applyCors = (event: H3Event): HTTPResponse | null => {
  const corsRes = handleCors(event, {
    origin: "*",
    methods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    preflight: { statusCode: 204 },
  })
  return corsRes === false ? null : corsRes
}

export const createHealthHandler = (container: ServerContainer) =>
  defineEventHandler((event: H3Event): { ok: true; timestamp: string } | HTTPResponse => {
    const corsRes = applyCors(event)
    if (corsRes) {
      return corsRes
    }

    const startedAt = Date.now()
    const body = {
      ok: true as const,
      timestamp: container.now().toISOString(),
    }
    container.logger.info("http.request", {
      route: "/health",
      durationMs: Date.now() - startedAt,
      ok: true,
    })
    return body
  })

export const createHelloHandler = (container: ServerContainer) =>
  defineEventHandler((event: H3Event): { message: string } | HTTPResponse => {
    const corsRes = applyCors(event)
    if (corsRes) {
      return corsRes
    }

    const startedAt = Date.now()
    const parsed = HelloQuerySchema.safeParse(getQuery(event))
    const name = parsed.success ? parsed.data.name : undefined
    const body = {
      message: container.getGreeting(name),
    }

    container.logger.info("http.request", {
      route: "/hello",
      durationMs: Date.now() - startedAt,
      ok: true,
    })
    return body
  })
