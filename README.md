# ARC F9 Studio

[Open Studio](https://languel.github.io/arcf9/) · [Studio guide](docs/studio.md) · [Demos and credits](docs/studio.md#demos-and-credits) · [CI and deployment](https://github.com/languel/arcf9/actions/workflows/pages.yml)

Preview immersive projections in a digital twin, align a fisheye projector with the room, and send the finished image to a separate display.

![Unstill dancers on three walls with the two PNG exports in the Output tab](docs/screenshots/room.jpg)

## Get started

1. [Launch Studio](https://languel.github.io/arcf9/) in desktop Chrome with WebGL 2. You can explore the room without a projector.
2. Choose **Audience** and open **Scene → Explore demos**. Try **Meridian** for a 360° film or **Unstill → Improvise** for a new dance. You can also drop a panorama, movie, GLB or Gaussian PLY into the window.
3. Switch to **Orbit** and drag to inspect the room. Turn on **Monitor → Edges** to see the seams. The **Projector** row controls what goes to the second display independently.
4. For a physical installation, choose the display resolution under **Output**. Move **Output window** to the projector and double-click to enter fullscreen. Set the lens, then use **Pins → Calibrate** to align the corners. The supplied settings are estimates.
5. Pause and open **Output**. **Projector PNG** saves the warped projector frame. **Scene PNG** saves the monitor camera view without controls.

| Meridian in Audience view | Aligning corners in Pins |
| --- | --- |
| ![A desert sunrise in the 360° film](docs/screenshots/sky.jpg) | ![Calibration handles on the projected grid](docs/screenshots/pins.jpg) |

## Run offline

With Node.js 22 and Git installed, run

```sh
git clone https://github.com/languel/arcf9.git
cd arcf9
npm ci
npm test
npm run build
```

Open **ARC F9 Studio.html** directly in Chrome. The file includes all demos. The hosted build loads larger demos on demand.

## Development

Run `npm run build:pages` and serve `dist/` with `python3 -m http.server 8000 --directory dist`. Visit [localhost:8000](http://localhost:8000/). GitHub Actions tests and builds both versions on pull requests to main. Successful pushes to main publish only `dist/` to GitHub Pages.

- [src](src/) contains the interface, renderer, shaders and choreography.
- [assets](assets/) separates the room model and textures from the demo media.
- [tools](tools/) contains the build, motion extraction and movie renderer. [tests](tests/) checks dancer placement.
- [examples](examples/) includes a profile and XYZ map for the [TouchDesigner shader](integrations/touchdesigner/).
- [docs](docs/) contains the detailed guide and screenshots. [licenses](licenses/) contains third-party notices.
