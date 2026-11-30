# Thermal Receipt Printer Setup & Architecture Guide

**Last Updated:** 2026-11-30

Comprehensive technical specification and operational instructions for configuring ESC/POS thermal receipt printers across **Heart Check PHC** workstations and touchscreen kiosks.

---

## 1. Architectural Overview: Solving Web-Based Hardware Printing

Web browsers operate inside a strict security sandbox that isolates web pages from direct operating system drivers and physical local hardware buses. Historically, printing to thermal receipt printers from web applications required:
1. Hardcoded physical USB connection to the specific host server machine running Linux device nodes (`/dev/usb/lp0`).
2. Manual elevated terminal execution (`sudo chmod 666 /dev/usb/lp*`) on every system boot or hardware reconnection.
3. Inability for tablets, mobile phones, or remote workstations to trigger ticket printing.

**Heart Check PHC** resolves this through a **Hybrid Dual-Tier Printer Engine** supporting both direct plug-and-play USB detection and network-wide wireless printing:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                          HEART CHECK PHC WEB CLIENTS                            │
│           (Touchscreen Kiosk / Nurse Station / Tablets / Smartphones)            │
└───────────────┬─────────────────────────────────────────────────┬───────────────┘
                │                                                 │
   [Tier 1: Direct USB Detection]                   [Tier 2: Network / Ethernet]
   WebUSB / Web Serial API (navigator.usb)          POST /api/print-ticket
                │                                                 │
                ▼                                                 ▼
   ┌──────────────────────────┐                    ┌──────────────────────────────┐
   │ Chromium Web Sandbox     │                    │ Next.js Backend Handler      │
   │ Direct Bulk OUT Endpoint │                    │ Parameterized ESC/POS Stream │
   └────────────┬─────────────┘                    └──────────────┬───────────────┘
                │                                                 │
                │                                                 ▼
                │                                  TCP/IP Raw Socket (Port 9100)
                │                                                 │
                ▼                                                 ▼
   ┌──────────────────────────┐                    ┌──────────────────────────────┐
   │ Physical USB Printer     │                    │ Clinic LAN Thermal Printer   │
   │ (Attached to Device)     │                    │ (Ethernet / Router Switch)   │
   └──────────────────────────┘                    └──────────────────────────────┘
```

---

## 2. Tier 1: Direct USB Detection via WebUSB (Zero Commands)

### How It Works
Modern Chromium browsers (Google Chrome, Microsoft Edge, Opera, Chromium kiosk builds) support the **WebUSB API** (`navigator.usb`) and **Web Serial API** (`navigator.serial`). This allows the web application to communicate directly with USB thermal receipt printers from the browser without invoking shell commands or server device nodes.

In `lib/printer/webPrinter.ts`, `pairUsbPrinter()` requests device access using `THERMAL_PRINTER_USB_FILTERS` — combining USB-IF Printer Class 7 (`{ classCode: 7 }`) with **18 common thermal printer and USB-to-serial vendor IDs** (`0x0483`, `0x04b8`, `0x0519`, `0x1119`, `0x1d90`, `0x1504`, `0x0fe6`, `0x0416`, `0x0dd4`, `0x1a86`, `0x1fc9`, `0x6868`, `0x28e9`, `0x0493`, `0x0471`, `0x067b`, `0x10c4`, `0x0403`), with an automatic fallback to `{ classCode: 7 }` if a browser rejects extended vendor filters. This complies with W3C WebUSB specifications prohibiting empty filter arrays and ensures reliable pairing across both desktop Chrome and Android tablets connected via USB-C OTG adapters.

### Setup Instructions
1. **Connect Printer:** Plug the thermal printer USB cable into the kiosk touchscreen PC, laptop, or Android tablet.
2. **Open Browser:** Launch Google Chrome or Microsoft Edge and navigate to Heart Check PHC (`https://.../kiosk` or `/superadmin/customization`).
3. **One-Time Pairing & Diagnostics (`HardwarePrinterConfigCard.tsx`):**
   - In `/superadmin/customization`, navigate to the **Hardware Thermal Receipt Printer** card.
   - Tap **Pair USB Printer** to open the native WebUSB picker (or **Pair Serial / COM Printer** for virtual COM / RS-232 thermal printers).
   - Select your thermal printer (e.g. *POS-80*, *Epson TM-T82*, *Xprinter*, or *USB Printing Support*) and click **Connect**.
   - Once paired, tap **Test USB Print** to verify browser-direct printing, or tap **Test Server Node (/dev/usb/lp\*)** to verify host Linux USB node printing via `/api/superadmin/test-printer`.
