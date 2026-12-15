import { createLoggerFromEnv, type ServerLogger } from "../logging/logger"

export interface ServerContainer {
  now: () => Date
  getGreeting: (name?: string) => string
  logger: ServerLogger
}

export interface TrpcContext {
  container: ServerContainer
  requestHeaders: Headers
}

export const createServerContainer = (
  overrides: Partial<ServerContainer> = {},
): ServerContainer => ({
  now: overrides.now ?? ((): Date => new Date()),
  getGreeting:
    overrides.getGreeting ??
    ((name?: string): string => `Hello ${name ?? "world"} from Nitro + h3 + tRPC`),
  logger: overrides.logger ?? createLoggerFromEnv(),
})

export const createTrpcContext = (
  container: ServerContainer,
  request: Request,
): TrpcContext => ({
  container,
  requestHeaders: request.headers,
})
