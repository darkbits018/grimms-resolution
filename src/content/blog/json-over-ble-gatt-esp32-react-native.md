---
title: "Designing a Reliable JSON-over-BLE GATT Protocol Between ESP32 and React Native"
description: "Notes on designing a clean BLE GATT command/event contract (BF-<MAC>) between an ESP32 round-display gauge and an Expo React Native companion app."
pubDate: 2026-12-07
tags: ["esp32", "ble", "react-native", "iot"]
featured: false
readingTime: "5 min read"
---

When building **Bike Face**—a custom round-screen ESP32 dashboard with a rotary encoder—the phone app and the microcontroller needed a predictable way to exchange telemetry, navigation cues, and face-switching commands over Bluetooth Low Energy (BLE).

## Why Raw Ad-Hoc Strings Break Fast

Sending unversioned comma-separated strings over a single BLE characteristic works for a 10-minute demo, then falls apart as soon as:

- A payload exceeds the default 20-byte BLE ATT MTU.
- The phone reconnects mid-ride and doesn't know what state the ESP32 is in.
- You add a new gauge mode and break older firmware.

## Separating Command and Event Characteristics

Instead of cramming everything into one characteristic, split the GATT service into explicit roles:

| Characteristic | Direction | Purpose |
| --- | --- | --- |
| `CMD_RX` (Write) | Phone → ESP32 | JSON commands (switch face, push nav turn, sync time) |
| `EVT_TX` (Notify) | ESP32 → Phone | Encoder events, battery/status heartbeats, ACKs |

Keeping payloads compact JSON with explicit `v` (protocol version) and `type` fields makes debugging trivial on both the Expo app and the Arduino/ESP32 sketch:

```json
{
  "v": 1,
  "type": "set_face",
  "face": "telemetry"
}
```

## Negotiating MTU on Connect

Always request a larger MTU (e.g., `247` bytes) immediately after connecting in React Native before writing JSON commands, and still guard your firmware parser against partial writes or disconnects.
