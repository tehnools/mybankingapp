import { fetchRequestHandler } from "@trpc/server/adapters/fetch"
import { defineEventHandler, handleCors, type H3Event, type HTTPResponse } from "h3"
import { createServerContainer, createTrpcContext } from "../../trpc/container"
import { appRouter } from "../../trpc/router"

const container = createServerContainer()

export default defineEventHandler(async (event: H3Event): Promise<Response | HTTPResponse> => {
  const corsRes = handleCors(event, {
    origin: "*",
    methods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    preflight: { statusCode: 204 },
  })
  if (corsRes !== false) {
    return corsRes
  }

  return fetchRequestHandler({
    endpoint: "/trpc",
    req: event.req,
    router: appRouter,
    createContext: ({ req }) => createTrpcContext(container, req),
  })
})
