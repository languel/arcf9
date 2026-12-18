# ARC F9 Studio

Open [Studio](https://languel.github.io/arcf9/) or the offline file `ARC F9 Studio.html` in desktop Chrome with WebGL 2. The standalone page includes the white digital twin, motion data and the Meridian 360° movie. The hosted version fetches the larger demos when selected.

## Meridian

Choose Scene → Explore demos → Meridian · 360°. The silent 3072 × 1536 H.264 panorama plays 864 frames at 24 fps. Pause and scrub the playhead to inspect the daylight, sunset and star field. Double-click Playhead to return to dawn.

The built-in movie starts in 360° · Room fit. Its fixed projection eye is centered 1.01 m above the floor and 3.29 m from the front wall. The main celestial bodies stay below the ceiling and the floor shows sand. The ceiling carries stars, nebulae and windborne dust. Fly changes your inspection view without changing this mapping. Confirm physical seams with the projector grid.

For manual pan and tilt choose 360° panorama. This releases the seam protection. A separately dropped MP4 uses ordinary panorama mapping by default. Choose Room fit to reproduce the installed framing. Other films may have different horizons.

### Rebuild

Run npm ci and `npm run build` to produce ARC F9 Studio.html. The movie is already included. To regenerate the movie on macOS, install the Xcode command line tools and FFmpeg with libx264, then run `bash tools/meridian/render.sh` before building. The script overwrites meridian.mp4. The renderer uses Clang vector types and Grand Central Dispatch. It cycles the light and particle positions by frame number, omitting the duplicate endpoint.

## Right panel

Collapse Projector feed for more space. Playback, output, layers and cameras stay above the tabs. Use the left and right arrow keys while a tab has focus to change tabs.

| Tab | Controls |
| --- | --- |
| Scene | Demos, media, audience position and wall placement |
| Twin | Preview mode, pixel density probe, finishes, lighting, edges and still renders |
| Grid | Spacing, pattern, color and alignment |
| Lens | Corrections, saved lenses, projector and lens positions |
| Pins | Calibration, warp editing, fitting and saved calibrations |
| Output | Resolution, sampling, profile files, EXR and PNG export |

## Projection and monitor

The Projector row controls the external output, small projector feed, fullscreen display and Projector PNG export. The Monitor row controls the simulation. Each has four independent layers.

| Layer | Projector | Monitor | Effect |
| --- | --- | --- | --- |
| Twin | T | Shift + T | Room texture and fill |
| Edges | E | Shift + E | Room seam highlights |
| Grid | G | Shift + G | Half-meter grid and seam colors |
| Content | C | Shift + C | Active source |

The initial projector has content only. The monitor starts with grid and content. Turn off all three projector layers for a black frame. Content continues advancing while hidden. Space pauses playback. Inspect twin temporarily shows the unlit architecture on the monitor without changing output. The projector housing is a physical reference in the simulation only.

Use Output window for a second display, then double-click that window to fill the display. Fullscreen shows the warped image in the current window. Escape exits fullscreen. Match the raster size to the signal. The simulation cannot detect any extra scaling, cropping or hardware warp.

## Movies and 3D media

Choose Meridian from Explore demos to play the bundled silent 36-second equirectangular film. Drop a self-contained GLB, image or browser-compatible movie into either window. Playback starts immediately and loops. For media with sound use the Muted button to unmute. Files near 2∶1 open as 360° panoramas. Other ratios fit the front wall. Switch modes with the media mapping selector. Pan and Tilt rotate the panorama without moving the lens. Opening media clears the initial grid for playback and retains custom layer choices. If a source is hidden, enable Content on the desired output.

A GLB is fitted to two meters along its longest dimension. The first animation loops. Expand Scene & audience to adjust the GLB or move the audience eye. Orbit and Rear change only the inspection camera. Audience shows the perspective seen from the chosen eye point.

## Position and field

The white twin provides six planes and a lens tip estimate. All position fields are absolute meters from the rear wall floor midpoint. Right, Height and Forward are positive toward the right wall, ceiling and front wall. The shader stores XYZ as Right, Height and negative Forward. Type into a value field and press Enter or drag the slider.

Moving the projector carries the lens. Adjust the lens coordinates separately to relocate the modeled optical center. The housing stays level as in the twin. Pitch, yaw and roll steer the optical mapping. They do not tilt the chassis. Large independent displacements can separate the lens mesh from its housing. The tool allows these to test optical origins.

Keep Link to mount on to explore coverage. In Rear view compare Half at 180° and Wide at 212°. Both use a 110% image circle diameter and a 13° downward axis. Legacy recalls the earlier 180° field with 145% diameter and 15° pitch. These are illustrative values. A circle wider than the raster height loses part of its vertical reach. Field is the full angular diameter. Rays can travel behind the lens and hit the nearest wall, floor or ceiling. Project onto rear wall controls spill onto that plane. Turn it off to mask the rear surface for a separate LED. LED on replaces the rear preview only and does not drive hardware.

Unlink the mount to simulate a fixed physical projector and change only the correction. Use current pose copies the correction into the simulated installation. Restore wide mount resets the installation independently. Relink to resume synchronized editing. Matched indicates mathematical agreement in the simulation. Physical calibration, obstructions, light falloff and coverage measurements are still outstanding.

## Export and source

Pause to capture the same instant twice. Under **Output**, choose **Projector PNG** for the warped frame at the selected raster or **Scene PNG** for the current monitor view without the interface. Finish pin editing before capturing a scene.

Save JSON retains correction, virtual mount, link, rear mask, audience and raster. It excludes playback, layer visibility, model transforms and media. Legacy profiles load unlinked with rear masked. The EXR is float RGBA. RGB stores XYZ in meters, alpha is validity, and file row zero is the top. Use raw nearest filtering, no color conversion or premultiplication. Re-export after changes to the lens or raster. The map is independent of selected content, layers and audience. The [sample map](../examples/ARC-F9-XYZ-1920.exr) is the wide 1920 × 1080 preset with rear spill.

Connect a Cube Map TOP and the raw EXR to a TouchDesigner GLSL TOP using [TouchDesigner.frag](../integrations/touchdesigner/TouchDesigner.frag). Match eyeRoom to the profile. Test axis orientation and vertical direction with a labeled cube. This adapter is untested on physical equipment.

Run npm ci then `npm run build` to rebuild the standalone app. app.js loads twin.glb, the ensemble in ensemble.js, and meridian.mp4. The projector and monitor use separate color targets when layers differ. optics.glsl contains both directions of the ray mapping. output.glsl composes layers and bakes the map. surface.glsl shows the result on the operator twin.

## Sampling tools

The lower-right menu applies only to the monitor. Ideal draws the source directly on the covered geometry without the projector pixel grid. Use Sampled to check correction against the simulated mount, especially when unlinked. It uses the selected projector raster. The small projector thumbnail stays 640 × 360 for both HD and UHD.

Pixel density shows the longest local pixel dimension on a logarithmic color scale. Hover for the two principal dimensions in mm per pixel. Click to pin and compare output sizes. Click again to release. At a point on a plane we estimate the derivative of the room-to-projector mapping along two perpendicular surface directions using a 4 mm centered difference. The reciprocal singular values give the approximate pixel axes. This is a local geometric estimate and excludes optical blur, physical pixel shape, scattering and occlusions. Near corners it describes only the selected face. Use linked optics for comparing coverage.

Test · 191.9° recalls a 104.2% image circle and 13° pitch. Other positioning and rear mask controls stay independent. Choosing 4× supersample averages four subpixel samples for each output pixel and increases GPU cost. The grid uses analytical line coverage and the architecture textures use anisotropic filtering up to 8× where supported. The XYZ map always stores the center ray. Monitor mode and sampling quality are session controls.

## Parametric grid

Square cells sets a shared pitch in centimeters. It starts at the rear floor midpoint. Fit room divides width, height and depth independently into whole cells starting at the rear left floor corner. With zero offsets, the lines land on the boundaries. Both modes use the same three axes across adjacent surfaces.

Adjust spacing or counts, line width, dot diameter, palette and intensity in Grid settings. Toggle lines, dots, seam highlights and background tint independently. Right, Up and Forward translate the lattice in centimeters. The architectural seams stay fixed. Grid styles are shared between outputs. Grid visibility remains independent. JSON profiles include the grid parameters. Profiles without them recall the 50 cm defaults.

## Fullscreen playback

Open Output window and double-click the output to enter or leave fullscreen. Keep Studio open. The visible output window schedules animation until it is hidden or closed, then Studio takes over.

## In-room calibration

## Output controls and saving

Double-click an empty area of the output to toggle fullscreen. K starts or ends calibration. H hides or reveals the toolbar while leaving the handles active. Use 1 for corners, 2 for seams or 3 for the full grid. Drag in either window. White handles are candidates, mint marks confirmed pins and orange identifies the selection. N advances, P pins, Delete unpins, Z undoes and S saves a dated snapshot. Leave the name field before using shortcuts.

Use Save and Restore in the output toolbar or Studio’s Saved calibrations section. Each save creates a separate snapshot in this browser. A restore changes lens, mount, raster, grid, warp and pin settings while keeping the current audience, scene and wall screens. To keep a portable copy, use Export JSON in Saved calibrations. Import JSON applies that file or just the calibration from an earlier Studio profile. Save again to add an import to the browser list. Browser data can disappear when moving the HTML or clearing storage.

## First pass

1. Keep the projector zoom, shift, keystone, output size and any internal warp fixed. Record them alongside the profile. Start with the twin's lens center. The 212° preset is a coverage experiment. The optical model is unverified.
2. Open Output window on the projector and double-click the output for fullscreen. Press K in the output window or choose Calibrate in Studio. Both views show the same handles and the active orange target. Done restores the previous projector layers.
3. Start with Corners. Click a square to identify it in the room. Drag on the flat projector image while watching the real corner. Arrow keys move one output pixel, Shift moves ten. Pin records a target already in place. Next cycles through the handles. Skip unreachable corners. The handle picker uses predicted coverage, so adjust the starting lens and circle first if needed.
4. Add Seams and All grid points. Use tape marks at measured locations. XYZ in the readout means right, up and forward from rear floor center. A seam alone only constrains movement across it. Use a measured distance along it too. Try 12–20 pins on different surfaces, near the center, midway and near the rim. Reserve a few independent marks for the final check.
5. Compare lenses ranks models in projector pixels. Lower is better. Each fit temporarily excludes one pin and predicts its location, then repeats for every pin. At least nine are required. Clipped means a prediction went outside the image or field. Orthographic is omitted above 180°. Click a score to apply its full fit. Prefer a simpler model if the difference is smaller than your repeat positioning error.
6. Fit lens uses the selected law and all pins. It adjusts pitch, yaw, roll and circle diameter. Polynomial adds three shape parameters. Lens XYZ, shift and field stay fixed. For a hardware simulation, unlink the virtual mount before fitting. The displayed RMS measures lens error before local correction. These parameters describe effective behavior and cannot identify a lens model or separate a digital warp from optical distortion.
7. Toggle Warp to compare. With Warp on, the shader interpolates the remaining corrections using compact radial basis functions in projector space. Influence sets the support radius as a percentage of image height. Use small changes. A fold warning samples near pins and may miss folds elsewhere. If the grid doubles back, undo, broaden influence or remove a bad observation. Check unused marks in the room.
8. Click Done. Use Sampled for simulated raster and warp, Ideal for intended content placement. Save JSON for the setup and XYZ map for calibrated playback. Profiles store up to 32 landmark pairs with p in meters (right, up, negative forward) and q in image heights from bottom left. The baked EXR includes the local warp. Re-export after changes. Older standalone shaders that only implement the first three laws need the baked map.

## Wall media

Original scene retains the 360°, flat front and 3D sources. Wrap media takes a single main image or movie around front, right, rear and left in proportion to wall length. Start rotates the seam. Use a horizontal strip with matching ends for a seamless loop.

Separate wall screens accepts one image or muted looping movie per wall. Choose the wall, open a file, then set width, height, left margin and base height in meters. Face each wall from inside. Fit aspect centers the largest undistorted rectangle. Fill wall stretches. Playback shares Pause, without frame locking. Save JSON records rectangles and filenames. Reopen the local files after restarting. Unlit regions remain unreachable even with media assigned.

## Polynomial

For normalized image radius r from 0 to 1, angle = half field × [r + r(1−r)(b1 + b2 r + b3 r²)]. The center and rim stay fixed while the interior changes. All controls at zero produce equidistant projection. Blender uses sensor coordinates and K0 through K4, so its displayed numbers cannot be pasted here directly.

See [Bourke's classification](https://www.paulbourke.net/dome/fisheyetypes/), [lens correction](https://paulbourke.net/dome/fisheyecorrect/) and [Blender's camera equations](https://docs.blender.org/manual/en/3.3/render/cycles/object_settings/cameras.html).

## Saved lenses

Under Lens correction, open Saved lenses. Save lens creates a named browser preset. Apply restores the law, field, image circle diameter, horizontal and vertical shift, and polynomial coefficients. Link to mount also applies these optics to the simulated projector. Position, orientation, pin targets, grid and media are preserved. The local warp is recomputed against the new optics. Recheck alignment and export a fresh XYZ map.

Export lens JSON writes a portable copy of the current optics. Import lens JSON can also extract optics from earlier Studio profiles and calibration files. Save lens after importing to keep a local preset. Use portable files when moving between browsers or versions.

Saved calibrations still capture the full installation including optics. Enable Keep current lens on restore to use the active optics when recalling a calibration from either window or importing calibration JSON. Loading a complete room profile still restores all saved optics. Fit lens can change diameter and polynomial shape. Save a lens preset first if you want to return to it.

## Twin display

Choose Original · baked for the original Blender room atlas with its captured lighting and imperfections. Clean · white and Clean · stone use the quieter architectural textures. Matte white suppresses texture detail. Texture 100% displays the full room at source color without projection. Content mirrors the monitor Content toggle and leaves the grid unchanged. Studio lighting adds directional shading and soft contact shadows. Unlit shows source colors at 100%. Ambient adjusts the base light level in linear space. Rig toggles the projector model.

The projector Twin layer has a separate finish selector. Use Edges independently for alignment with or without room fill. The actual projector sees only the enabled projector layers. For a clean still choose Output → Scene PNG. Width is 1920 or 3840 pixels and the height follows the monitor camera aspect. The profile stores the finishes, ambient, rig and monitor layer choices. Calibration and lens files leave those choices alone.

## Architectural glow

Enable Edges on the monitor (Shift + E) or projector (E). In Twin display, select warm white, cyan, amber or Seams only. Glow controls the halo independently of the bright strokes. The style is shared between feeds and saved in the room profile. Earlier profiles default to Seams only.

For the reference view choose Ceiling, Clean · white, Studio lighting and 18% ambient. Enable monitor Twin and Edges, then turn off Grid and Content. Disable Twin to isolate the light on black. The lines follow the cleaned twin drawings, including estimated fixture locations.

## Demos and credits

Choose Audience, then Explore demos. Enable Content on the desired feed. The library selects the main source in place of a wall layout. Wall files remain available. The standalone HTML embeds all assets. Individual files in this kit can also be opened on their own. The layered staging is applied through Explore demos.

- Perseverance combines the [NASA Mars 2020 GLB](https://github.com/nasa/NASA-3D-Resources/blob/master/3D%20Models/Mars%202020%20Perseverance%20Rover/Mars%202020%20Perseverance%20Rover.glb) with [Crocodile Bridge](https://science.nasa.gov/photojournal/nasas-perseverance-mars-rover-surveys-crocodile-bridge/) by NASA/JPL-Caltech/ASU/MSSS. The static GLB was decompressed for offline use. The panorama was resized and extended at sky and ground. Placement, shadow and apparent scale are artistic. No NASA endorsement is implied.
- [Zavelstein](https://polyhaven.com/a/zavelstein) from Poly Haven, CC0. Resized 360° photograph with a fixed viewing position. Try Pan and Tilt.
- Nile places three objects from [cfahlgren1's Met splats](https://huggingface.co/datasets/cfahlgren1/met-splats-ply) in an imagined underwater gallery. The CC0 Gaussian reconstructions each use a single Met Open Access photo. Hidden surfaces are inferred. The objects come from different periods. [Mask](https://www.metmuseum.org/art/collection/search/547257), [Horus falcon](https://www.metmuseum.org/art/collection/search/547556), [jar with boats](https://www.metmuseum.org/art/collection/search/552191). Rotate the group in Scene & audience.
- Gaussian PLY import supports up to 500,000 little-endian float vertices with positions, f_dc_0–2, opacity, scale_0–2 and rot_0–3. Objects are centered and normalized with the Met dataset orientation. The renderer uses base color, projected anisotropic ellipses and distance sorting per object. Higher spherical harmonics are ignored. Large overlapping scenes can show sorting artifacts.
- Meridian follows two suns over a desert relay station. Unstill uses the randomized score described below.


## Unstill Collage

![Unstill in Audience view with motion traces](screenshots/gesture.jpg)

Select Unstill · Collage, then Improvise for a new cast and movement score. Choose two, three or four performers per front and rear wall. Side walls have one fewer each. Tempo changes playback speed. Trails draws the last five seconds of choreography by default. Set it from zero to ten seconds to vary the length of the wrist and ankle paths and the fading figures. The take number identifies the random seed for the current session.

Each performer occupies a private section of wall. The orthographic camera uses the measured width and height of the twin in meters. The lowest joint sits 60 mm above the floor to allow for the width and curvature of the strokes. The wall mask also excludes the floor and ceiling. Physical accuracy still depends on the calibrated room, lens and warp. Use the grid to verify before a performance.

The local Unstill score and catalog control phrase timing. The base animations in steps.json are sampled at 30 Hz from Quaternius and Gonzalo Furnier's [Universal Animation Library](https://quaternius.itch.io/universal-animation-library), CC0. Six full-body clips supply walking, pushing, treading water, conversation, a held spell gesture and sprinting. New figures are generated procedurally. To regenerate the motion file run `node tools/extract-motion.mjs /path/to/ual1-standard.glb`. Run `npm test` to test the stroke and echo bounds across multiple seeds and cast sizes.

Scene & audience → Wall stage defaults on for 3D files and demos. GLBs are fitted to the front wall with a 35 mm foot clearance. Animated bounds are recalculated, so root translation and jumps may be reduced. Splat exhibits are centered vertically. The background can extend over the floor and ceiling. Turn Wall stage off to restore perspective, depth positioning and unrestricted projection across surfaces. Panoramas and wall media retain their own mapping.

## Individual slider reset

Double-click a slider label or its track to restore the default. Hover over a label to see the reset value. Model transforms return to the starting values of the loaded scene. Playhead returns to the beginning. Linked controls still move together.

## Fly camera

Press backtick (the key below Escape on a US keyboard) or choose Fly in the camera row. Start from Audience to explore inside the room. The navigation follows Threeditor's perspective FlyControls. Mouse movement looks around, W/S follow the view, A/D strafe, Q descends and E ascends. Hold Shift for triple speed. Scroll to change speed from the initial 4 m/s. The right panel shows the current speed.

Click the viewport or press Enter to keep the pose. Orbit then pivots four meters ahead. Escape, losing pointer lock or switching windows restores the previous view. If pointer lock is unavailable, mouse look is limited to the browser window. Fly remains available with playback paused and is disabled during pin editing and fullscreen output. It only moves the monitor camera. Audience coordinates and projector mapping stay unchanged.
