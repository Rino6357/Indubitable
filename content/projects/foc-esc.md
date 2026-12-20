---
title: "FOC Motor Controller (ESC) — Cornell Autoboat"
description: "Custom 20V sensorless Field-Oriented Control (FOC) ESC for the BlueRobotics T200 thruster, built around a TI C2000 DSP, DRV8320S smart gate driver, and partitioned 4-layer mixed-signal grounding."
tags: ["Altium Designer", "Power Electronics", "Mixed-Signal PCB", "FOC / SVPWM", "TI C2000", "CAN Bus", "Cornell Autoboat"]
date: "2026-12"
status: "Schematic Finalized"
schematicPdf: "/projects/foc-esc/2027_FOC_ESC.pdf"
gallery:
  - src: "/projects/foc-esc/3DTopView.png"
    caption: "Preliminary 3D Top Placement (WIP) — Power stage, 20V buck/LDO power tree, C2000 MCU, gate driver, and CAN transceiver"
  - src: "/projects/foc-esc/3DBottomView.png"
    caption: "Preliminary 3D Bottom Placement (WIP) — Bulk DC-link capacitors and local analog/digital decoupling"
  - src: "/projects/foc-esc/Schematic.png"
    caption: "Finalized Electrical Schematic — TI TMS320F280049C, DRV8320S smart gate driver, 3-phase inverter, and 3-stage low-noise power supply"
    fullWidth: true
---

## Overview

Built for **Cornell University's Autoboat** autonomous surface vehicle, this custom Electronic Speed Controller (ESC) drives the **BlueRobotics T200** underwater thruster (up to **20 V**) using **sensorless Field-Oriented Control (FOC)** and **Space Vector PWM (SVPWM)**.

Compared to conventional trapezoidal ESCs, FOC continuously aligns stator current perpendicular to the rotor's magnetic field—delivering smoother low-speed thrust, higher efficiency, and quieter electrical operation for autonomous navigation. Because underwater T200 thrusters have no Hall sensors or shaft encoders, the controller estimates rotor position purely from high-accuracy phase current and phase voltage measurements.

```
  [ 20V BATTERY ] ---> [ 3-PHASE INVERTER (60A / 40V HALF-BRIDGES) ] ---> [ T200 THRUSTER ]
        |                         ^                      |
        |                 6x ePWM | (SVPWM)              | 3-Shunt Current &
        v                         |                      v Phase Voltage Sense
  [ BUCK -> LDO -> PI ] ---> [ DRV8320S ] <----SPI----> [ TI F280049C (InstaSPIN-FOC) ]
   (Ultra-Low-Noise 3.3V)                                         ^
                                                                  | CAN Bus
                                                        [ AUTOBOAT MAIN BUS ]
```

## Power Stage & Motor Control Architecture

- **Real-Time Motor Control DSP (`TMS320F280049C`):** Selected specifically for FOC motor control. Runs TI's **InstaSPIN-FOC** sensorless FAST observer in ROM alongside six complementary ePWM channels for hardware-deadband SVPWM, internal programmable gain amplifiers (PGAs), 12-bit ADCs, and a buffered DAC.
- **Smart Gate Driver & 3-Phase Inverter (`DRV8320S` + Infineon `IAUC60N04S6N050HATMA1`):** An SPI-configurable smart gate driver with integrated charge pump and hardware fault reporting drives three compact, automotive-grade 40 V / 60 A dual N-channel half-bridge MOSFET packages, backed by `660 uF` of bulk DC-link capacitance.
- **3-Shunt Current & Back-EMF Voltage Sensing:** Low-side `2 mOhm` phase shunts are biased mid-rail using the MCU's internal DAC and conditioned through differential RC anti-aliasing filters straight into the `F280049C`'s built-in PGAs—eliminating external current-sense op-amps. Three-phase resistive voltage dividers with matched low-pass filtering feed the sensorless observer, paired with DC bus voltage sensing for real-time SVPWM compensation.
- **Vehicle Telemetry & Debug:** Integrates onto Cornell Autoboat's vehicle network via an `SN65HVD234` 3.3 V CAN transceiver with 120 Ohm termination, and uses a compact 10-pin Tag-Connect pogo-pin footprint for JTAG programming and serial diagnostics without adding bulky permanent headers.

## Mixed-Signal Noise Mitigation & Grounding

Sensorless FOC depends on measuring millivolt-level shunt drops cleanly on the same board as high-`di/dt` 3-phase MOSFET switching. Preventing switching and digital return noise from corrupting the analog front end drove two core architectural decisions:

- **3-Stage Low-Noise Analog Power Tree:** A synchronous `LMR33630` buck converter steps the 20 V battery rail efficiently down to an intermediate rail (with ceramic input capacitor DC-bias derating explicitly accounted for). An ultra-low-noise `TPS7A2033` LDO then post-regulates down to 3.3 V to strip out buck switching ripple, followed by a ferrite-bead Pi filter isolating the `VDDA` analog supply for the ADCs, PGAs, and DAC.
- **Continuous Partitioned Ground Planes (Over Star / Split Grounding):** Early in the design process, star grounding and split analog/digital ground planes were considered to keep digital noise out of the sensing front end. After researching mixed-signal return-current physics (including Texas Instruments' *SLYT512* application note on mixed-signal PCB grounding), the board instead adopts a **4-layer stackup with two continuous internal ground planes** and strict **spatial partitioning** separating high-current power switching, digital control, and sensitive analog sensing. Keeping the ground planes unbroken allows high-frequency return currents to stay tightly coupled directly beneath their own signal traces—eliminating the large return loops and slot-antenna radiation risks introduced by split planes.
