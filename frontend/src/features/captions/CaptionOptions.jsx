import { Checkbox } from '@/components/ui';
import { CAPTION_OPTION_ITEMS } from './captionConstants';

export function CaptionOptions({ options, platformConfig, onChange }) {
  return (
    <div className="space-y-2">
      <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
        Options
      </span>
      <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
        {CAPTION_OPTION_ITEMS.map((item) => {
          const hashtagsUnavailable =
            item.key === 'includeHashtags' && platformConfig?.maxHashtags === 0;
          return (
            <Checkbox
              key={item.key}
              label={item.label}
              description={
                hashtagsUnavailable ? 'Pinterest favors natural keywords over hashtags.' : item.hint
              }
              disabled={hashtagsUnavailable}
              checked={hashtagsUnavailable ? false : Boolean(options[item.key])}
              onChange={(e) => onChange({ ...options, [item.key]: e.target.checked })}
            />
          );
        })}
      </div>
    </div>
  );
}

export default CaptionOptions;
