# Vercel Kiosk Tablet & Laptop USB Thermal Printer Bridge Guide

**Last Updated:** 2026-11-30  
**System:** Heart Check PHC  

---

## 0. Built-In Direct Printing Options (No Bridge Needed)

Before creating an optional laptop bridge script, check whether your hardware can use one of the built-in printing paths already integrated into Heart Check PHC:

1. **Direct Tablet WebUSB Printing (Android + USB-C OTG over HTTPS):** Android tablets running Google Chrome with a USB-C OTG adapter can print **directly to a USB thermal printer via WebUSB** (`lib/printer/webPrinter.ts`, configured with `THERMAL_PRINTER_USB_FILTERS` covering USB Printer Class 7 and common ESC/POS vendor IDs) over HTTPS (such as Vercel or local Caddy HTTPS) with zero external bridge scripts or separate laptops.
2. **Built-In TCP Network Printing (`PRINTER_IP` / Port 9100):** For Ethernet/Wi-Fi ESC/POS thermal printers reachable from the Next.js server host, `app/api/print-ticket/route.ts` natively dispatches raw TCP print jobs to `PRINTER_IP` (or `PRINTER_HOST`) on port `9100` before falling back to local `/dev/usb/lp*` device nodes or returning an `escposBase64` payload for WebUSB/Web Serial.

Use the optional Supabase Realtime bridge guide below **only** when your tablet has no USB-C OTG adapter (or runs iOS/Safari without WebUSB) and your USB thermal printer must stay plugged into a separate Linux laptop. Note that `scripts/print-bridge.mjs` is an optional local bridge script you create on that laptop—it is not bundled in `scripts/` in the repository.

---

## 1. Problem Overview & Hardware Constraints

This setup addresses the following physical deployment scenario:
1. **Cloud Deployment:** The Heart Check PHC system is hosted live on **Vercel** (`https://your-domain.vercel.app`).
2. **Kiosk on Tablet:** The self-service patient intake kiosk (`/kiosk`) is displayed on a tablet running in a web browser.
3. **No Tablet OTG:** The tablet has no USB OTG adapter, preventing the thermal printer from connecting directly to the tablet.
4. **Printer Wired to Laptop:** The ESC/POS thermal receipt printer is plugged directly into a laptop via a standard USB cable.
5. **Cloud-to-Local Barrier:** Vercel functions run in AWS serverless data centers and cannot communicate directly with private IP addresses or local device nodes (`/dev/usb/lp0`).

---

## 2. Architecture: Supabase Realtime Cloud-to-Hardware Bridge

Both the tablet (on Vercel) and the laptop connect to the same **Supabase** cloud database. 

Instead of routing print jobs through local network requests or cables, the system uses **Supabase Realtime WebSockets** as a high-speed wireless bridge:

```
┌─────────────────────────────────┐
│         PATIENT TABLET          │
│   (Vercel: .../kiosk)           │
│                                 │
│   Patient completes check-in    │
│   and confirms registration     │
└───────────────┬─────────────────┘
                │
                ▼  (Cloud HTTPS)
┌─────────────────────────────────┐
│        SUPABASE DATABASE        │
│   Row inserted into `patients`  │
└───────────────┬─────────────────┘
                │
                ▼  (Realtime WebSocket Event in ~50ms)
┌─────────────────────────────────┐
│           YOUR LAPTOP           │
│   Running `print-bridge.mjs`    │
│   Catches new patient event     │
└───────────────┬─────────────────┘
                │
                ▼  (Writes binary ESC/POS stream to /dev/usb/lp0)
┌─────────────────────────────────┐
│     PHYSICAL THERMAL PRINTER    │
│   Ticket prints immediately     │
└─────────────────────────────────┘
```

- When a patient finishes check-in on the tablet, a new row is inserted into the `patients` table.
- A lightweight Node.js script on the laptop catches the `INSERT` event over WebSockets in approximately 50 to 100 milliseconds.
- The laptop immediately compiles the ESC/POS receipt commands and writes them to `/dev/usb/lp0`.
- The receipt prints right next to the laptop with zero cables attached to the tablet.

---

## 3. Step-by-Step Setup Guide

### Step 1: Configure Linux USB Permissions on Your Laptop

On Linux, USB printer device nodes are owned by `root:lp` with restricted permissions. Grant write permissions to your user account:

