---
title: "Modular 6-DOF Robotic Arm"
description: "A 6-DOF robotic arm built on a distributed electrical architecture: one custom RP2040, A4988, and AS5600 circular PCB per joint, daisy-chained over CAN bus and 12V power."
tags: ["Altium Designer", "PCB Design", "RP2040", "CAN Bus", "C / Pico SDK", "PIO", "Embedded Systems"]
date: "2026-12"
status: "PCB Finalized"
repo: "https://github.com/Rino6357/Modular-Robotic-Arm"
schematicPdf: "/projects/modular-robotic-arm/Robot_Arm.pdf"
gallery:
  - src: "/projects/modular-robotic-arm/3DTopView.png"
    caption: "3D Top View — RP2040 microcontroller, A4988 stepper driver, CAN transceiver, and power/bus headers"
  - src: "/projects/modular-robotic-arm/3DBottomView.png"
    caption: "3D Bottom View — Coaxial AS5600 12-bit magnetic rotary encoder centered over the motor shaft"
  - src: "/projects/modular-robotic-arm/TopViewRobotArmPCB.png"
    caption: "2D Copper & Silkscreen Layout — Circular per-joint PCB designed in Altium Designer"
  - src: "/projects/modular-robotic-arm/Schematic.png"
    caption: "Full Electrical Schematic"
    fullWidth: true
---

## Overview

Most multi-joint robotic arms wire every motor and sensor back to a single control box at the base, creating thick cable bundles that have to flex through every moving joint. This 6-DOF robotic arm takes a **modular, distributed electrical approach** instead: every joint is driven by a stepper motor carrying its own **identical custom circular PCB** (one board per joint).

All six boards share the exact same hardware design and firmware, linking together along the arm through a daisy-chained **CAN bus** and **12 V power line**. I own the electrical architecture, custom Altium PCB design, and embedded RP2040 firmware; mechanical modeling is being completed in collaboration with a Mechanical Engineering partner, with the finalized PCB revision ready for fabrication.

```
  [ HOST CONTROLLER ]
           |  12V Power + CAN Bus
           v
  +------------------+     +------------------+           +------------------+
  |  JOINT 1 NODE    |---->|  JOINT 2 NODE    |--- ... -->|  JOINT 6 NODE    |
  |  RP2040 + A4988  |     |  RP2040 + A4988  |           |  RP2040 + A4988  |
  |  AS5600 + CAN    |     |  AS5600 + CAN    |           |  AS5600 + CAN    |
  +------------------+     +------------------+           +------------------+
```

## Electrical & PCB Architecture (Altium Designer)

Each circular PCB is sized to mount directly behind a joint's stepper motor, keeping high-current motor traces short while placing the position sensor directly on-axis with the shaft:

- **Onboard Compute (`RP2040`):** Dual-core ARM Cortex-M0+ microcontroller backed by 16 MB of external QSPI flash, a 12 MHz crystal, Micro-USB for bench flashing and debugging, and dedicated `BOOTSEL` / `RUN` switches.
- **Stepper Power Stage (`A4988`):** Microstepping bipolar driver configurable from full-step down to 1/16-step resolution with full firmware control over step, direction, enable, sleep, and reset. Peak motor current is hardware-tuned to **1.9 A** (`50 mOhm` sense resistors with a `0.76 V` reference divider) and supported by `100 uF` bulk decoupling on the 12 V motor rail:

```
Vref  = 3.3 V * (3k / (10k + 3k)) = 0.76 V
Itrip = Vref / (8 * Rs) = 0.76 V / (8 * 0.05 Ohm) = 1.9 A
```

- **Coaxial Position Sensing (`AS5600`):** A 12-bit contactless magnetic rotary encoder sits dead-center on the underside of the PCB, reading a diametric magnet mounted to the motor shaft over I2C for closed-loop angle feedback without mechanical linkages.
- **Daisy-Chained CAN Bus (`SN65HVD234`):** A 3.3 V CAN transceiver with 120 Ohm termination feeds a 4-pin pass-through header carrying CAN and 12 V power to the next joint down the chain. Driving CAN directly from the RP2040's programmable I/O eliminates the need for a separate external CAN controller IC.
- **Dual-Source Logic Power:** 12 V power enters through an `XT60` connector, while Schottky OR-ing diodes feed an `NCP1117` 3.3 V regulator from either USB 5 V (for safe bench flashing without motor power) or the 12 V arm bus.

## Embedded Firmware & Dual-PIO Architecture

Every joint runs the same C firmware built on the Raspberry Pi Pico SDK (differentiated only by compile-time `NODE_ID=1..6`). To guarantee that bus traffic never causes stepper jitter, time-critical I/O is split across both of the RP2040's Programmable I/O (PIO) engines:

- **CAN Controller on `PIO0` (`can2040`):** Implements CAN 2.0B framing directly in hardware state machines paired with the `SN65HVD234` transceiver.
- **Hardware Step Generation on `PIO1` (`stepper.pio`):** Produces deterministic `STEP` pulses across **55 to 20,000 steps/s** through dynamic clock division while keeping pulse widths safely above the `A4988`'s `1 us` minimum.
- **Mid-Move Position Recovery:** If a move is aborted early by a `STOP` or emergency stop, the firmware halts `PIO1` and reads the remaining pulse count directly from the state machine's `X` scratch register, keeping internal `1/16`-step position tracking accurate to within +/-1 step.

## Custom 11-Bit CAN Arbitration Protocol

Standard 11-bit CAN frames encode both priority and destination as `CAN_ID = type * 8 + node` (`node = 0` for broadcast, `1..6` for joints). Because lower CAN IDs automatically win hardware bus arbitration, emergency stops and motion sync triggers always preempt routine status traffic:

```
ESTOP   (0)  Host -> All   [0 B]  Immediate halt, disable driver, FAULT state
SYNC    (1)  Host -> All   [0 B]  Start all ARMED joints simultaneously
STOP    (2)  Host -> Node  [0 B]  Halt motion and return to IDLE
MOVE    (3)  Host -> Node  [7 B]  Step count, step rate, and WAIT_SYNC flag
ENABLE  (4)  Host -> Node  [1 B]  Enable/disable driver; clears FAULT state
CONFIG  (5)  Host -> Node  [3 B]  Runtime microstep divisor (1, 2, 4, 8, 16)
STATUS (16)  Node -> Host  [6 B]  Normalized 1/16-step position & 100 ms beat
```

To execute coordinated multi-axis trajectories, the host sends `MOVE` frames with `WAIT_SYNC` enabled so each joint loads its move into an `ARMED` state, then broadcasts a single `SYNC` frame so all six axes begin stepping together.
