// ─────────────────────────────────────────────────────────────────────────────
// Ambient type declarations for GJS / Cinnamon runtime globals.
// These are resolved at runtime by the GJS engine; esbuild leaves them as-is.
// ─────────────────────────────────────────────────────────────────────────────

// GLib – variant types, timeout scheduling
declare namespace imports.gi.GLib {
  class Variant {
    constructor(sig: string, value: unknown);
    unpack(): unknown;
    deep_unpack(): unknown;
  }
  class VariantType {
    constructor(sig: string);
  }
  function timeout_add(priority: number, interval: number, fn: () => boolean): number;
  function source_remove(id: number): boolean;
  const PRIORITY_DEFAULT: number;
}

// GObject – base class, signal connections
declare namespace imports.gi.GObject {
  class Object {
    connect(signal: string, handler: (...args: unknown[]) => unknown): number;
    disconnect(id: number): void;
  }
}

// Gio – DBus, subprocess
declare namespace imports.gi.Gio {
  const DBus: {
    system: DBusConnection;
  };

  interface DBusConnection {
    call(
      busName: string,
      objectPath: string,
      interfaceName: string,
      methodName: string,
      parameters: imports.gi.GLib.Variant | null,
      replyType: imports.gi.GLib.VariantType | null,
      flags: number,
      timeoutMsec: number,
      cancellable: null,
      callback: (conn: DBusConnection, result: AsyncResult) => void
    ): void;
    call_finish(result: AsyncResult): imports.gi.GLib.Variant;
    signal_subscribe(
      sender: string | null,
      interfaceName: string | null,
      member: string | null,
      objectPath: string | null,
      arg0: string | null,
      flags: number,
      callback: (
        conn: DBusConnection,
        senderName: string,
        objectPath: string,
        interfaceName: string,
        signalName: string,
        parameters: imports.gi.GLib.Variant
      ) => void
    ): number;
    signal_unsubscribe(subscriptionId: number): void;
  }

  interface AsyncResult {}

  const DBusCallFlags: { NONE: number };
  const DBusSignalFlags: { NONE: number };
}

// Clutter – actor base, layout
declare namespace imports.gi.Clutter {
  class Actor {
    show(): void;
    hide(): void;
    destroy(): void;
  }
  const ActorAlign: {
    START: number;
    CENTER: number;
    END: number;
    FILL: number;
  };
}

// St – Shell Toolkit widgets
declare namespace imports.gi.St {
  interface BoxLayoutParams {
    vertical?: boolean;
    style_class?: string;
    style?: string;
    x_expand?: boolean;
    y_expand?: boolean;
    x_align?: number;
    y_align?: number;
  }
  interface LabelParams {
    text?: string;
    style_class?: string;
    style?: string;
    x_expand?: boolean;
    y_expand?: boolean;
    x_align?: number;
    y_align?: number;
  }
  interface ButtonParams {
    label?: string;
    style_class?: string;
    style?: string;
    reactive?: boolean;
    can_focus?: boolean;
    track_hover?: boolean;
    x_expand?: boolean;
  }
  interface IconParams {
    icon_name?: string;
    icon_size?: number;
    style_class?: string;
    style?: string;
  }

  class Widget extends imports.gi.Clutter.Actor {
    add_child(child: Widget): void;
    remove_child(child: Widget): void;
    destroy_all_children(): void;
    set_style(style: string): void;
    get_children(): Widget[];
  }
  class BoxLayout extends Widget {
    constructor(params?: BoxLayoutParams);
  }
  class Label extends Widget {
    constructor(params?: LabelParams);
    set_text(text: string): void;
    readonly clutter_text: { set_markup(markup: string): void };
  }
  class Button extends Widget {
    constructor(params?: ButtonParams);
    set_label(text: string): void;
    connect(signal: "clicked", handler: (btn: Button) => void): number;
  }
  class Icon extends Widget {
    constructor(params?: IconParams);
  }
  const IconType: { SYMBOLIC: number; FULLCOLOR: number };
}

// Mainloop – timer helpers
declare namespace imports.mainloop {
  function timeout_add(ms: number, fn: () => boolean): number;
  function source_remove(id: number): boolean;
}

// Cinnamon Desklet base class
declare namespace imports.ui.desklet {
  interface DeskletMeta {
    uuid: string;
    path: string;
    name: string;
  }

  class Desklet {
    constructor(meta: DeskletMeta, deskletId: number);
    setHeader(text: string): void;
    setContent(actor: imports.gi.St.Widget): void;
    on_desklet_removed(): void;
  }
}