#### One-Time Permanent Rule (Recommended)
Create a udev rule so permissions persist across reboots and reconnections:
```bash
sudo nano /etc/udev/rules.d/99-thermal-printer.rules
```
Paste the following lines:
```udev
SUBSYSTEM=="usb", ATTRS{bInterfaceClass}=="07", MODE="0666", GROUP="lp"
KERNEL=="lp[0-9]*", SUBSYSTEM=="usbmisc", MODE="0666", GROUP="lp"
```
Reload the udev service:
```bash
sudo udevadm control --reload-rules && sudo udevadm trigger
```

#### Quick Temporary Grant
If testing immediately:
```bash
sudo chmod 666 /dev/usb/lp*
```

Verify your printer is detected:
```bash
ls -l /dev/usb/lp*
```
You should see `/dev/usb/lp0` with `crw-rw-rw-` permissions.

---

### Step 2: Create the Optional Print Bridge Script

`scripts/print-bridge.mjs` is not bundled in the repository. Create it locally on your bridge laptop at `scripts/print-bridge.mjs`:

```javascript
/**
 * @file scripts/print-bridge.mjs
 * @description Optional local hardware print bridge connecting cloud Supabase to a USB thermal printer.
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

// 1. Read environment variables from .env.local
const envPath = path.resolve(process.cwd(), '.env.local');
const envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

function getEnv(key) {
  const match = envContent.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return match ? match[1].trim().replace(/^["']|["']$/g, '') : process.env[key];
}

const SUPABASE_URL = getEnv('NEXT_PUBLIC_SUPABASE_URL');
const SUPABASE_KEY = getEnv('SUPABASE_SERVICE_ROLE_KEY') || getEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY');

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('[ERROR] Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// 2. Identify available Linux USB printer node
function getPrinterDevice() {
  const candidates = ['/dev/usb/lp0', '/dev/usb/lp1', '/dev/usb/lp2'];
  for (const node of candidates) {
    if (fs.existsSync(node)) return node;
  }
  return null;
}

// 3. Sanitize printable strings to prevent ESC/POS control-sequence injection
function sanitizeText(input) {
  if (typeof input !== 'string') return '';
  return input.replace(/[\x00-\x1f\x7f-\x9f]/g, '').trim();
}

// 4. Format Estimated Wait Time for 32-character thermal receipts (matches constants/texts/ewtTexts.ts)
function formatEwtReceiptLabel(minutes) {
  if (minutes === null || minutes === undefined || Number.isNaN(Number(minutes)) || Number(minutes) < 0) {
    return 'Unavailable';
  }
  const m = Number(minutes);
  if (m < 10) return '< 10 minutes';
  if (m < 30) return '~10-30 minutes';
  if (m < 60) return '~30 min - 1 hr';
  if (m < 120) return '~1 to 2 hours';
  if (m <= 180) return '~2 to 3 hours';
  return '> 3 hours';
}

// 5. Build ESC/POS formatted receipt matching app/api/print-ticket/route.ts
function buildTicketEscPos(patient) {
  const ESC = '\x1b';
  const GS = '\x1d';
  const RESET = ESC + '@';
  const HIGH_DENSITY = ESC + '7\x07\x14\x02';
  const DOUBLE_STRIKE_ON = ESC + 'G\x01';
  const DOUBLE_STRIKE_OFF = ESC + 'G\x00';
  const CENTER = ESC + 'a\x01';
  const LEFT = ESC + 'a\x00';
  const BOLD_ON = ESC + 'E\x01';
  const BOLD_OFF = ESC + 'E\x00';
  const LARGE_FONT = GS + '!\x11';
  const NORMAL_FONT = GS + '!\x00';
  const CUT = GS + 'V\x00';

  const now = new Date();
  const dateStr = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  const timeStr = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  const safeQueueNumber = sanitizeText(String(patient.patientNum || ''));
  const safeService = sanitizeText(patient.service) || 'General Service';
  const rawCubicle =
    sanitizeText(patient.cubicleNum) ||
    (Array.isArray(patient.preferredCubicleNums) && sanitizeText(patient.preferredCubicleNums[0])) ||
    'Waiting Area';
  const displayCubicle = rawCubicle === 'Waiting Area' ? rawCubicle : rawCubicle.replace(/^cubicle\s*/i, '');
  const ewtReceiptText = formatEwtReceiptLabel(patient.estimated_wait_minutes);

  return (
    RESET +
    HIGH_DENSITY +
    DOUBLE_STRIKE_ON +
    CENTER +
    BOLD_ON +
    'QUEUE TICKET\n' +
    BOLD_OFF +
    '================================\n' +
    LEFT +
    `Date: ${dateStr}\n` +
    `Time: ${timeStr} (PHT)\n` +
    BOLD_ON +
    `Service: ${safeService}\n` +
    `Cubicle: ${displayCubicle}\n` +
    BOLD_OFF +
    '--------------------------------\n' +
    CENTER +
    LARGE_FONT +
    BOLD_ON +
    `${safeQueueNumber}\n` +
    BOLD_OFF +
    NORMAL_FONT +
    '--------------------------------\n' +
    LEFT +
    BOLD_ON +
    `Est. Wait: ${ewtReceiptText}\n` +
    BOLD_OFF +
    '================================\n' +
    CENTER +
    'Mangyaring maghintay na tawagin\n' +
    'ang inyong numero sa\n' +
    'Rehistrasyon.\n\n' +
    'Please wait for your number\n' +
    'to be called at Registration.\n' +
    '* Oras ay pagtatantya lamang.\n' +
    '================================\n' +
    DOUBLE_STRIKE_OFF +
    '\n\n\n\n\n' +
    CUT
  );
}

// 6. In-memory deduplication set
const printedIds = new Set();

async function handlePrint(patient) {
  if (!patient || !patient.patientNum || printedIds.has(patient.id)) return;
  printedIds.add(patient.id);

  const printerNode = getPrinterDevice();
  if (!printerNode) {
    console.warn(`[WARNING] Ticket ${patient.patientNum} created, but no /dev/usb/lp* device was detected on laptop.`);
    return;
  }

  try {
    const rawData = buildTicketEscPos(patient);
    fs.writeFileSync(printerNode, Buffer.from(rawData, 'latin1'));
    console.log(`[SUCCESS] Printed Ticket ${patient.patientNum} for ${patient.service} on ${printerNode}`);
  } catch (err) {
    console.error(`[ERROR] Failed to write to ${printerNode}:`, err.message);
  }
}

// 7. Connect and subscribe to Supabase Realtime
console.log('----------------------------------------------------');
console.log('Heart Check PHC - Hardware Print Bridge Active');
console.log(`Target Printer: ${getPrinterDevice() || 'None detected (plug in USB printer)'}`);
console.log('Waiting for ticket creation from Vercel kiosk...');
console.log('----------------------------------------------------');

supabase
  .channel('kiosk-hardware-print-bridge')
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'patients' }, (payload) => {
    if (payload.new && !payload.new.is_historical) {
      handlePrint(payload.new);
    }
  })
  .subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      console.log('[READY] Subscribed to Supabase Realtime.');
    }
  });
```

