import { useId, type InputHTMLAttributes } from "react";

type InputFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

export function InputField({
  label,
  error,
  hint,
  id,
  className = "",
  ...props
}: InputFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = error || hint ? `${inputId}-description` : undefined;

  return (
    <div className="field-group">
      <label className="field-label" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className={`field-input ${error ? "field-input-error" : ""} ${className}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionId}
        {...props}
      />
      {error || hint ? (
        <p
          id={descriptionId}
          className={error ? "field-error" : "field-hint"}
        >
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}