4. **Automatic Detection:**
   - Once authorized, the browser origin permanently stores hardware permissions.
   - When the kiosk reloads or when the printer is unplugged and reconnected, the web application **automatically detects** the peripheral via hardware event listeners (`navigator.usb.addEventListener('connect')`).
   - Zero terminal commands or scripts are ever needed on daily operation.

---

## 3. Tier 2: Network / Ethernet IP Printing (Port 9100)

### How It Works
Connecting the thermal printer directly to the hospital/clinic local area network (LAN) provides universal device compatibility. Any device on the clinic Wi-Fi (nurse tablets, registration desks, patient smartphones, and touchscreen kiosks) can print queue tickets without any physical USB cables connected to the user device.

### Setup Instructions
1. **Physical Cabling:** Connect the thermal printer's RJ-45 Ethernet port to the clinic router or network switch using a standard Cat5e/Cat6 cable.
2. **Identify Printer IP Address:**
   - Turn off the printer power switch.
   - Press and hold the **FEED** button while switching power **ON**.
   - Release the button after 2 seconds. The printer outputs a self-test diagnostic slip showing its IP address (e.g., `192.168.1.200` or DHCP address).
3. **Configure Heart Check PHC:**
   - **Option A (Environment Variable):** In your `.env.local` file, specify:
     ```bash
     PRINTER_IP=192.168.1.200
     ```
   - **Option B (SuperAdmin Panel):** Open `/superadmin/customization`, enter the IP address in the **Network Printer IP Address** field, and tap **Save Local IP**.
4. **Test Network Socket & Timeout Budgets:**
   - Tap **Test Network Socket (Port 9100)** to dispatch a diagnostic receipt via `POST /api/superadmin/test-printer` (4,000ms socket timeout).
   - Production kiosk ticket prints (`POST /api/print-ticket`) enforce a **1,500ms** TCP socket timeout so offline network printers never stall patient check-in, while status probes (`GET /api/print-ticket`) enforce a **2,000ms** socket timeout.

---

## 4. Permanent Linux `usblp` Blacklist & udev Rule (Direct WebUSB for Localhost and Cloud/Vercel)

On Linux (e.g., Ubuntu, Debian, Raspberry Pi OS), two defaults interfere with Chrome WebUSB:
1. The kernel `usblp` module automatically claims Interface 0 on USB Class 7 printers, causing `device.claimInterface(0)` to fail with `EBUSY` / `Unable to claim interface`.
2. Raw USB device nodes default to restrictive root/group permissions, causing `Access denied` in Chromium.

Unloading and blacklisting `usblp` alongside a permanent udev rule allows Chrome WebUSB to communicate directly with the thermal printer across both local hosts (`https://localhost`) and cloud deployments (e.g., Vercel) with zero per-boot commands.

### One-Time Command (Matches `HardwarePrinterConfigCard.tsx`)
Run this single command once in a Linux terminal (or click **Copy 1-Time Command** in `/superadmin/customization`):

```bash
sudo modprobe -r usblp && echo "blacklist usblp" | sudo tee /etc/modprobe.d/blacklist-usblp.conf && echo 'SUBSYSTEM=="usb", ATTRS{idVendor}=="0483", ATTRS{idProduct}=="070b", MODE="0666"' | sudo tee /etc/udev/rules.d/99-xprinter.rules && sudo udevadm control --reload-rules && sudo udevadm trigger
```

