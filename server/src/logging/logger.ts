import { SeverityNumber, type Logger as OtelApiLogger } from "@opentelemetry/api-logs"
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http"
import { resourceFromAttributes } from "@opentelemetry/resources"
import {
  BatchLogRecordProcessor,
  ConsoleLogRecordExporter,
  LoggerProvider,
  SimpleLogRecordProcessor,
  type LogRecordExporter,
} from "@opentelemetry/sdk-logs"
import { ATTR_SERVICE_NAME } from "@opentelemetry/semantic-conventions"
import { z } from "zod"

const ServiceNameSchema = z.string().trim().min(1).default("mybankingapp-server")

export type LogLevel = "info" | "warn" | "error"
export type LogAttributeValue = string | number | boolean
export type LogAttributes = Record<string, LogAttributeValue>

export interface ServerLogger {
  info: (message: string, attributes?: LogAttributes) => void
  warn: (message: string, attributes?: LogAttributes) => void
  error: (message: string, attributes?: LogAttributes) => void
}

const LogProviderSchema = z.enum(["console", "otel", "noop"]).default("console")

const LogEnvSchema = z.object({
  LOG_PROVIDER: LogProviderSchema,
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().url().optional(),
  OTEL_SERVICE_NAME: ServiceNameSchema,
})

const SEVERITY_MAP: Record<LogLevel, { number: SeverityNumber; text: string }> = {
  info: { number: SeverityNumber.INFO, text: "INFO" },
  warn: { number: SeverityNumber.WARN, text: "WARN" },
  error: { number: SeverityNumber.ERROR, text: "ERROR" },
}

export const createNoopLogger = (): ServerLogger => ({
  info: (): void => undefined,
  warn: (): void => undefined,
  error: (): void => undefined,
})

const wrapOtelApiLogger = (otelLogger: OtelApiLogger): ServerLogger => {
  const emit = (level: LogLevel, message: string, attributes?: LogAttributes): void => {
    const severity = SEVERITY_MAP[level]
    otelLogger.emit({
      severityNumber: severity.number,
      severityText: severity.text,
      body: message,
      attributes,
    })
  }

  return {
    info: (message, attributes): void => emit("info", message, attributes),
    warn: (message, attributes): void => emit("warn", message, attributes),
    error: (message, attributes): void => emit("error", message, attributes),
  }
}

export const createSdkLogger = (
  exporter: LogRecordExporter,
  serviceName = "mybankingapp-server",
  useBatchProcessor = false,
): { logger: ServerLogger; provider: LoggerProvider } => {
  const processor = useBatchProcessor
    ? new BatchLogRecordProcessor({ exporter })
    : new SimpleLogRecordProcessor({ exporter })

  const provider = new LoggerProvider({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: serviceName,
    }),
    processors: [processor],
  })

  return {
    logger: wrapOtelApiLogger(provider.getLogger(serviceName)),
    provider,
  }
}

export const createConsoleLogger = (serviceName = "mybankingapp-server"): ServerLogger =>
  createSdkLogger(new ConsoleLogRecordExporter(), serviceName, false).logger

export interface OtelLoggerOptions {
  endpoint: string
  serviceName?: string
  headers?: Record<string, string>
}

export const createOtelLogger = (options: OtelLoggerOptions): ServerLogger => {
  const serviceName = options.serviceName ?? "mybankingapp-server"
  const logsUrl = `${options.endpoint.replace(/\/+$/, "")}/v1/logs`
  const exporter = new OTLPLogExporter({
    url: logsUrl,
    headers: options.headers,
  })
  return createSdkLogger(exporter, serviceName, true).logger
}

export const createLoggerFromEnv = (rawEnv: NodeJS.ProcessEnv = process.env): ServerLogger => {
  const parsed = LogEnvSchema.parse(rawEnv)

  switch (parsed.LOG_PROVIDER) {
    case "noop":
      return createNoopLogger()
    case "otel":
      if (!parsed.OTEL_EXPORTER_OTLP_ENDPOINT) {
        return createConsoleLogger(parsed.OTEL_SERVICE_NAME)
      }
      return createOtelLogger({
        endpoint: parsed.OTEL_EXPORTER_OTLP_ENDPOINT,
        serviceName: parsed.OTEL_SERVICE_NAME,
      })
    default:
      return createConsoleLogger(parsed.OTEL_SERVICE_NAME)
  }
}
