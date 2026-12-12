import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, Type } from 'lucide-react';

interface SignaturePadProps {
  signerName: string;
  onChange: (payload: { type: 'DRAW' | 'TYPE'; data: string }) => void;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({ signerName, onChange }) => {
  const [mode, setMode] = useState<'DRAW' | 'TYPE'>('DRAW');
  const [typedText, setTypedText] = useState(signerName);
  const [hasStroke, setHasStroke] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(false);

  useEffect(() => {
    if (!typedText && signerName) {
      setTypedText(signerName);
    }
  }, [signerName]);

  useEffect(() => {
    if (mode === 'TYPE') {
      onChange({ type: 'TYPE', data: typedText.trim() });
    } else if (hasStrokeRef.current && canvasRef.current) {
      onChange({ type: 'DRAW', data: canvasRef.current.toDataURL('image/png') });
    } else {
      onChange({ type: 'DRAW', data: '' });
    }
  }, [mode, typedText]);

  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  useEffect(() => {
    initCanvas();
  }, [mode]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    initCanvas();
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.01, pt.y + 0.01);
    ctx.stroke();
    drawingRef.current = true;
    hasStrokeRef.current = true;
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    hasStrokeRef.current = true;
    if (!hasStroke) setHasStroke(true);
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && hasStrokeRef.current) {
      onChange({ type: 'DRAW', data: canvas.toDataURL('image/png') });
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasStrokeRef.current = false;
    setHasStroke(false);
    onChange({ type: 'DRAW', data: '' });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold shadow-2xs">
          <button
            type="button"
            onClick={() => setMode('DRAW')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 transition ${
              mode === 'DRAW' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Draw
          </button>
          <button
            type="button"
            onClick={() => setMode('TYPE')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 transition ${
              mode === 'TYPE' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            Type
          </button>
        </div>

        {mode === 'DRAW' && (
          <button
            type="button"
            onClick={clearCanvas}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-white hover:text-slate-800"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      {mode === 'DRAW' ? (
        <div className="relative overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white transition focus-within:border-indigo-400">
          <canvas
            ref={canvasRef}
            width={520}
            height={140}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="h-32 w-full cursor-crosshair touch-none"
          />
          {!hasStroke && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
              Draw your signature here
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <input
            type="text"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="Full legal name"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
          />
          <div className="flex h-20 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4">
            <span className="font-signature text-3xl text-slate-900">
              {typedText.trim() || 'Signature Preview'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
