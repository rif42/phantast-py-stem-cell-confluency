import React, { useRef, useEffect, useState, useCallback } from 'react';
import { screenToImage, imageToScreen, measureDistance, fitImageToCanvas } from './canvasUtils';
import { useCanvas } from '../../hooks/useCanvas';
import type { Point } from './canvasUtils';

interface ImageCanvasProps {
  imageUrl: string | null;
  processedUrl: string | null;
  maskUrl: string | null;
  viewMode: 'original' | 'processed';
  showMask: boolean;
  activeTool: 'pan' | 'ruler';
  zoom: number;
  onZoomChange?: (zoom: number) => void;
  onMeasure?: (distance: number, start: Point, end: Point) => void;
  className?: string;
}

export default function ImageCanvas({
  imageUrl,
  processedUrl,
  maskUrl,
  viewMode,
  showMask,
  activeTool,
  zoom,
  onZoomChange,
  onMeasure,
  className,
}: ImageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { ctx, canvasSize } = useCanvas(canvasRef);

  const panXRef = useRef(0);
  const panYRef = useRef(0);
  const rulerStartRef = useRef<Point | null>(null);
  const rulerEndRef = useRef<Point | null>(null);
  const lastPosRef = useRef({ x: 0, y: 0 });
  const isPanningRef = useRef(false);
  const isRulerDraggingRef = useRef(false);
  const prevActiveImgRef = useRef<HTMLImageElement | null>(null);

  const [baseImage, setBaseImage] = useState<HTMLImageElement | null>(null);
  const [processedImage, setProcessedImage] = useState<HTMLImageElement | null>(null);
  const [maskImage, setMaskImage] = useState<HTMLImageElement | null>(null);
  const [renderKey, setRenderKey] = useState(0);
  const [isSpacePressed, setIsSpacePressed] = useState(false);

  const redraw = useCallback(() => {
    setRenderKey((k) => k + 1);
  }, []);

  // Load base image
  useEffect(() => {
    if (!imageUrl) {
      setBaseImage(null);
      return;
    }
    const img = new Image();
    img.onload = () => setBaseImage(img);
    img.src = imageUrl;
    return () => {
      img.onload = null;
    };
  }, [imageUrl]);

  // Load processed image
  useEffect(() => {
    if (!processedUrl) {
      setProcessedImage(null);
      return;
    }
    const img = new Image();
    img.onload = () => setProcessedImage(img);
    img.src = processedUrl;
    return () => {
      img.onload = null;
    };
  }, [processedUrl]);

  // Load mask image
  useEffect(() => {
    if (!maskUrl) {
      setMaskImage(null);
      return;
    }
    const img = new Image();
    img.onload = () => setMaskImage(img);
    img.src = maskUrl;
    return () => {
      img.onload = null;
    };
  }, [maskUrl]);

  // Initialize pan/zoom on first image load; maintain on subsequent changes
  useEffect(() => {
    const activeImg =
      viewMode === 'processed' ? processedImage || baseImage : baseImage;

    if (!activeImg || canvasSize.width === 0 || canvasSize.height === 0) {
      prevActiveImgRef.current = null;
      return;
    }

    if (!prevActiveImgRef.current) {
      const fit = fitImageToCanvas(
        activeImg.naturalWidth,
        activeImg.naturalHeight,
        canvasSize.width,
        canvasSize.height
      );
      panXRef.current = fit.panX;
      panYRef.current = fit.panY;
      onZoomChange?.(fit.zoom);
      redraw();
    }

    prevActiveImgRef.current = activeImg;
  }, [
    baseImage,
    processedImage,
    viewMode,
    canvasSize.width,
    canvasSize.height,
    onZoomChange,
    redraw,
  ]);

  // Space key handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(true);
        e.preventDefault();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const getMousePos = useCallback(
    (
      e: React.MouseEvent | MouseEvent | React.WheelEvent | WheelEvent
    ): Point => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    },
    []
  );

  const updateCursor = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isPanningRef.current) {
      canvas.style.cursor = 'grabbing';
    } else if (isSpacePressed || activeTool === 'pan') {
      canvas.style.cursor = 'grab';
    } else {
      canvas.style.cursor = 'crosshair';
    }
  }, [isSpacePressed, activeTool]);

  useEffect(() => {
    updateCursor();
  }, [isSpacePressed, activeTool, updateCursor]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0 && e.button !== 1) return;

      const pos = getMousePos(e);
      const effectiveTool =
        e.button === 1 || isSpacePressed ? 'pan' : activeTool;

      if (effectiveTool === 'pan') {
        isPanningRef.current = true;
        lastPosRef.current = pos;
        updateCursor();
      } else if (effectiveTool === 'ruler') {
        isRulerDraggingRef.current = true;
        const imgPos = screenToImage(
          pos.x,
          pos.y,
          panXRef.current,
          panYRef.current,
          zoom,
          canvasSize.width,
          canvasSize.height,
          0,
          0
        );
        rulerStartRef.current = imgPos;
        rulerEndRef.current = imgPos;
        redraw();
      }
    },
    [activeTool, isSpacePressed, getMousePos, zoom, canvasSize, updateCursor, redraw]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const pos = getMousePos(e);

      if (isPanningRef.current) {
        const dx = pos.x - lastPosRef.current.x;
        const dy = pos.y - lastPosRef.current.y;
        panXRef.current += dx;
        panYRef.current += dy;
        lastPosRef.current = pos;
        redraw();
      } else if (isRulerDraggingRef.current && rulerStartRef.current) {
        const imgPos = screenToImage(
          pos.x,
          pos.y,
          panXRef.current,
          panYRef.current,
          zoom,
          canvasSize.width,
          canvasSize.height,
          0,
          0
        );
        rulerEndRef.current = imgPos;
        redraw();
      }
    },
    [getMousePos, zoom, canvasSize, redraw]
  );

  const handleMouseUp = useCallback(() => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      updateCursor();
    }

    if (isRulerDraggingRef.current && rulerStartRef.current && rulerEndRef.current) {
      isRulerDraggingRef.current = false;
      const dist = measureDistance(rulerStartRef.current, rulerEndRef.current);
      onMeasure?.(dist, rulerStartRef.current, rulerEndRef.current);
    }
  }, [onMeasure, updateCursor]);

  const handleMouseLeave = useCallback(() => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      updateCursor();
    }
    if (isRulerDraggingRef.current) {
      isRulerDraggingRef.current = false;
      rulerStartRef.current = null;
      rulerEndRef.current = null;
      redraw();
    }
  }, [updateCursor, redraw]);

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const pos = getMousePos(e);

      const zoomFactor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const newZoom = Math.max(0.1, Math.min(10, zoom * zoomFactor));

      const imgX = (pos.x - panXRef.current) / zoom;
      const imgY = (pos.y - panYRef.current) / zoom;
      const newPanX = pos.x - imgX * newZoom;
      const newPanY = pos.y - imgY * newZoom;

      panXRef.current = newPanX;
      panYRef.current = newPanY;
      onZoomChange?.(newZoom);
    },
    [getMousePos, zoom, onZoomChange]
  );

  // Main draw effect
  useEffect(() => {
    if (!ctx || !canvasRef.current) return;
    const c = ctx;

    const dpr = window.devicePixelRatio || 1;
    const canvas = canvasRef.current;
    const cssW = canvasSize.width;
    const cssH = canvasSize.height;

    if (cssW === 0 || cssH === 0) return;

    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.scale(dpr, dpr);

    // Background
    c.fillStyle = '#1E2224';
    c.fillRect(0, 0, cssW, cssH);

    const activeImg =
      viewMode === 'processed' ? processedImage || baseImage : baseImage;

    if (!activeImg) {
      c.fillStyle = '#9CA3AF';
      c.font = '14px system-ui, "Segoe UI", Roboto, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('No image loaded', cssW / 2, cssH / 2);
      c.restore();
      return;
    }

    const imgW = activeImg.naturalWidth * zoom;
    const imgH = activeImg.naturalHeight * zoom;

    // Base / processed image
    c.drawImage(activeImg, panXRef.current, panYRef.current, imgW, imgH);

    // Mask overlay
    if (showMask && maskImage) {
      c.save();
      c.globalAlpha = 0.4;
      c.drawImage(maskImage, panXRef.current, panYRef.current, imgW, imgH);
      c.restore();
    }

    // Ruler overlay
    if (rulerStartRef.current && rulerEndRef.current) {
      const startScreen = imageToScreen(
        rulerStartRef.current.x,
        rulerStartRef.current.y,
        panXRef.current,
        panYRef.current,
        zoom,
        cssW,
        cssH,
        0,
        0
      );
      const endScreen = imageToScreen(
        rulerEndRef.current.x,
        rulerEndRef.current.y,
        panXRef.current,
        panYRef.current,
        zoom,
        cssW,
        cssH,
        0,
        0
      );

      // Measurement line
      c.strokeStyle = '#00B884';
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(startScreen.x, startScreen.y);
      c.lineTo(endScreen.x, endScreen.y);
      c.stroke();

      // Endpoint circles
      const radius = 4;
      [startScreen, endScreen].forEach((p) => {
        c.beginPath();
        c.arc(p.x, p.y, radius, 0, Math.PI * 2);
        c.fillStyle = 'white';
        c.fill();
        c.strokeStyle = '#00B884';
        c.lineWidth = 2;
        c.stroke();
      });

      // Distance label
      const dist = measureDistance(rulerStartRef.current, rulerEndRef.current);
      const midX = (startScreen.x + endScreen.x) / 2;
      const midY = (startScreen.y + endScreen.y) / 2;
      const label = `${dist.toFixed(1)} px`;

      c.font = '12px system-ui, "Segoe UI", Roboto, sans-serif';
      const metrics = c.measureText(label);
      const pad = 4;
      const labelW = metrics.width + pad * 2;
      const labelH = 16;
      const labelX = midX - labelW / 2;
      const labelY = midY - labelH / 2 - 14;

      c.fillStyle = 'rgba(0, 0, 0, 0.75)';
      c.beginPath();
      c.roundRect(labelX, labelY, labelW, labelH, 3);
      c.fill();

      c.fillStyle = 'white';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, midX, labelY + labelH / 2);
    }

    c.restore();
  }, [
    ctx,
    canvasSize,
    baseImage,
    processedImage,
    maskImage,
    viewMode,
    showMask,
    zoom,
    renderKey,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onWheel={handleWheel}
    />
  );
}
