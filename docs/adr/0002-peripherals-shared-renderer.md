# One renderer for the Peripherals Page

The **Peripherals Page** uses one transparent WebGL canvas for the **Ophanim**. Each **Peripheral** stays a transparent image inside a button beneath the canvas. A depth-only plane at the same position writes the image's silhouette before the bands draw. Nearer bands cross over the photo, while farther bands remain visible through its transparent areas. The canvas ignores pointer events so the buttons still handle clicks and focus.

The **Spec Sheet** uses a separate still image when supplied and otherwise reuses the orbit image. This removes model downloads and allows browsing and inspection to work without WebGL, with a still image standing in for the Ophanim.
