import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./record-photo.css";

type Photo = { src: string; alt: string };

export function RecordPhoto({ src, alt }: Photo) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="record-photo" aria-label={`Xem ảnh: ${alt}`}
        onClick={() => setOpen(true)}>
        <img src={src} alt={alt} />
      </button>
      {open && createPortal(
        <Viewer key={src} src={src} alt={alt} onClose={() => setOpen(false)} />,
        document.body,
      )}
    </>
  );
}

const initial = { scale: 1, x: 0, y: 0 };

function Viewer({ src, alt, onClose }: Photo & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [view, setView] = useState(initial);
  const [failed, setFailed] = useState(false);

  function move(delta: number, dx = 0, dy = 0) {
    const box = stage.current;
    const img = image.current;
    if (!box || !img || !img.naturalWidth) return;
    const { clientWidth: w, clientHeight: h } = box;
    const fit = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    setView(old => {
      const scale = Math.max(1, Math.min(5, old.scale + delta));
      function offset(value: number, shift: number, overflow: number) {
        const limit = Math.max(0, overflow / 2);
        return Math.max(-limit, Math.min(limit, value * scale / old.scale + shift));
      }
      return {
        scale,
        x: offset(old.x, dx, img.naturalWidth * fit * scale - w),
        y: offset(old.y, dy, img.naturalHeight * fit * scale - h),
      };
    });
  }

  useEffect(() => {
    const modal = dialog.current!;
    const box = stage.current!;
    modal.showModal();
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      move(event.deltaY < 0 ? 0.25 : -0.25);
    }
    box.addEventListener("wheel", wheel, { passive: false });
    return () => {
      box.removeEventListener("wheel", wheel);
      modal.close();
    };
  }, []);

  return (
    <dialog ref={dialog} className="photo-viewer" aria-label="Xem ảnh bệnh án"
      onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="photo-viewer__bar">
        <strong>{alt}</strong>
        <button type="button" onClick={onClose}>Đóng ×</button>
      </div>
      <div ref={stage} className="photo-viewer__stage"
        style={{ cursor: view.scale > 1 ? "grab" : "default" }}
        onPointerDown={e => {
          if (view.scale === 1 || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={e => {
          if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          move(0, e.clientX - drag.current.x, e.clientY - drag.current.y);
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onLostPointerCapture={() => { drag.current = null; }}>
        {failed ? <p role="alert">Không tải được ảnh. Vui lòng tải lại bệnh án.</p> :
          <img ref={image} src={src} alt={alt} draggable={false} onError={() => setFailed(true)}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} />}
      </div>
      <div className="photo-viewer__controls">
        <button type="button" aria-label="Thu nhỏ" disabled={view.scale <= 1} onClick={() => move(-0.5)}>−</button>
        <output>{view.scale * 100}%</output>
        <button type="button" aria-label="Phóng to" disabled={failed || view.scale >= 5} onClick={() => move(0.5)}>+</button>
        <button type="button" onClick={() => setView(initial)}>Đặt lại</button>
      </div>
    </dialog>
  );
}
