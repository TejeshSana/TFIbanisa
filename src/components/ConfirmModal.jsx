import React, { useEffect, useRef } from 'react';

export default function ConfirmModal({ title, body, confirmLabel = 'Confirm', onConfirm, onCancel }) {
  const cancelRef = useRef(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-panel confirm-panel" role="alertdialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {body && <p className="modal-subtitle">{body}</p>}
        <div className="confirm-actions">
          <button ref={cancelRef} type="button" className="ghost-btn" onClick={onCancel}>
            Stay
          </button>
          <button type="button" className="challenge-btn" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
