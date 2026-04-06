import type { Device } from "../domain/entities/Device";

const St = imports.gi.St;
const Mainloop = imports.mainloop;

export interface DeviceRowHandle {
  widget: StBoxLayout;
  showError(msg: string): void;
}

/**
 * Builds one device row widget.
 * Returns the widget and a showError handle for inline error feedback.
 * Contains no business logic — pure UI factory.
 */
export function buildDeviceRow(
  device: Device,
  onConnect: (path: string) => void,
  onDisconnect: (path: string) => void
): DeviceRowHandle {
  const row = new St.BoxLayout({
    vertical: false,
    style_class: "bt-device-row",
    x_expand: true,
  });

  // Name label
  const nameLabel = new St.Label({
    text: device.name,
    style_class: device.connected
      ? "bt-device-name"
      : "bt-device-name bt-device-name-disconnected",
    x_expand: true,
  });
  nameLabel.clutter_text.set_markup(
    `<span${device.connected ? "" : ' alpha="80%"'}>${escapeMarkup(device.name)}</span>`
  );

  // Status dot
  const dot = new St.Label({
    text: "●",
    style_class: device.connected ? "bt-status-dot bt-status-connected" : "bt-status-dot bt-status-disconnected",
  });

  // Action button
  const btn = new St.Button({
    label: device.connected ? "Disconnect" : "Connect",
    style_class: device.connected ? "bt-btn-disconnect" : "bt-btn-connect",
    reactive: true,
    can_focus: true,
    track_hover: true,
  });
  btn.connect("clicked", () => {
    if (device.connected) {
      onDisconnect(device.path);
    } else {
      onConnect(device.path);
    }
  });

  // Error label (hidden by default)
  const errorLabel = new St.Label({
    text: "",
    style_class: "bt-error-label",
  });
  errorLabel.hide();

  const rightCol = new St.BoxLayout({ vertical: true });
  rightCol.add_child(btn);
  rightCol.add_child(errorLabel);

  row.add_child(nameLabel);
  row.add_child(dot);
  row.add_child(rightCol);

  let clearTimerId = 0;

  return {
    widget: row,
    showError(msg: string) {
      errorLabel.set_text(msg);
      errorLabel.show();
      if (clearTimerId) {
        Mainloop.source_remove(clearTimerId);
      }
      clearTimerId = Mainloop.timeout_add(3000, () => {
        errorLabel.set_text("");
        errorLabel.hide();
        clearTimerId = 0;
        return false; // do not repeat
      });
    },
  };
}

function escapeMarkup(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
