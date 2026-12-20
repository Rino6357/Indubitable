---
title: "Modular 6-DOF Robotic Arm"
description: "Distributed electrical architecture for a 6-DOF robotic arm: one custom RP2040 + A4988 + AS5600 circular PCB per joint, daisy-chained over CAN bus and 12V power."
tags: ["Altium Designer", "PCB Design", "RP2040", "CAN Bus", "C / Pico SDK", "PIO", "Embedded Systems"]
date: "2026-12"
status: "In Progress — PCB Finalized"
repo: "https://github.com/Rino6357/Modular-Robotic-Arm"
schematicPdf: "/projects/modular-robotic-arm/Robot_Arm.pdf"
gallery:
  - src: "/projects/modular-robotic-arm/3DTopView.png"
    caption: "3D Top View — RP2040, A4988, SN65HVD234 CAN transceiver, XT60 12V input, and pass-through header"
  - src: "/projects/modular-robotic-arm/3DBottomView.png"
    caption: "3D Bottom View — Coaxial AS5600 12-bit magnetic rotary encoder centered over the stepper shaft"
  - src: "/projects/modular-robotic-arm/TopViewRobotArmPCB.png"
    caption: "2D Copper & Silkscreen Layout — Circular per-joint form factor designed in Altium Designer"
  - src: "/projects/modular-robotic-arm/Schematic.png"
    caption: "Full Rev 1 Electrical Schematic (RobotArm.SchDoc)"
    fullWidth: true
---

## Overview

This project is a 6-DOF robotic arm built around a **modular, distributed electrical system**. Rather than routing six heavy bundles of stepper phase wires and encoder cables from a centralized controller through every moving joint, each joint is actuated by a stepper motor carrying an **identical custom circular PCB** (1 PCB per joint). All six boards share a single hardware design, bill of materials, and firmware image, communicating with a host controller over a daisy-chained **CAN bus** and **12 V power rail**.

I own the electrical architecture, Altium PCB design, and embedded RP2040/CAN firmware; mechanical CAD modeling is nearly finished in collaboration with a Mechanical Engineering partner, and Rev 1 PCBs are finalized and ready to be ordered.

```
  [ HOST CONTROLLER ]
           |  12V + CAN_P / CAN_N
           v
  +------------------+     +------------------+           +------------------+
  |  JOINT 1 NODE    |---->|  JOINT 2 NODE    |--- ... -->|  JOINT 6 NODE    |
  |  RP2040 + A4988  |     |  RP2040 + A4988  |           |  RP2040 + A4988  |
  |  AS5600 + CAN    |     |  AS5600 + CAN    |           |  AS5600 + CAN    |
  +------------------+     +------------------+           +------------------+
```

## Electrical & PCB Architecture (Altium Designer)

Each joint controller is laid out on a circular PCB sized to mount directly behind a stepper motor, keeping high-current motor traces short while placing the rotary encoder directly on-axis.

- **Microcontroller (`U3` — RP2040):** Dual-core Cortex-M0+ backed by 16 MB QSPI Flash (`W25Q128JVSIQ`, `U2`), a 12 MHz crystal (`ABM8-272-T3`, `X1`), Micro-USB (`J1`) for bench flashing/serial debug, and tactile `BOOTSEL` / `RUN` switches (`J2`, `J3`).
- **Stepper Power Stage (`U4` — A4988SETTR-T):** Full microstepping (`1`, `1/2`, `1/4`, `1/8`, `1/16`) plus `STEP`, `DIR`, `ENABLE`, `RESET`, and `SLEEP` routed to RP2040 GPIOs, decoupled by a `100 uF` bulk capacitor (`C21`) on `VBB` (`+12V`) feeding the 4-pin stepper header (`J4`).
- **Hardware Current Limit (1.9 A Peak):** Sized via `50 mOhm` sense resistors (`R6`, `R7`) and a `10 kOhm` / `3 kOhm` divider (`R10`, `R11`) off the `3.3 V` rail:

```
Vref  = 3.3 V * (3k / (10k + 3k)) = 0.76 V
Itrip = Vref / (8 * Rs) = 0.76 V / (8 * 0.05 Ohm) = 1.9 A
```

