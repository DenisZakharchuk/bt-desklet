export type LogLevel = "debug" | "info" | "warn" | "error" | "none";

export interface ILogger {
  debug(msg: string): void;
  info(msg: string): void;
  warn(msg: string): void;
  error(msg: string, err?: unknown): void;
}