---

### Step 3: Run the Print Bridge on Your Laptop

In your terminal on the laptop:
```bash
node scripts/print-bridge.mjs
```

Expected startup output:
```text
----------------------------------------------------
Heart Check PHC - Hardware Print Bridge Active
Target Printer: /dev/usb/lp0
Waiting for ticket creation from Vercel kiosk...
----------------------------------------------------
[READY] Subscribed to Supabase Realtime.
```

Leave this terminal window running in the background during your kiosk testing or operation.

---

### Step 4: Test from the Tablet

1. Open your Vercel deployment on the tablet:
   ```text
   https://your-domain.vercel.app/kiosk
   ```
2. Complete patient intake (select patient type, service, and submit).
3. The moment the ticket is confirmed on the tablet, the laptop terminal will log (using the service numeric prefix scheme, e.g., `5001` for Adult Consultation or `2001` for Pedia Consultation):
   ```text
   [SUCCESS] Printed Ticket 5001 for Consultation on /dev/usb/lp0
   ```
4. The ticket cuts and ejects from the thermal printer.

---

## 4. Operational Checklist & Troubleshooting

| Symptom | Cause | Solution |
| :--- | :--- | :--- |
| `Target Printer: None detected` | Printer is unplugged or switched off. | Ensure the USB cable is firmly connected to your laptop and power switch is ON. Run `ls -l /dev/usb/lp*`. |
| `[ERROR] Failed to write to /dev/usb/lp0: EACCES` | Linux permission restriction. | Run `sudo chmod 666 /dev/usb/lp0` or verify the udev rule in Step 1. |
| `[ERROR] Missing Supabase credentials` | `.env.local` not found in root. | Ensure `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are defined in `.env.local`. |
| Ticket prints blank or text is faint | Thermal paper roll inserted backward or low heat. | Flip paper roll so the heat-sensitive side faces the thermal head. The script automatically applies high-density heating pulses (`ESC 7`). |
| Tablet displays fallback screen | Tablet browser cannot reach local hardware. | This is expected behavior on Vercel without local USB. The fallback screen allows patients to take a photo or receive SMS while the laptop prints the physical paper slip. |

