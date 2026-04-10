// ─────────────────────────────────────────────────────────────────────────────
// Ambient type declarations for GJS / Cinnamon runtime globals.
// All values are resolved by the GJS engine at runtime; esbuild leaves them as-is.
// ─────────────────────────────────────────────────────────────────────────────

// ── GLib ─────────────────────────────────────────────────────────────────────

interface GLibVariant {
  unpack(): unknown;
  deep_unpack(): unknown;
  get_child_value(index: number): GLibVariant;
}

interface GLibModule {
  Variant: { new (sig: string, value: unknown): GLibVariant };
  VariantType: { new (sig: string): GLibVariantType };
  PRIORITY_DEFAULT: number;
  source_remove(id: number): boolean;
  /** Read an environment variable. Returns null if not set. */
  getenv(name: string): string | null;
}

interface GLibVariantType {}

// ── Gio ──────────────────────────────────────────────────────────────────────

interface GioAsyncResult {}

interface GioDBusConnection {
  call(
    busName: string,
    objectPath: string,
    interfaceName: string,
    methodName: string,
    parameters: GLibVariant | null,
    replyType: GLibVariantType | null,
    flags: number,
    timeoutMsec: number,
    cancellable: null,
    callback: (conn: GioDBusConnection, result: GioAsyncResult) => void
  ): void;
  call_finish(result: GioAsyncResult): GLibVariant;
  signal_subscribe(
    sender: string | null,
    interfaceName: string | null,
    member: string | null,
    objectPath: string | null,
    arg0: string | null,
    flags: number,
    callback: (
      conn: GioDBusConnection,
      senderName: string,
      objectPath: string,
      interfaceName: string,
      signalName: string,
      parameters: GLibVariant
    ) => void
  ): number;
  signal_unsubscribe(subscriptionId: number): void;
}

interface GioSubprocess {
  wait_async(
    cancellable: null,
    callback: (proc: GioSubprocess, result: GioAsyncResult) => void
  ): void;
  wait_finish(result: GioAsyncResult): boolean;
  get_successful(): boolean;
}

interface GioSubprocessFactory {
  /** Static factory — the correct GJS 1.72 API. Do NOT use `new Gio.Subprocess()`. */
  "new"(argv: string[], flags: number): GioSubprocess;
}

interface GioModule {
  DBus: { system: GioDBusConnection };
  DBusCallFlags: { NONE: number };
  DBusSignalFlags: { NONE: number };
  Subprocess: GioSubprocessFactory;
  SubprocessFlags: { NONE: number };
}

// ── St (Shell Toolkit) ────────────────────────────────────────────────────────

interface StWidget {
  show(): void;
  hide(): void;
  destroy(): void;
  add_child(child: StWidget): void;
  remove_child(child: StWidget): void;
  destroy_all_children(): void;
  set_style(style: string): void;
  get_children(): StWidget[];
}

interface StBoxLayoutParams {
  vertical?: boolean;
  style_class?: string;
  style?: string;
  x_expand?: boolean;
  y_expand?: boolean;
}

interface StLabelParams {
  text?: string;
  style_class?: string;
  style?: string;
  x_expand?: boolean;
  y_expand?: boolean;
}

interface StButtonParams {
  label?: string;
  style_class?: string;
  style?: string;
  reactive?: boolean;
  can_focus?: boolean;
  track_hover?: boolean;
  x_expand?: boolean;
}

interface StBoxLayout extends StWidget {}
interface StLabel extends StWidget {
  set_text(text: string): void;
  clutter_text: { set_markup(markup: string): void };
}
interface StButton extends StWidget {
  set_label(text: string): void;
  connect(signal: "clicked", handler: (btn: StButton) => void): number;
}

interface StModule {
  BoxLayout: { new (params?: StBoxLayoutParams): StBoxLayout };
  Label: { new (params?: StLabelParams): StLabel };
  Button: { new (params?: StButtonParams): StButton };
}

// ── Clutter ───────────────────────────────────────────────────────────────────

interface ClutterModule {
  ActorAlign: { START: number; CENTER: number; END: number; FILL: number };
}

// ── Mainloop ──────────────────────────────────────────────────────────────────

interface MainloopModule {
  timeout_add(ms: number, fn: () => boolean): number;
  source_remove(id: number): boolean;
}

// ── Cinnamon Desklet ──────────────────────────────────────────────────────────

interface CinnamonDeskletMeta {
  uuid: string;
  path: string;
  name: string;
}

interface CinnamonDesklet {
  setHeader(text: string): void;
  setContent(actor: StWidget): void;
  on_desklet_removed(): void;
}

interface DeskletModule {
  Desklet: {
    new (meta: CinnamonDeskletMeta, deskletId: number): CinnamonDesklet;
    prototype: CinnamonDesklet;
  };
}

// ── Global `imports` object ───────────────────────────────────────────────────

declare const imports: {
  gi: {
    Gio: GioModule;
    GLib: GLibModule;
    St: StModule;
    Clutter: ClutterModule;
  };
  ui: {
    desklet: DeskletModule;
  };
  mainloop: MainloopModule;
};

// ── Global Cinnamon helpers ───────────────────────────────────────────────────

declare const global: {
  logError?: (msg: string) => void;
  log?: (msg: string) => void;
};
