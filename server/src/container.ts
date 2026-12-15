import { createLoggerFromEnv, type ServerLogger } from "./logging/logger"

export interface ServerContainer {
  now: () => Date
  getGreeting: (name?: string) => string
  logger: ServerLogger
}

export const createServerContainer = (
  overrides: Partial<ServerContainer> = {},
): ServerContainer => ({
  now: overrides.now ?? ((): Date => new Date()),
  getGreeting:
    overrides.getGreeting ??
    ((name?: string): string => `Hello ${name ?? "world"} from Nitro + h3`),
  logger: overrides.logger ?? createLoggerFromEnv(),
})

let defaultContainer: ServerContainer | null = null

export const getDefaultServerContainer = (): ServerContainer => {
  if (!defaultContainer) {
    defaultContainer = createServerContainer()
  }
  return defaultContainer
}
