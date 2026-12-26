import React, { useEffect, useRef } from 'react';

// A styled "are you sure?" pop-up. Shows while request is set; Esc and Cancel close it.
export default function ConfirmDialog({ request, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    if (request) dialog.current.showModal();
  }, [request]);

  if (!request) return null;

  function confirm() {
    request.onConfirm();
    dialog.current.close();
  }

  return (
    <dialog ref={dialog} className="confirm" aria-labelledby="confirm-title" aria-describedby="confirm-message" onClose={onClose}>
      <h2 id="confirm-title">{request.title}</h2>
      <p id="confirm-message">{request.message}</p>
      <div className="confirm-buttons">
        <button type="button" autoFocus onClick={() => dialog.current.close()}>Cancel</button>
        <button type="button" className="danger" onClick={confirm}>{request.action}</button>
      </div>
    </dialog>
  );
}