What this performs:
1. Unloads `usblp` immediately (`sudo modprobe -r usblp`) and blacklists it persistently in `/etc/modprobe.d/blacklist-usblp.conf`.
2. Installs `/etc/udev/rules.d/99-xprinter.rules` granting `MODE="0666"` access to the STMicroelectronics/Xprinter USB ID (`idVendor=="0483"`, `idProduct=="070b"` — adjust vendor/product IDs if using another model).
3. Reloads and triggers `udevadm` so permissions apply immediately without rebooting.

### 4.1 Automatic Fallback When `usblp` Remains Active on Local Linux Servers
If `usblp` is intentionally kept loaded on a local Linux server host:
- When Chrome attempts `device.claimInterface(0)` and encounters `WEBUSB_INTERFACE_CLAIMED_BY_KERNEL` / `Unable to claim interface`, `HardwarePrinterConfigCard.tsx` and the print pipeline automatically fall back to the local host device node (`/dev/usb/lp2`, `/dev/usb/lp0`, `/dev/usb/lp1`) via the backend.
- Note that `/dev/usb/lp*` fallback only applies when the Next.js server runs on the same machine as the USB printer; for cloud/Vercel deployments, the `usblp` blacklist + udev rule above is required so browser WebUSB can claim the printer directly.
- On Windows and Android, `usblp` does not exist; WebUSB claims the interface directly with zero conflicts.

---

## 5. Non-Linux Operating Systems (Windows, Android Kiosks & Tablets)

The `chmod` command and `/dev/usb/lp*` device nodes are exclusive to Linux. If your touchscreen kiosk or tablet runs **Windows** or **Android**, you **never** need to run terminal commands:

### A. Windows Touchscreens & Kiosks
- **No Command Prompt Needed:** Windows does not have `chmod` or permission blocks on user-space USB devices.
- **WebUSB Detection:** 
  1. Plug the printer into any USB port. Windows automatically configures the hardware via Plug-and-Play.
  2. In Google Chrome or Microsoft Edge, navigate to `/superadmin/customization` and click **Pair USB Printer**.
  3. Select your printer and click **Connect**.
  4. Chrome saves this permission permanently. Whenever the printer is disconnected and plugged back in, the web app detects it automatically.
- **Native Silent Printing Alternative:** If you have installed standard manufacturer Windows drivers (e.g., Epson APD or POS-80 driver), you can also launch Chrome in silent kiosk mode with the flag:
  ```cmd
  chrome.exe --kiosk --kiosk-printing "https://your-domain.phc/kiosk"
  ```
  This prints tickets silently without displaying any print preview dialogs.

### B. Android Kiosks & Tablets (Samsung Galaxy Tab, Sunmi, Elo Touch)
- **Zero Terminal Commands:** Android has no command line interface for users.
- **USB Plug-and-Play Detection:**
  1. Connect the printer to the Android tablet using a standard USB-C / OTG adapter cable.
  2. Android displays a native operating system permission prompt:
     *"Allow Chrome to access [USB Device]?"* with a checkbox *"Always open Chrome when this device is connected"*.
  3. Tap **Always Allow** and select **OK**.
  4. The web application immediately gains persistent hardware access. Auto-detection functions on every check-in without prompting again.
- **Wireless Network Mode (Recommended for Android Tablets):**
  - Connect the printer to your clinic router using an Ethernet cable.
  - The Android tablet communicates wirelessly over the clinic Wi-Fi. When the patient confirms check-in, the server transmits the ESC/POS stream directly to Port 9100.
  - No physical cables are needed on the patient touchscreen tablet.

### C. Apple iPad & iOS Devices
- Apple Safari on iOS restricts the WebUSB API. 
- For iPad-based kiosks or mobile nurse workstations, use **Tier 2 (Network / Ethernet Socket Port 9100)**: tickets dispatch wirelessly over the clinic network to the shared printer with zero setup on the iPad.

---

## 6. Kiosk Hardware Telemetry & Automatic Failover Flow

The system integrates real-time printer hardware status telemetry based on the ESC/POS standard specification:

