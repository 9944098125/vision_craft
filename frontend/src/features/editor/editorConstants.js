import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Feather,
  Flame,
  Flower2,
  Heart,
  Moon,
  Mountain,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';

export const CANVAS_PRESETS = Object.freeze([
  { id: 'landscape', label: 'Landscape', width: 1600, height: 1200, ratio: '4:3' },
  { id: 'square', label: 'Square', width: 1200, height: 1200, ratio: '1:1' },
  { id: 'portrait', label: 'Portrait', width: 1200, height: 1600, ratio: '3:4' },
]);

export const BACKGROUND_SWATCHES = Object.freeze([
  { id: 'warm-paper', label: 'Warm Paper', value: '#F7F5F0' },
  { id: 'alabaster', label: 'Pure Linen', value: '#FFFFFF' },
  { id: 'sand', label: 'Soft Sand', value: '#EFE6DC' },
  { id: 'sage', label: 'Quiet Sage', value: '#E4ECE6' },
  { id: 'mist', label: 'Morning Mist', value: '#E4ECF0' },
  { id: 'blush', label: 'Warm Blush', value: '#F4E5E2' },
  { id: 'clay', label: 'Terracotta Cream', value: '#F0E1D6' },
  { id: 'charcoal', label: 'Deep Studio', value: '#1C1917' },
]);

export const FONT_OPTIONS = Object.freeze([
  { value: 'Poppins', label: 'Poppins' },
  { value: 'Georgia, serif', label: 'Georgia Serif' },
  { value: 'ui-serif, serif', label: 'Editorial Serif' },
  { value: 'ui-monospace, monospace', label: 'Monospace' },
]);

export const FONT_WEIGHT_OPTIONS = Object.freeze([
  { value: 400, label: 'Light (400)' },
  { value: 600, label: 'Semibold (600)' },
  { value: 800, label: 'Bold (800)' },
]);

export const SHAPE_ITEMS = Object.freeze([
  { kind: 'rectangle', label: 'Rectangle', width: 280, height: 180, radius: 0 },
  { kind: 'rounded-rectangle', label: 'Rounded Card', width: 280, height: 180, radius: 24 },
  { kind: 'circle', label: 'Circle', width: 200, height: 200, radius: 500 },
  { kind: 'line', label: 'Divider Line', width: 320, height: 6, radius: 99 },
]);

export const STICKER_ITEMS = Object.freeze([
  { key: 'star', label: 'Star', icon: Star, defaultColor: '#B57B2E' },
  { key: 'heart', label: 'Heart', icon: Heart, defaultColor: '#A84E5A' },
  { key: 'sparkles', label: 'Sparkles', icon: Sparkles, defaultColor: '#9A5B32' },
  { key: 'sun', label: 'Sun', icon: Sun, defaultColor: '#C27E28' },
  { key: 'flower', label: 'Flower', icon: Flower2, defaultColor: '#8B5E73' },
  { key: 'arrow', label: 'Arrow', icon: ArrowRight, defaultColor: '#4B5E6A' },
  { key: 'check', label: 'Check', icon: CheckCircle2, defaultColor: '#4F6D5A' },
  { key: 'compass', label: 'Compass', icon: Compass, defaultColor: '#3A647A' },
  { key: 'mountain', label: 'Peak', icon: Mountain, defaultColor: '#56645B' },
  { key: 'moon', label: 'Moon', icon: Moon, defaultColor: '#5E5B75' },
  { key: 'feather', label: 'Feather', icon: Feather, defaultColor: '#7A6351' },
  { key: 'flame', label: 'Energy', icon: Flame, defaultColor: '#B05232' },
]);

export const STICKER_ICON_MAP = Object.freeze(
  Object.fromEntries(STICKER_ITEMS.map((item) => [item.key, item.icon]))
);

export const TEXT_PRESETS = Object.freeze([
  {
    id: 'heading',
    label: 'Add heading',
    sample: '2027 Vision',
    width: 520,
    height: 110,
    styles: { fontSize: 64, fontWeight: 800, color: '#1C1917', lineHeight: 1.1, textAlign: 'left' },
  },
  {
    id: 'subheading',
    label: 'Add subheading',
    sample: 'Clarity, craft, and calm progress',
    width: 440,
    height: 76,
    styles: {
      fontSize: 32,
      fontWeight: 600,
      color: '#44403C',
      lineHeight: 1.25,
      textAlign: 'left',
    },
  },
  {
    id: 'body',
    label: 'Add body text',
    sample: 'Describe the moments, habits, and milestones you are building toward.',
    width: 380,
    height: 120,
    styles: {
      fontSize: 20,
      fontWeight: 400,
      color: '#57534E',
      lineHeight: 1.45,
      textAlign: 'left',
    },
  },
  {
    id: 'affirmation',
    label: 'Add affirmation',
    sample: '“I build my future with quiet consistency.”',
    width: 420,
    height: 128,
    styles: {
      fontSize: 26,
      fontWeight: 600,
      color: '#9A5B32',
      backgroundColor: '#F6EFE8',
      borderRadius: 18,
      padding: 20,
      lineHeight: 1.35,
      textAlign: 'center',
    },
  },
]);

export const COLOR_PALETTE = Object.freeze([
  '#1C1917',
  '#57534E',
  '#FFFFFF',
  '#F7F5F0',
  '#EFE6DC',
  '#9A5B32',
  '#4F6D5A',
  '#3A647A',
  '#A84E5A',
  '#C27E28',
  '#7F5578',
  'transparent',
]);

export const MAX_HISTORY_ENTRIES = 50;
export const MIN_ELEMENT_SIZE = 24;
export const SNAP_THRESHOLD_PX = 8;
