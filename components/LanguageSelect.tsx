import { isLanguage, languages, names, nativeNames, type Language } from "@/lib/languages";

type Props = {
  value: Language | "";
  onChange: (language: Language) => void;
  label: string;
  disabled?: boolean;
  auto?: { label: string; reset: () => void };
  options?: readonly Language[];
  id?: string;
};

export function LanguageSelect({ value, onChange, label, disabled, auto, options = languages, id }: Props) {
  return <select className="lang-select" id={id} aria-label={label} disabled={disabled}
    value={value} onChange={(e) => {
      if (isLanguage(e.target.value)) onChange(e.target.value);
      else if (!e.target.value) auto?.reset();
    }}>
    {auto && <option value="">{auto.label}</option>}
    {options.map((code) => <option value={code} key={code}>
      {names[code]}{code !== "en-IN" && " · " + nativeNames[code]}
    </option>)}
  </select>;
}
