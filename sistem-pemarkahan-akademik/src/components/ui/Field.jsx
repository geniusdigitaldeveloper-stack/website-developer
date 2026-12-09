import { forwardRef, useId } from 'react';

export const TextField = forwardRef(function TextField({ label, hint, error, icon: Icon, className = '', inputClassName = '', dark = false, right, ...rest }, ref) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className={`label ${dark ? '!text-white/80' : ''}`}>
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && <Icon size={17} className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${dark ? 'text-white/60' : 'text-wine-700/60'}`} />}
        <input ref={ref} id={id} className={`field ${dark ? 'field-dark' : ''} ${Icon ? 'pl-10' : ''} ${right ? 'pr-12' : ''} ${error ? '!border-red-500' : ''} ${inputClassName}`} aria-invalid={!!error} {...rest} />
        {right && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{right}</div>}
      </div>
      {error ? <p className="mt-1 text-xs font-medium text-red-600">{error}</p> : hint ? <p className={`mt-1 text-xs ${dark ? 'text-white/60' : 'text-ink-mute'}`}>{hint}</p> : null}
    </div>
  );
});

export function SelectField({ label, children, className = '', hint, ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <select id={id} className="field" {...rest}>
        {children}
      </select>
      {hint && <p className="mt-1 text-xs text-ink-mute">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, className = '', ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <textarea id={id} className="field min-h-[6rem] resize-y" {...rest} />
    </div>
  );
}
