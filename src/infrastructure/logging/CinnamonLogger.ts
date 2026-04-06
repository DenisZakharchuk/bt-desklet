import type { ILogger, LogLevel } from "./ILogger";

const GLib = imports.gi.GLib;

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  none: 4,
};

const VALID_LEVELS = new Set<string>(Object.keys(LEVEL_ORDER));

/**
 * CinnamonLogger — writes to the Cinnamon/GJS journal via global.log / global.logError.
 *
 * Log level is controlled by the BT_DESKLET_LOG_LEVEL environment variable:
 *   export BT_DESKLET_LOG_LEVEL=debug   # debug | info | warn | error | none
 *
 * Default level when the variable is absent or invalid: "info".
 *
 * To set it for the current session before starting Cinnamon's desklets:
 *   BT_DESKLET_LOG_LEVEL=debug cinnamon --replace &
 * Or place it in ~/.profile / ~/.xprofile so it persists across logins.
 */
export class CinnamonLogger implements ILogger {
  private readonly _minLevel: number;
  private readonly _prefix: string;

  constructor(level: LogLevel = "info", prefix = "bt-desklet") {
    this._minLevel = LEVEL_ORDER[level];
    this._prefix = prefix;
  }

  /** Factory: reads BT_DESKLET_LOG_LEVEL from the process environment. */
  static fromEnv(prefix?: string): CinnamonLogger {
    const raw = GLib.getenv("BT_DESKLET_LOG_LEVEL") ?? "info";
    const level: LogLevel = VALID_LEVELS.has(raw) ? (raw as LogLevel) : "info";
    return new CinnamonLogger(level, prefix);
  }

  debug(msg: string): void {
    if (this._minLevel <= LEVEL_ORDER.debug) {
      global.log?.(`[${this._prefix}][DEBUG] ${msg}`);
    }
  }

  info(msg: string): void {
    if (this._minLevel <= LEVEL_ORDER.info) {
      global.log?.(`[${this._prefix}][INFO] ${msg}`);
    }
  }

  warn(msg: string): void {
    if (this._minLevel <= LEVEL_ORDER.warn) {
      global.log?.(`[${this._prefix}][WARN] ${msg}`);
    }
  }

  error(msg: string, err?: unknown): void {
    if (this._minLevel <= LEVEL_ORDER.error) {
      const detail = err != null ? `: ${err}` : "";
      global.logError?.(`[${this._prefix}][ERROR] ${msg}${detail}`);
    }
  }
}
