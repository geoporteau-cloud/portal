"use client";

import { useEffect } from "react";

export default function Modal({ title, eyebrow, onClose, children }) {
  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="box max-h-[90vh] overflow-y-auto">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}
