import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';

/**
 * Search box whose value lives elsewhere (usually the URL). Typing stays responsive locally and
 * is pushed out after a short pause; outside changes (Back, a shared link) are adopted.
 */
export function SearchInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(value ?? '');
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    setText(value ?? '');
  }
  useEffect(() => {
    if (text.trim() === (value ?? '')) return;
    const timer = setTimeout(() => onChange(text.trim() || undefined), 300);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);

  return (
    <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
      {label}
      <Input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
