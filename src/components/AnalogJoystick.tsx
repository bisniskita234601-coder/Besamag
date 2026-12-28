import React, { useRef, useState } from 'react';

interface AnalogJoystickProps {
  onMove: (x: number, z: number) => void;
  size?: number;
}

const DEADZONE = 0.12;

export function AnalogJoystick({ onMove, size = 116 }: AnalogJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const maxRadius = size * 0.34;
  const knobSize = Math.round(size * 0.42);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const ox = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const oy = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    setKnobOffset({ x: ox, y: oy });

    const norm = clampedDist / maxRadius;
    if (norm < DEADZONE) {
      onMove(0, 0);
      return;
    }
    const scaled = (norm - DEADZONE) / (1 - DEADZONE);
    onMove(Math.cos(angle) * scaled, Math.sin(angle) * scaled);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromPointer(e.clientX, e.clientY);
  };

  const resetStick = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e && pointerIdRef.current !== e.pointerId) return;
    if (e) e.stopPropagation();
    pointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Analog gerak karakter"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={resetStick}
      onPointerCancel={resetStick}
      onLostPointerCapture={() => {
        pointerIdRef.current = null;
        setActive(false);
        setKnobOffset({ x: 0, y: 0 });
        onMove(0, 0);
      }}
      className={`relative rounded-full border-2 flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing transition-colors ${
        active
          ? 'bg-[#0F172A]/78 border-[#38BDF8]'
          : 'bg-[#0F172A]/58 border-white/35'
      }`}
      style={{ width: size, height: size }}
    >
      {/* Subtle inner cross ring */}
      <div
        className="rounded-full border border-white/20 pointer-events-none"
        style={{ width: size * 0.56, height: size * 0.56 }}
      />

      {/* Draggable Analog Thumb Knob */}
      <div
        className={`absolute rounded-full border-2 pointer-events-none shadow-md transition-colors ${
          active
            ? 'bg-[#0284C7] border-white'
            : 'bg-white/90 border-[#CBD5E1]'
        }`}
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
      />
    </div>
  );
}
