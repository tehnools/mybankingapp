#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"

const BLOCKED_FILE_PATTERNS = [
  /(^|\/)\.env(\..+)?$/i,
  /\.(db|sqlite|sqlite3|sql|csv|dump|bak|pem|key|p12|jks|keystore)$/i,
  /(^|\/)(google-services\.json|GoogleService-Info\.plist)$/i,
  /(^|\/).*(akahu|transactions|accounts|balances|statement|export).*\.(json|csv|txt|log)$/i,
  /(^|\/).*(secret|credential|private[_-]?key|token).*\.(json|txt|yaml|yml|env)$/i,
]

const BLOCKED_COMMAND_PATTERNS = [
  {
    pattern: /\bapi\.akahu\.io\b/i,
    reason: "Direct Akahu API requests are blocked to prevent incoming API data from entering Gemini context.",
  },
  {
    pattern: /\b(curl|wget|http|xh)\b/i,
    reason: "HTTP/API fetching commands are blocked so incoming API data is never scanned by Gemini.",
  },
  {
    pattern: /\badb\s+(pull|exec-out|backup)\b/i,
    reason: "Pulling device files or app databases via adb is blocked to protect PII.",
  },
  { pattern: /\bsqlite3\b/i, reason: "Inspecting local SQLite databases is blocked to protect cached banking PII." },
  {
    pattern:
      /\b(cat|head|tail|less|more|grep|rg|awk|sed)\b[^\n]*(\.env\b|\.sqlite|\.db\b|transactions\.json|accounts\.json)/i,
    reason: "Reading sensitive or API data files via shell is blocked to protect PII.",
  },
]

const SECRET_AND_PII_CONTENT_PATTERNS = [
  { pattern: /\bapp_token_[A-Za-z0-9]{16,}\b/, label: "Akahu App Token", skipInTests: false },
  { pattern: /\buser_token_[A-Za-z0-9]{16,}\b/, label: "Akahu User Access Token", skipInTests: false },
  { pattern: /\bBearer\s+[A-Za-z0-9._-]{24,}\b/, label: "Bearer Authorization Token", skipInTests: false },
  { pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, label: "Private Key", skipInTests: false },
  {
    pattern: /"_account"\s*:\s*"acc_[A-Za-z0-9]+"/,
    label: "Raw Akahu API Transaction/Account Payload",
    skipInTests: true,
  },
  { pattern: /"_connection"\s*:\s*"conn_[A-Za-z0-9]+"/, label: "Raw Akahu API Connection Payload", skipInTests: true },
  { pattern: /\b\d{2}-\d{4}-\d{7}-\d{2,3}\b/, label: "NZ Bank Account Number", skipInTests: true },
  { pattern: /\b(?:\d[ -]*?){13,16}\b/, label: "Potential Payment Card Number", skipInTests: true, luhnCheck: true },
]

const passesLuhn = (rawDigits) => {
  const digits = rawDigits.replace(/\D/g, "")
  if (digits.length < 13 || digits.length > 16) return false
  let sum = 0
  let shouldDouble = false
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i])
    if (shouldDouble) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    shouldDouble = !shouldDouble
  }
  return sum % 10 === 0
}

const isTestFixturePath = (filePath) =>
  /(^|\/)(__tests__|__mocks__|fixtures)\//i.test(filePath) || /\.(test|spec)\.[jt]sx?$/i.test(filePath)

const findSensitiveContent = (content, filePath = "") => {
  const isTestFile = Boolean(filePath) && isTestFixturePath(filePath)

  for (const rule of SECRET_AND_PII_CONTENT_PATTERNS) {
    if (rule.skipInTests && isTestFile) continue
    const match = content.match(rule.pattern)
    if (!match) continue
    if (rule.luhnCheck && !passesLuhn(match[0])) continue
    return rule.label
  }
  return null
}

const checkPreInvocation = (payload) => {
  const userInput = typeof payload.lastUserInput === "string" ? payload.lastUserInput : ""
  if (!userInput) return {}

  const detected = findSensitiveContent(userInput)
  console.log("!@#!@#", detected)
  if (!detected) return {}

  return {
    injectSteps: [
      {
        errorMessage: {
          userMessage: `Blocked before sending to Gemini: detected ${detected} in input. Remove PII, tokens, or raw API payloads and try again.`,
        },
      },
    ],
    terminationBehavior: "terminate",
  }
}

const extractFilePathArg = (args) => {
  if (!args || typeof args !== "object") return null
  const candidate = args.Path || args.AbsolutePath || args.path || args.filePath || args.SearchPath
  return typeof candidate === "string" && candidate.trim() ? candidate.trim() : null
}

const checkPreToolUse = (payload) => {
  const toolCall = payload.toolCall || {}
  const toolName = typeof toolCall.name === "string" ? toolCall.name.toLowerCase() : ""
  const args = toolCall.args || {}

  if (toolName === "run_command") {
    const commandLine = typeof args.CommandLine === "string" ? args.CommandLine : ""
    for (const rule of BLOCKED_COMMAND_PATTERNS) {
      if (rule.pattern.test(commandLine)) {
        return {
          decision: "deny",
          reason: `PII/API Guard: ${rule.reason}`,
        }
      }
    }
    const inlinePii = findSensitiveContent(commandLine)
    if (inlinePii) {
      return {
        decision: "deny",
        reason: `PII/API Guard: Command contains ${inlinePii}.`,
      }
    }
    return { decision: "allow" }
  }

  const targetPath = extractFilePathArg(args)
  if (targetPath) {
    const normalizedPath = targetPath.replace(/\\/g, "/")
    for (const pattern of BLOCKED_FILE_PATTERNS) {
      if (pattern.test(normalizedPath)) {
        return {
          decision: "deny",
          reason: `PII/API Guard: Access to "${path.basename(normalizedPath)}" is blocked because it may contain PII, secrets, or raw API data.`,
        }
      }
    }

    if (toolName === "read_file" || toolName === "view_file") {
      try {
        if (fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
          const stats = fs.statSync(targetPath)
          if (stats.size <= 512 * 1024) {
            const content = fs.readFileSync(targetPath, "utf8")
            const detected = findSensitiveContent(content, normalizedPath)
            if (detected) {
              return {
                decision: "deny",
                reason: `PII/API Guard: Blocked reading "${path.basename(normalizedPath)}" because it contains ${detected}.`,
              }
            }
          }
        }
      } catch {
        // Ignore unreadable files and let the tool handle missing/binary paths normally.
      }
    }
  }

  return { decision: "allow" }
}

const main = () => {
  const rawInput = fs.readFileSync(0, "utf8").trim()
  if (!rawInput) {
    process.stdout.write("{}\n")
    return
  }

  let payload
  try {
    payload = JSON.parse(rawInput)
  } catch {
    process.stdout.write("{}\n")
    return
  }

  const eventName = payload.hookEventName
  let response = {}

  if (eventName === "PreInvocation") {
    response = checkPreInvocation(payload)
  } else if (eventName === "PreToolUse") {
    response = checkPreToolUse(payload)
  }

  process.stdout.write(`${JSON.stringify(response)}\n`)
}

main()
