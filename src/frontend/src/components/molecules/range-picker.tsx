import { useState } from 'react';

import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { lastDays, presets, rangeError, type DateRange } from '@/lib/admin';

interface Props {
  range: DateRange;
  preset: string | null;
  onPreset: (id: string) => void;
  onCustom: (range: DateRange) => void;
}

export function RangePicker({ range, preset, onPreset, onCustom }: Props) {
  const [draft, setDraft] = useState<DateRange | null>(preset ? null : range);
  const error = draft && rangeError(draft);
  const today = lastDays(1).to;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ToggleGroup
        aria-label="Period"
        variant="outline"
        className="flex-wrap"
        value={[draft ? 'custom' : (preset ?? 'custom')]}
        onValueChange={([id]: string[]) => {
          if (!id) return;
          setDraft(id === 'custom' ? range : null);
          if (id !== 'custom') onPreset(id);
        }}
      >
        {presets.map((p) => (
          <ToggleGroupItem key={p.id} value={p.id} className="h-9 px-3">
            {p.label}
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem value="custom" className="h-9 px-3">
          Custom
        </ToggleGroupItem>
      </ToggleGroup>
      {draft && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!error) onCustom(draft);
          }}
        >
          <Input type="date" aria-label="From" className="h-9 w-38" max={today} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
          <Input type="date" aria-label="To" className="h-9 w-38" max={today} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
          <Button type="submit" size="lg" variant="secondary" disabled={Boolean(error)}>
            Apply
          </Button>
          <p role="status" className="text-sm text-failure empty:hidden">
            {error}
          </p>
        </form>
      )}
    </div>
  );
}