- **Coaxial Closed-Loop Feedback (`U6` — AS5600-ASOT):** 12-bit contactless magnetic rotary encoder placed dead-center on the bottom layer of the board to read a diametric magnet on the motor shaft over I2C (`GPIO2`/`GPIO3` with `4.7 kOhm` pull-ups `R16`, `R17`).
- **CAN Bus & Daisy-Chain Harness (`U5` — SN65HVD234DR, `J5`):** 3.3 V CAN transceiver with `120 Ohm` termination (`R14`) wired directly to RP2040 GPIOs (`GPIO5` `CANRX`, `GPIO10` `CANTX`)—eliminating a separate SPI CAN controller IC—and routed out through a 4-pin pass-through header (`J5`: `+12V`, `CAN_P`, `CAN_N`, `GND`) to chain directly into the next joint.
- **Dual-Source Logic Power (`J6`, `D1`/`D2`, `U1`):** `+12V` enters through an `XT60PW-M` connector (`J6`). Dual Schottky OR-ing diodes (`MBR0520LT1G`) feed an `NCP1117LPST33T3G` 3.3 V LDO so the RP2040 logic stage can run safely from either USB `+5V` during firmware development or the `+12V` arm power bus.

## Embedded Firmware & Dual-PIO Architecture

Preliminary axis-node firmware (`firmware/node.c`, `firmware/can_protocol.h`) is written in C using the Raspberry Pi Pico SDK and partitions real-time communication and motion across both of the RP2040's Programmable I/O (PIO) blocks:

- **PIO0 (`can2040`):** Implements CAN 2.0B framing directly in PIO state machines driving the `SN65HVD234DR` transceiver, keeping bus latency deterministic without external CAN silicon.
- **PIO1 (`stepper.pio`):** Generates jitter-free `STEP` pulses (`35` PIO cycles/pulse) using dynamic clock division across `55` to `20,000 steps/s`, guaranteeing pulse widths remain well above the `A4988`'s `1 us` minimum.
- **Exact Mid-Move Step Recovery:** On `STOP` or `ESTOP`, `stepper_halt()` disables `PIO1` and injects `IN X, 32` and `PUSH` instructions into the state machine to extract the remaining loop counter (`X`), preserving internal `1/16`-step position accounting to within +/-1 pulse even on hard aborts.

## Custom 11-Bit CAN Arbitration Protocol

Every node runs identical firmware compiled with `-DNODE_ID=1..6` and parses standard 11-bit frames encoded as `CAN_ID = type * 8 + node` (`node = 0` for broadcast). Because lower IDs win CAN arbitration in hardware, safety and synchronization frames preempt routine telemetry automatically:

```
TYPE_ESTOP  (0)  Host -> All   [0 B]  Immediate halt, disable A4988, STATE_FAULT
TYPE_SYNC   (1)  Host -> All   [0 B]  Trigger all STATE_ARMED joints simultaneously
TYPE_STOP   (2)  Host -> Node  [0 B]  Halt motion, return to STATE_IDLE
TYPE_MOVE   (3)  Host -> Node  [7 B]  int32 steps, uint16 rate, uint8 flags
TYPE_ENABLE (4)  Host -> Node  [1 B]  Enable/disable driver; clears STATE_FAULT
TYPE_CONFIG (5)  Host -> Node  [3 B]  Runtime microstep divisor (1, 2, 4, 8, 16)
TYPE_STATUS (16) Node -> Host  [6 B]  int32 position16, state, flags (100 ms beat)
```

For coordinated multi-axis moves, the host sends `TYPE_MOVE` frames with `MOVE_FLAG_WAIT_SYNC` to arm each joint (`STATE_ARMED`), verifies readiness via `TYPE_STATUS`, and broadcasts a single `TYPE_SYNC` frame so all six joints begin stepping together.

## Next Engineering Milestones

- Fabricate, assemble, and bring up Rev 1 joint PCBs (`XT60` power rail, 3.3 V LDO, USB enumeration, A4988 current verification, and CAN bus continuity).
- Remap the preliminary bench GPIO assignments in `node.c` to match the finalized Rev 1 schematic pinout (`GPIO2/3` I2C, `GPIO5/10` CAN, `GPIO16-29` A4988).
- Integrate `AS5600` I2C angle readback for closed-loop slip detection and joint homing.
- Implement host-side 6-DOF inverse kinematics and synchronized multi-axis trajectory streaming over CAN.
