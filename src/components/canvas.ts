export function context2D(canvas: HTMLCanvasElement) {
  try {
    return canvas.getContext('2d')
  } catch {
    return null
  }
}
