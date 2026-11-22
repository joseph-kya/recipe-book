// Lazily loaded Settings sheet. Uses the shared sheet frame & drag-to-dismiss
// module (src/sheet.js + src/sheet.css): bottom sheet on phones, centred card on wide.
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './ornaments.jsx';
import { SettingsSections } from './SettingsSections.jsx';
import { settingsCopyFor } from './settings-i18n.js';
import { useSheetDrag, useSheetState } from './sheet.js';
import './sheet.css';
import './settings.css';

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

export default function SettingsSheet({ lang, setLang, units, setUnits, onClose }) {
  const copy = settingsCopyFor(lang);
  const titleId = useId();
  const layerRef = useRef(null);
  const backdropRef = useRef(null);
  const sheetRef = useRef(null);
  const bodyRef = useRef(null);
  const closeRef = useRef(null);
  const { open, closing, requestClose, dismissNow } = useSheetState(onClose);

  useSheetDrag({
    layerRef,
    sheetRef,
    backdropRef,
    bodyRef,
    closing,
    onDismiss: dismissNow,
  });

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      // A nested portal (FeedbackSheet) handles its own Escape and marks it prevented.
      if (e.defaultPrevented) return;
      e.preventDefault();
      requestClose();
      return;
    }
    if (e.key !== 'Tab') return;
    // Ignore Tab events bubbling from a nested portal outside this dialog.
    if (e.defaultPrevented || !sheetRef.current?.contains(e.target)) return;
    const items = [...sheetRef.current.querySelectorAll(FOCUSABLE)].filter(
      (el) => !el.disabled && el.tabIndex >= 0 && !el.closest('[hidden], [inert]'),
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === sheetRef.current || !sheetRef.current.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      ref={layerRef}
      className="sheet-layer settings-layer"
      data-open={open || undefined}
      data-closing={closing || undefined}
      onPointerDown={(e) => e.target === e.currentTarget && requestClose()}
    >
      <div ref={backdropRef} className="sheet-backdrop" aria-hidden="true" />
      <div
        ref={sheetRef}
        className="sheet settings-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        lang={lang}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div className="sheet-grab" data-sheet-grab="">
          <div className="checkers checkers--cherry" aria-hidden="true" />
          <div className="sheet-handle" aria-hidden="true" />
          <div className="sheet-head settings-head">
            <h2 id={titleId} className="sheet-title settings-title">
              {copy.title}
            </h2>
            <button
              ref={closeRef}
              type="button"
              className="sheet-close settings-close"
              aria-label={copy.close}
              onClick={requestClose}
            >
              <CloseIcon className="sheet-close-icon settings-close-icon" />
            </button>
          </div>
        </div>
        <div ref={bodyRef} className="sheet-body settings-body">
          <SettingsSections lang={lang} setLang={setLang} units={units} setUnits={setUnits} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
