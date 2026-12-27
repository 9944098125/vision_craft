import { useMemo } from 'react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { cn } from '@/utils/cn';

const TOOLBAR_CONFIG = [
  [{ header: [1, 2, 3, false] }],
  ['bold', 'italic', 'underline', 'strike'],
  [{ list: 'ordered' }, { list: 'bullet' }],
  [{ align: [] }],
  [{ color: [] }, { background: [] }],
  ['blockquote', 'clean'],
];

const FORMATS = [
  'header',
  'bold',
  'italic',
  'underline',
  'strike',
  'list',
  'indent',
  'align',
  'color',
  'background',
  'blockquote',
];

/**
 * React 19 compatible rich text editor powered by `react-quill-new`.
 * Supports plain text, headings, bold/italic/underline/strike, bullets,
 * numbered lists, alignment, colors, blockquotes, and formatting reset.
 */
export function RichTextField({ label = 'Text', value = '', onChange, placeholder, className }) {
  const modules = useMemo(() => ({ toolbar: TOOLBAR_CONFIG }), []);

  return (
    <div className={cn('vc-quill flex flex-col gap-1.5', className)}>
      {label && (
        <span className="text-xs font-medium tracking-wide text-[var(--color-ink-secondary)]">
          {label}
        </span>
      )}
      <ReactQuill
        theme="snow"
        value={value}
        modules={modules}
        formats={FORMATS}
        placeholder={placeholder || 'Write text, bullet points, or numbered steps...'}
        onChange={(content, _delta, source) => {
          // Only push user-initiated edits so selecting another element never triggers a dirty autosave
          if (source === 'user') {
            onChange?.(content);
          }
        }}
      />
    </div>
  );
}

export default RichTextField;
