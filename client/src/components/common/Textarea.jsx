import './Textarea.css';

export function Textarea({
  label,
  error,
  required = false,
  id,
  className = '',
  ...props
}) {
  const textareaId = id || props.name;

  return (
    <div className="form-group">
      {label && (
        <label
          htmlFor={textareaId}
          className={`form-label ${required ? 'form-label-required' : ''}`}
        >
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        className={`form-control textarea-control ${error ? 'form-control-error' : ''} ${className}`}
        {...props}
      />
      {error && <span className="form-error">{error}</span>}
    </div>
  );
}

export default Textarea;
