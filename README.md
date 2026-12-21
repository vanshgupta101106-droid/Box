# Box Studio

Open index.html in a current browser. The editor runs entirely on the device. It needs no build step, hosting account, external scripts or internet connection. Edits are kept only until the page is closed, refreshed or reset.

## Put the website online

Copy index.html, style.css, script.js, viewer.js, surfaces.js, export.js, open.js and the entire assets directory to the same location on your static host. Keep the filenames and relative paths. Use HTTPS for browser sharing. The source directory and this document are optional on the host.

## Prepare a client proof

1. Name the box, set length × width × height and select a unit. The front is length × height. The side is width × height. The top and bottom are length × width.
2. Select a color and add artwork, or click Clear sample for a blank box. Any first successful upload removes all sample printing. Artwork fills the selected face. Use transparent PNGs to let the base color show through. Turn off the simulated tape to show the full artwork.
3. For split flaps, each image covers length × half the width. The rear flap faces the rear edge. Switching between the two top modes retains both sets of images until Clear all or Reset. Only the active mode exports.
4. Drag to rotate. Pinch or use the wheel to zoom. When zoomed, use two fingers or Shift-drag to pan. Click the fit icon to return home. Use the ruler to show or hide measurements.
5. Choose Export model. Send a USDZ to Apple clients and a GLB to Android clients. Share appears when the browser supports sending that file type. Otherwise, download the file and attach it to a message as a document. Keep the extension unchanged.
6. For a still proof choose Save preview image. It uses the current angle, fits the whole box and respects the ruler setting. It is a screen preview, not a print dieline.

## Open a WhatsApp attachment

Send one file as a **Document**. Each model contains the geometry and all artwork. The receiving phone and messaging app decide what happens on tap.

- **iPhone or iPad** — Use **Open in Quick Look** in supported browsers. For an attachment, tap the .usdz or save it to Files and tap it there. USDZ is a [ZIP-based model format](https://openusd.org/release/spec_usdz.html). Keep the package intact. If the app appended .zip to a known Box Studio file, remove just the extra .zip suffix.
- **Android** — Tap the .glb with a compatible 3D viewer installed. If the phone has no viewer, use the browser option below.
- **Either platform** — Save the attachment, visit Box Studio, choose **Open** (the folder icon) and select the saved file. Rotate and zoom, then close the preview to return to the editor. This reads Box Studio’s full and split models locally, including the previous PNG versions. It recognizes the contents even when the filename ends in .zip. The viewer supports Box Studio exports up to 64 MiB.

If you host a downloaded model directly, serve .usdz as model/vnd.usdz+zip and .glb as model/gltf-binary. See [Apple Quick Look](https://developer.apple.com/quick-look-gallery/).

## Implementation

The preview uses orthographic 3D projection. Both exporters use the same face corners, orientation and opaque JPEG textures. Transparent artwork is composited against the box before JPEG encoding. Artwork is downsampled to a maximum long edge of 1536 pixels. Both formats are Y-up, have a base-centered origin and encode meters. Viewer controls and dimension labels never appear in the 3D exports.

The included binary USD scenes are built with OpenUSD. Each has a single scale vector. The optional source/build_templates.py script regenerates assets/geometry.js with Python and usd-core. It locates the scale vector when generating each template. No Python is required at runtime. The browser writes the requested dimensions before packaging the scene with uncompressed, 64-byte-aligned images. The GLB writer uses glTF 2.0 with embedded textures.

The bundled fflate library and Inter font have license files in assets. The sample print is illustrative.
