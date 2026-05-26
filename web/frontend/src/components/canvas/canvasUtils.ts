export interface Point {
  x: number;
  y: number;
}

export function screenToImage(
  screenX: number,
  screenY: number,
  panX: number,
  panY: number,
  zoom: number,
  _canvasWidth: number,
  _canvasHeight: number,
  _imageWidth: number,
  _imageHeight: number
): Point {
  return {
    x: (screenX - panX) / zoom,
    y: (screenY - panY) / zoom,
  };
}

export function imageToScreen(
  imgX: number,
  imgY: number,
  panX: number,
  panY: number,
  zoom: number,
  _canvasWidth: number,
  _canvasHeight: number,
  _imageWidth: number,
  _imageHeight: number
): Point {
  return {
    x: panX + imgX * zoom,
    y: panY + imgY * zoom,
  };
}

export function measureDistance(p1: Point, p2: Point): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function fitImageToCanvas(
  imageWidth: number,
  imageHeight: number,
  canvasWidth: number,
  canvasHeight: number
): { zoom: number; panX: number; panY: number } {
  const zoom = Math.min(
    canvasWidth / imageWidth,
    canvasHeight / imageHeight,
    1.0
  );
  const panX = (canvasWidth - imageWidth * zoom) / 2;
  const panY = (canvasHeight - imageHeight * zoom) / 2;
  return { zoom, panX, panY };
}
