import "./PanelResizeHandle.css";

import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";

interface PanelResizeHandleProps {
  edge: "left" | "right";
  label: string;
  width: number;
  min: number;
  max: number;
  onResize: (width: number) => void;
}

export default function PanelResizeHandle({ edge, label, width, min, max, onResize }: PanelResizeHandleProps) {
  const drag = useRef<{ pointerId: number; x: number; width: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const direction = edge === "left" ? -1 : 1;
  const resize = (next: number) => {
    onResize(Math.min(max, Math.max(min, next)));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 20 : 10;
    switch (event.key) {
      case "ArrowLeft":
        resize(width - step * direction);
        break;
      case "ArrowRight":
        resize(width + step * direction);
        break;
      case "Home":
        resize(min);
        break;
      case "End":
        resize(max);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || drag.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointerId: event.pointerId, x: event.clientX, width };
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (start?.pointerId === event.pointerId) resize(start.width + (event.clientX - start.x) * direction);
  };

  const stopDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  };

  return (
    <div
      className="panel-resize-handle"
      data-edge={edge}
      data-dragging={dragging || undefined}
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onLostPointerCapture={stopDrag}
    />
  );
}
