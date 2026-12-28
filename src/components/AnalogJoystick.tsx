import React, { useCallback, useRef, useState } from 'react';

interface AnalogJoystickProps {
  onChange: (x: number, z: number) => void;
  size?: number;
}

export function AnalogJoystick({ onChange, size = 132 }: AnalogJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const maxRadius = size * 0.34;

  const updateFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius && dist > 0.001) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }

      const normX = dx / maxRadius;
      const normZ = dy / maxRadius;

      // Subtle inner deadzone for crisp idle stop
      const mag = Math.hypot(normX, normZ);
      if (mag < 0.08) {
        setKnob({ x: dx, y: dy, active: true });
        onChange(0, 0);
      } else {
        setKnob({ x: dx, y: dy, active: true });
        onChange(normX, normZ);
      }
    },
    [maxRadius, onChange],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const releaseStick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerId.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setKnob({ x: 0, y: 0, active: false });
    onChange(0, 0);
  };

  return (
    <div className="flex flex-col items-center select-none pointer-events-auto">
      <div
        ref={baseRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={releaseStick}
        onPointerCancel={releaseStick}
        role="application"
        aria-label="Analógico para mover Steve"
        style={{ width: size, height: size, touchAction: 'none' }}
        className="relative rounded-full bg-[#151917]/82 border-2 border-[#0b0e0c] shadow-[inset_0_3px_10px_rgba(0,0,0,0.65),0_6px_18px_rgba(0,0,0,0.42)] flex items-center justify-center cursor-grab active:cursor-grabbing"
      >
        {/* Subtle inner compass ring */}
        <div
          className="absolute rounded-full border border-white/12 pointer-events-none"
          style={{ width: size * 0.66, height: size * 0.66 }}
        />

        {/* Quiet directional tick marks */}
        <span className="absolute top-2 left-1/2 -translate-x-1/2 text-[10px] text-white/38 pointer-events-none leading-none">
          ▲
        </span>
        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] text-white/38 pointer-events-none leading-none">
          ▼
        </span>
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-white/38 pointer-events-none leading-none">
          ◀
        </span>
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-white/38 pointer-events-none leading-none">
          ▶
        </span>

        {/* Thumbstick knob */}
        <div
          style={{
            width: size * 0.42,
            height: size * 0.42,
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            transition: knob.active ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className={`rounded-full border-2 pointer-events-none flex items-center justify-center ${
            knob.active
              ? 'bg-[#5a9f40] border-[#d6ffca] shadow-[inset_2px_2px_0_rgba(255,255,255,0.35),0_4px_12px_rgba(0,0,0,0.5)]'
              : 'bg-[#3c443f] border-[#111513] shadow-[inset_2px_2px_0_rgba(255,255,255,0.24),inset_-2px_-2px_0_rgba(0,0,0,0.45),0_4px_10px_rgba(0,0,0,0.45)]'
          }`}
        >
          <div className="w-3 h-3 rounded-full bg-white/25" />
        </div>
      </div>
      <span className="mt-1.5 text-[11px] font-medium text-white/80 text-voxel-shadow-sm">
        Mover
      </span>
    </div>
  );
}
