import { initTRPC, TRPCError } from "@trpc/server"
import { z } from "zod"
import type { TrpcContext } from "./container"

const t = initTRPC.context<TrpcContext>().create()

const loggedProcedure = t.procedure.use(async ({ ctx, path, type, next }) => {
  const startedAt = Date.now()
  try {
    const result = await next()
    ctx.container.logger.info("trpc.procedure", {
      procedure: path,
      type,
      durationMs: Date.now() - startedAt,
      ok: result.ok,
    })
    return result
  } catch (error: unknown) {
    const errorCode = error instanceof TRPCError ? error.code : "INTERNAL_SERVER_ERROR"
    ctx.container.logger.error("trpc.procedure.error", {
      procedure: path,
      type,
      durationMs: Date.now() - startedAt,
      errorCode,
    })
    throw error
  }
})

const HelloInputSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
  })
  .optional()

export const appRouter = t.router({
  health: loggedProcedure.query(({ ctx }): { ok: true; timestamp: string } => ({
    ok: true,
    timestamp: ctx.container.now().toISOString(),
  })),
  hello: loggedProcedure
    .input(HelloInputSchema)
    .query(({ ctx, input }): { message: string } => ({
      message: ctx.container.getGreeting(input?.name),
    })),
})

export type AppRouter = typeof appRouter
