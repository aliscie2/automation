type LogLevel = "info" | "warn" | "error" | "debug";

interface LogEntry {
  ts: string;
  level: LogLevel;
  component: string;
  msg: string;
  data?: unknown;
}

const logs: LogEntry[] = [];

function entry(level: LogLevel, component: string, msg: string, data?: unknown) {
  const e: LogEntry = {
    ts: new Date().toISOString(),
    level,
    component,
    msg,
    data,
  };
  logs.push(e);

  const prefix = `[${e.component}]`;
  const line = `${e.ts} ${prefix} ${e.msg}`;

  if (level === "error") console.error(line, data ?? "");
  else if (level === "warn") console.warn(line, data ?? "");
  else console.log(line, data ?? "");
}

export const log = {
  info: (component: string, msg: string, data?: unknown) =>
    entry("info", component, msg, data),
  warn: (component: string, msg: string, data?: unknown) =>
    entry("warn", component, msg, data),
  error: (component: string, msg: string, data?: unknown) =>
    entry("error", component, msg, data),
  debug: (component: string, msg: string, data?: unknown) =>
    entry("debug", component, msg, data),
  getAll: () => [...logs],
  getLast: (n: number) => logs.slice(-n),
};
