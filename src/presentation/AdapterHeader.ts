import type { Adapter } from "../domain/entities/Adapter";

const St = imports.gi.St;

export interface AdapterHeaderHandle {
  widget: StBoxLayout;
  update(adapter: Adapter): void;
}

/**
 * Builds the adapter header row with power status and toggle button.
 * Exposes an update() handle so the composition root can refresh state
 * without rebuilding the widget tree.
 */
export function buildAdapterHeader(
  onToggle: (powered: boolean) => void
): AdapterHeaderHandle {
  const row = new St.BoxLayout({
    vertical: false,
    style_class: "bt-adapter-header",
    x_expand: true,
  });

  const titleLabel = new St.Label({
    text: "Bluetooth",
    style_class: "bt-adapter-label",
    x_expand: true,
  });

  const statusLabel = new St.Label({
    text: "",
    style_class: "bt-adapter-status",
  });

  const toggleBtn = new St.Button({
    label: "",
    style_class: "bt-power-btn",
    reactive: true,
    can_focus: true,
    track_hover: true,
  });

  let _currentPowered = false;

  toggleBtn.connect("clicked", () => {
    onToggle(!_currentPowered);
  });

  row.add_child(titleLabel);
  row.add_child(statusLabel);
  row.add_child(toggleBtn);

  function update(adapter: Adapter): void {
    _currentPowered = adapter.powered;
    if (adapter.powered) {
      statusLabel.set_text("on");
      statusLabel.set_style("color: #57e389; font-size: 11px; margin-left: 6px;");
      toggleBtn.set_label("Turn Off");
    } else {
      statusLabel.set_text("off");
      statusLabel.set_style("color: rgba(255,255,255,0.4); font-size: 11px; margin-left: 6px;");
      toggleBtn.set_label("Turn On");
    }
  }

  return { widget: row, update };
}
