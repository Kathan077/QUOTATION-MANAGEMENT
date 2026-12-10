import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { createPortal } from 'react-dom';
import './Select.css';

export function Select({
  label,
  options = [],
  value = '',
  onChange,
  name,
  error,
  required = false,
  disabled = false,
  id,
  className = '',
  placeholder,
}) {
  const selectId = id || name;
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState({});

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'object'
      ? { value: String(opt.value), label: opt.label }
      : { value: String(opt), label: String(opt) }
  );

  const allItems = placeholder
    ? [{ value: '', label: placeholder }, ...normalizedOptions]
    : normalizedOptions;

  const currentValue = value === null || value === undefined ? '' : String(value);
  const selectedItem = allItems.find((item) => item.value === currentValue);
  const displayLabel = selectedItem?.label || placeholder || 'Select...';

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 220 && rect.top > spaceBelow;

    setMenuStyle({
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      ...(openUpward
        ? { bottom: `${window.innerHeight - rect.top + 6}px`, top: 'auto' }
        : { top: `${rect.bottom + 6}px`, bottom: 'auto' }),
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    updateMenuPosition();

    const handleOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);

    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [isOpen, updateMenuPosition]);

  const handleSelect = (val) => {
    setIsOpen(false);
    if (onChange) {
      onChange({ target: { name, value: val } });
    }
  };

  return (
    <div className="form-group">
      {label && (
        <label
          htmlFor={selectId}
          className={`form-label ${required ? 'form-label-required' : ''}`}
        >
          {label}
        </label>
      )}

      <div className="custom-select-wrap">
        <button
          ref={triggerRef}
          id={selectId}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          className={`custom-select-trigger ${isOpen ? 'custom-select-trigger-open' : ''} ${
            error ? 'form-control-error' : ''
          } ${className}`}
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
        >
          <span className={!selectedItem && placeholder ? 'custom-select-placeholder' : ''}>
            {displayLabel}
          </span>
          <ChevronDown
            size={16}
            className={`custom-select-chevron ${isOpen ? 'custom-select-chevron-open' : ''}`}
          />
        </button>
      </div>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            className="custom-select-menu"
            style={menuStyle}
            role="listbox"
          >
            {allItems.map((item) => {
              const isSelected = item.value === currentValue;
              return (
                <button
                  key={`${item.value}-${item.label}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`custom-select-option ${
                    isSelected ? 'custom-select-option-selected' : ''
                  }`}
                  onClick={() => handleSelect(item.value)}
                >
                  <span>{item.label}</span>
                  {isSelected && <Check size={15} className="custom-select-check" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}

      {error && <span className="form-error">{error}</span>}
    </div>
  );
}

export default Select;
