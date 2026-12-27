const RICH_TAG_PATTERN = /<\/?(p|br|strong|b|em|i|u|s|ol|ul|li|h[1-6]|blockquote|span)[\s>]/i;

const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'OL',
  'UL',
  'LI',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'BLOCKQUOTE',
  'SPAN',
]);

const ALLOWED_CLASSES = new Set([
  'ql-align-left',
  'ql-align-center',
  'ql-align-right',
  'ql-align-justify',
  'ql-indent-1',
  'ql-indent-2',
  'ql-indent-3',
  'ql-indent-4',
]);

const SAFE_COLOR_RE =
  /^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)|transparent)$/i;

export function isRichTextHtml(value) {
  return typeof value === 'string' && RICH_TAG_PATTERN.test(value);
}

/**
 * Strict allowlist HTML sanitizer for Quill rich text output.
 * Prevents XSS (no scripts, iframes, event handlers, or unsafe URLs/styles).
 */
export function sanitizeRichTextHtml(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return raw
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/on\w+="[^"]*"/gi, '')
      .replace(/on\w+='[^']*'/gi, '')
      .replace(/javascript:/gi, '');
  }

  const doc = new DOMParser().parseFromString(`<div>${raw}</div>`, 'text/html');
  const root = doc.body.firstChild;
  if (!root) return '';

  const cleanNode = (node) => {
    const children = [...node.childNodes];
    for (const child of children) {
      if (child.nodeType === 3) continue; // text node
      if (child.nodeType !== 1) {
        node.removeChild(child);
        continue;
      }
      if (!ALLOWED_TAGS.has(child.tagName)) {
        // Unwrap disallowed container tags safely (drop scripts/styles completely)
        if (child.tagName === 'SCRIPT' || child.tagName === 'STYLE' || child.tagName === 'IFRAME') {
          node.removeChild(child);
        } else {
          while (child.firstChild) {
            node.insertBefore(child.firstChild, child);
          }
          node.removeChild(child);
        }
        continue;
      }

      // Strip all attributes except safe classes and safe color/bg/align inline styles
      for (const attr of [...child.attributes]) {
        const name = attr.name.toLowerCase();
        if (name === 'class') {
          const safe = attr.value
            .split(/\s+/)
            .filter((cls) => ALLOWED_CLASSES.has(cls))
            .join(' ');
          if (safe) child.setAttribute('class', safe);
          else child.removeAttribute('class');
        } else if (name === 'style') {
          const safeRules = [];
          for (const rule of attr.value.split(';')) {
            const [propRaw, valRaw] = rule.split(':');
            if (!propRaw || !valRaw) continue;
            const prop = propRaw.trim().toLowerCase();
            const val = valRaw.trim();
            if (
              (prop === 'color' || prop === 'background-color') &&
              SAFE_COLOR_RE.test(val)
            ) {
              safeRules.push(`${prop}: ${val}`);
            } else if (
              prop === 'text-align' &&
              ['left', 'center', 'right', 'justify'].includes(val.toLowerCase())
            ) {
              safeRules.push(`text-align: ${val.toLowerCase()}`);
            }
          }
          if (safeRules.length) child.setAttribute('style', safeRules.join('; '));
          else child.removeAttribute('style');
        } else {
          child.removeAttribute(attr.name);
        }
      }

      cleanNode(child);
    }
  };

  cleanNode(root);
  return root.innerHTML;
}

/**
 * Converts Quill HTML into readable plain text while preserving bullets, numbering, and newlines.
 */
export function stripHtmlToPlainText(value) {
  if (typeof value !== 'string') return '';
  if (!isRichTextHtml(value)) return value;

  if (typeof DOMParser === 'undefined') {
    return value
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  const doc = new DOMParser().parseFromString(`<div>${value}</div>`, 'text/html');
  const root = doc.body.firstChild;
  if (!root) return '';

  const lines = [];
  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        lines.push(child.textContent || '');
      } else if (child.nodeType === 1) {
        const tag = child.tagName;
        if (tag === 'BR') {
          lines.push('\n');
        } else if (tag === 'OL') {
          let idx = 1;
          for (const li of child.children) {
            if (li.tagName === 'LI') {
              lines.push(`${idx}. `);
              walk(li);
              lines.push('\n');
              idx += 1;
            }
          }
        } else if (tag === 'UL') {
          for (const li of child.children) {
            if (li.tagName === 'LI') {
              lines.push('• ');
              walk(li);
              lines.push('\n');
            }
          }
        } else if (['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE'].includes(tag)) {
          walk(child);
          lines.push('\n');
        } else {
          walk(child);
        }
      }
    }
  };
  walk(root);
  return lines.join('').replace(/\n{3,}/g, '\n\n').trim();
}
