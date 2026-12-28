import type { ReactNode } from "react";

type Props = {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  limit: number;
  children?: ReactNode;
};

export function QuestionField({ id, label, placeholder, value, onChange, disabled, limit, children }: Props) {
  return <div className="question-field">
    {children}
    <label htmlFor={id} className="composer-row">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
        stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="m15 5 4 4M4 16l13-13a2.8 2.8 0 0 1 4 4L8 20l-5 1z"/>
      </svg>
      <textarea id={id} aria-label={label} rows={2} maxLength={limit} dir="auto" enterKeyHint="send"
        value={value} placeholder={placeholder} disabled={disabled} onChange={e => onChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }} />
    </label>
    {value.length > limit && <p className="error" role="alert">Shorten your question to {limit} characters.</p>}
  </div>;
}
