---
title: "Reverse-Engineering a 2001 USB Camera in Python Using Wireshark and pyusb"
description: "How I rescued photos from a 25-year-old JVC GC-A33 camera with no SD card slot and Windows 98-only TWAIN drivers using USB packet captures and Python."
pubDate: 2026-12-14
tags: ["python", "reverse-engineering", "hardware", "usb"]
featured: true
readingTime: "7 min read"
---

Found a 25-year-old **JVC GC-A33** digital camera with 8 MB of internal flash, no memory card slot, and drivers that stopped working after Windows XP (`0784:5260`). Instead of letting the photos sit trapped on flash forever, I sniffed the USB protocol and replaced the legacy TWAIN software with a cross-platform Python script.

## Why Modern OSes Can't Talk to It

Early-2000s cameras shipped before USB Mass Storage (MSC) or PTP/MTP became universal. Plugging the GC-A33 into Windows 11 gives you an unrecognized vendor-specific USB device (`VID 0x0784`, `PID 0x5260`) with no built-in class driver.

## Step 1: Capture the Handshake in a Windows XP VM

To see what the original Windows 98/XP software actually sends over the wire:

1. Booted a Windows XP VM with USB passthrough for `0784:5260`.
2. Installed the original Divio TWAIN driver inside the VM.
3. Captured the full photo-download session on the host with **Wireshark** (`USBPcap`).

Inspecting the `.pcapng` trace revealed two key patterns:

- **Vendor control writes** (`bmRequestType = 0x40`) to specific register indexes (`1035`, `1040`, `1051`) to wake the flash controller and arm the dump state (`0xb8`).
- **Isochronous IN transfers** on endpoint `0x82` carrying raw image frames back to the host.

## Step 2: Replaying the Protocol with `libusbK` and `pyusb`

On Windows 11, I bound the camera to `libusbK` using **Zadig** so `pyusb` could claim interface `0` directly:

```python
import usb.core
import usb.util

VID, PID = 0x0784, 0x5260
dev = usb.core.find(idVendor=VID, idProduct=PID)
if dev is None:
    raise RuntimeError("JVC GC-A33 not found")

dev.set_configuration()
# Trigger vendor control sequence observed in Wireshark
dev.ctrl_transfer(0x40, 0x01, 0x0000, 1035, b"\x01")
```

The trickiest bug was timing: reading endpoint `0x82` too early returned empty packets. Adding a readiness poll around the `0xb8` stream state fixed dropped frames so every photo on the 8 MB flash downloaded reliably.

## What's Next

The raw sensor dumps still looked washed out because the Windows XP TWAIN driver applied a proprietary Divio color pipeline (`DivioCAM.icm` + per-frame white balance gains). In the next post, I'll walk through reversing that color pipeline in Python so the 0.3 MP frames export as clean, color-graded TIFFs.