### Real-Time Status Transmission (`DLE EOT n`)
1. **DLE EOT 1 (`\x10\x04\x01`):** Evaluates printer online/offline bit.
2. **DLE EOT 2 (`\x10\x04\x02`):** Detects printer platen cover open state and paper-out print halts.
3. **DLE EOT 3 (`\x10\x04\x03`):** Detects auto-cutter mechanical errors and paper jams.
4. **DLE EOT 4 (`\x10\x04\x04`):** Telemetry from continuous paper sensors (paper roll empty and paper near-end low warnings).

### Queueing Resilience (Allowing Intake Without Printer)
In hospital outpatient departments (OPD), blocking patient intake when a physical printer runs out of paper or disconnects would paralyze triage and registration. Heart Check PHC enforces continuous clinic operations:
- When the printer hardware condition is `not_detected`, `offline`, `out_of_paper`, or `paper_jam`, patient queue tickets are still generated normally without restriction.
- On the phone input screen (`app/kiosk/pages/sms-input/`), an advisory banner informs patients that physical printing is unavailable and encourages SMS delivery.
- Both "Continue" and "Skip" remain fully operational.

### On-Screen Fallback Modal (`app/kiosk/pages/queue-print/`)
If neither the server printer nor client WebUSB/Web Serial can print the physical receipt, `QueuePrintContent.tsx` keeps the full digital queue ticket (service, hero queue number, EWT range, cubicle, and PHT timestamp) displayed on screen and opens **`QueuePrintNoticeModal.tsx`**:
1. **Diagnostic Reason Callout:** Clearly displays the bilingual Filipino/English reason physical printing could not proceed (`out_of_paper`, `paper_jam`, `cover_open`, `offline`, or `not_detected`).
2. **Smartphone Photo Guidance:** Displays a camera icon and bilingual instructions advising the patient to photograph the on-screen digital ticket after dismissing the notice modal.
3. **10-Second Auto-Close Countdown & Notice Re-Open Link:** After the ticket loads, `QueuePrintContent.tsx` runs a **10-second auto-close countdown** back to `/kiosk/pages/kiosk-new-old-selection` and provides a button to re-open the printer notice modal if needed. (Mobile number entry for automatic SMS confirmation is already completed on the preceding SMS input screen; there is no SMS resend form rendered in the active `QueuePrintNoticeModal` path, and `QueuePrintFallbackCard.tsx` is not active in the current modal flow.)

---

## 7. Thermal Print Darkness & Density Optimization

When thermal prints appear faint or washed out, the cause is typically brief heating pulse duration or degraded paper coating. The system implements software-level thermal density optimization across all print templates:

1. **Heating Control (`ESC 7 \x07 \x14 \x02`):**
   - Instructs the printer controller to increase the dot burn time to 200 microseconds (`\x14`), enabling the heat-sensitive paper dye to fully react and produce solid black characters.
2. **Double-Strike Mode (`ESC G \x01`):**
   - Activates dual-pulse thermal burn per dot, significantly enhancing text thickness and contrast across non-bold fields.
3. **Hardware Checks:**
   - **Thermal Head Cleaning:** Clean the ceramic heating strip using a cotton swab moistened with isopropyl alcohol.
   - **Thermal Paper Quality:** Perform the fingernail scratch test; good paper produces an instant jet-black mark.
   - **Cradle & Roller Latch:** Ensure both sides of the printer lid click firmly shut to maintain constant platen pressure.

---

## 8. Developer & Security Checklist

- [x] Zero emojis in documentation, code, and comments.
- [x] Input sanitization strips illegal ESC/POS control sequences (`sanitizeText`).
- [x] Defensive patient verification before print generation (SEC-029).
- [x] Hardware mutex lock (`isPrinterBusy`) serializes concurrent writes.
- [x] Network socket timeouts strictly bounded: 1,500ms for kiosk ticket prints (`POST /api/print-ticket`), 2,000ms for status probes (`GET /api/print-ticket`), and 4,000ms for SuperAdmin diagnostic tests (`/api/superadmin/test-printer`).
- [x] Host IP validation rejects malformed strings and prevents SSRF.
- [x] Diagnostic endpoint `/api/superadmin/test-printer` guarded by `requireSuperadmin`.
- [x] High-density thermal heating parameters configured across ESC/POS templates.
