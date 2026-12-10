import './Input.css';

export function Input({
  label,
  error,
  hint,
  required = false,
  id,
  className = '',
  ...props
}) {
  const inputId = id || props.name;

  return (
    <div className="form-group">
      {label && (
        <label
          htmlFor={inputId}
          className={`form-label ${required ? 'form-label-required' : ''}`}
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`form-control ${error ? 'form-control-error' : ''} ${className}`}
        {...props}
      />
      {error && <span className="form-error">{error}</span>}
      {!error && hint && <span className="input-hint">{hint}</span>}
    </div>
  );
}

export default Input;
