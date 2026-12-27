# Engineering notebook · 建模假设与设计决策

The [course video](../Prototype/cycle.mp4) supports the sequence of operations. The [gear photograph](../Prototype/IMG_2696.jpg) supports opposite rotation. The [detached scoops](../Prototype/IMG_1014.jpg) show the floor and raised edges. Neither photos nor the clip are scale drawings. The [original repository](../Documentation/Original.md) and builder's notes establish the physical contribution. The builder identified two design intentions, giving approaching edges room to move around pellets while retaining them, and limiting lateral spill.

## Evidence ledger

| Item | Basis | Replace or confirm |
|---|---|---|
| Single pickup of 57 | Builder and existing project record | Keep separate from delivery and repeated-trial statistics |
| Printed opposing scoops, side guards, servo, swing arms, gears | Photos and course account | Confirm part ownership and fastener stack against [BOM](../CAD/BOM.csv) |
| V-shaped opening, lift, translation, opening over receiver | Cropped video, 13.8 s | A calibrated top view is needed for θ(t). Video duration is not a model cycle time |
| 20 mm pivot pitch, 1:1 external pair, rigid arms and 0–35° | Geometric assumptions | Measure pivots and count teeth. The web tooth profile is schematic |
| Floor, bracket, clearances, holes, pad and guards | Study parameters in [CAD](../CAD/README.md) | Replace from native assembly. Printed finish, bolt heads and servo label are illustrative |
| Gap 5.4 ± 0.2 mm, ball 6 ± 0.1 mm, 0.12 N·m, η = 0.65, 60°/s | Teaching cases in [model.mjs](model.mjs) | Gauge the slot under load. Measure actual actuator conditions |
| Solid density of spheres 1,400 kg/m³, friction 0.30 and assumed packing fraction 0.55 | Uncalibrated scenarios | Weigh a counted batch. Characterize contacts. The packing fraction is only used for the volume proxy |
| V2–V4 | Unbuilt proposals | Gate any fabrication on real clearance, mass and assembly fit |

## Geometry and mechanics

Positive Y is upward. Let z be a point's forward distance in the closed configuration. A right inner-edge point starts at (g₀/2,z) in XZ. Rotate it by θ around (10,0). The new x-coordinate is 10 + (g₀/2 − 10)cos θ + z sin θ. The reflected left point stays at −x. Therefore

```text
gap g(θ,z) = 20 + (g₀ − 20) cos θ + 2z sin θ                 mm
Jacobian J = ∂g/∂θ = (20 − g₀) sin θ + 2z cos θ             mm/rad
speed dg/dt = Jω                                             mm/s
one jaw's lateral travel = (g − g₀) / 2                     mm
```

Use z = 12, 12 + L/2 or 12 + L. For 0° to 35°, the minimum lip separation occurs at the rear. A positive computed gap checks only mutual scoop separation. It says nothing about gear tooth interference, screw clearance or the rig. The outer corner reaches x = 10 + (g₀/2 + W − 10)cos θ + (12 + L)sin θ. Add the absolute lateral offset before comparing to the bin half-width. For V4 at 35° it reaches about 60.7 mm. The solver rejects the interference and uses 32° across the four presets.

For two equal and opposite horizontal midpoint loads, each contact works through dg/2. The total output work is F dg / 1000 in joules. Set this equal to ητ dθ to obtain F = 1000 ητ / J and τ = F J / (1000 η). At closure, z = 40 mm gives J = 80 mm/rad, F = 0.975 N per side and 0.123 N·m to develop 1 N. The displayed force ratio is F divided by the input force at a 10 mm radius. This is not the vertical payload rating. Torque and speed are independent example inputs without a motor curve.

For a straight slot, the worst-case geometric margin is (d − Δd) − (g₀ + Δg + loaded spread). At the nominal values with zero additional spread, this gives 0.3 mm. For an ideal sphere of radius R supported on two sharp edges, its center sits √(R² − (g₀/2)²) above the edges. With R = 3 and g₀ = 5.4 that height is only 1.31 mm. The vertical reaction per edge under symmetric static support is half the weight. The corresponding normal force per edge is weight × R / (2 × height), which grows quickly as the slot approaches diameter. This idealization shows why retaining a pellet does not prove freedom from jamming. Edge radii, friction, sphere deformation and neighbor contacts change the load.

The rough capacity model divides 0.55 × 2(W − 1.6)(L − 3.2)min(h,16) by πd³/6. It excludes the slot, neglects end setbacks and assumes a flat fill. The V1 value is 73.95 equivalent pellet volumes, displayed conservatively as 73 whole spheres. At the assumed density the total proxy is 11.7 g. This is separate from actual runs. The simulation uses contact dynamics and does not use the packing fraction.

## Selection matrix · 未制造方案评审

Qualitative gates take precedence over a weighted sum because no real load data or cost model is available. Delivery is the mean of five matched simulations. Material is solid CAD volume for the pair before infill. Volume is a relative cost indicator only.

| Version | Delivery | Transit loss | Pair cm³ | Reliability & fit gate | Fabrication and assembly |
|---|---:|---:|---:|---|---|
| V1 | 32.4 | 0.0 | 6.12 | Measure loaded gap, leakage and repeatability | Verify print orientation, holes, bolt engagement and real end setback |
| V2 | 33.2 | 0.0 | 6.49 | Check entry obstruction and delayed release | Taller thin walls, same assumed mount. Measure warp |
| V3 | 30.4 | 0.0 | 6.92 | Check arm sweep and shaft torque | Moving the outer pad requires a revised arm or hole location |
| V4 | 45.6 | 0.0 | 6.84 | Hold until travel limit and deflection verified | Longer print and moment arm, verify rail clearance and screw access |

**Decision.** Keep the physical baseline. Check loaded gap and end setback first. Prototype a travel-limited V4 only if the measured tray, torque and rail envelope permit. Compare a removable guard insert before redesigning the entire part. All simulated means in the table use guards reaching the lip. The CAD and assembly viewer use a 3 mm setback. The separate [inset rows](../Experiments/sensitivity.csv) test that exact difference.

## Verification plan · 如何补实测

1. Measure multiple axes per ball and log their range. Measure the slot along its length empty and loaded, including maximum spreading. Weigh a counted batch. Record gauge resolution.
2. Fix bed depth, source position, commanded motion, voltage and start state. Pair configurations within a layout block and randomize order. Number every attempted cycle including jams.
3. Record P at lift, A just before release and D from the same cohort inside the receiving area after a fixed settling time. Transit loss equals P − A. Mark ambiguous footage separately. A jam requires an independent predeclared rule, e.g. failure to reach the target angle within a defined time window.
4. Use [hardware-log.csv](hardware-log.csv) only for real observations. Keep the blank fields unknown. Do not enter 57 as D or create a synthetic run. Record cycle-level failures, means and sample spread. Use paired differences for matched layouts and choose a sample size from pilot spread and the smallest useful difference.
5. Calibrate on a subset and reserve unseen layouts for comparison. A simulator may reproduce a mean while missing failure modes. Compare distributions, dropout timing, uncollected particles, jams and angle traces.

记住最重要的区别：小于球径的缝隙只给出静态防漏条件。卡滞、飞溅、交付和舵机负载要分别测量。仿真保留的假设与实际记录必须分开。
