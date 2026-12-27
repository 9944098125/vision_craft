import { COLOR_PALETTES } from '@/features/templates/designPresets';

export const AI_BOARD_CATEGORIES = Object.freeze([
  { id: 'Career', label: 'Career' },
  { id: 'Business', label: 'Business' },
  { id: 'Finance', label: 'Finance' },
  { id: 'Health/Fitness', label: 'Health & Fitness' },
  { id: 'Education', label: 'Education' },
  { id: 'Personal Growth', label: 'Personal Growth' },
  { id: 'Relationships', label: 'Relationships' },
  { id: 'Travel', label: 'Travel' },
  { id: 'Lifestyle', label: 'Lifestyle' },
  { id: 'Creativity', label: 'Creativity' },
  { id: 'Custom', label: 'Custom' },
]);

export const AI_BOARD_TIMEFRAMES = Object.freeze([
  { id: '30_days', label: '30 days' },
  { id: '90_days', label: '90 days' },
  { id: '6_months', label: '6 months' },
  { id: '1_year', label: '1 year' },
  { id: 'custom', label: 'Custom' },
]);

export const AI_BOARD_VISUAL_STYLES = Object.freeze([
  { id: 'Minimalist', label: 'Minimalist', hint: 'Clean space & restraint' },
  { id: 'Modern', label: 'Modern', hint: 'Crisp balanced layout' },
  { id: 'Editorial', label: 'Editorial', hint: 'Magazine-style hierarchy' },
  { id: 'Aesthetic', label: 'Aesthetic', hint: 'Soft cohesive mood' },
  { id: 'Luxury', label: 'Luxury', hint: 'Warm elevated accents' },
  { id: 'Bold and energetic', label: 'Bold & energetic', hint: 'Strong focal contrast' },
  { id: 'Calm and natural', label: 'Calm & natural', hint: 'Grounded organic tones' },
  { id: 'Professional', label: 'Professional', hint: 'Structured & focused' },
  { id: 'Creative', label: 'Creative', hint: 'Expressive composition' },
]);

export const AI_BOARD_STEPS = Object.freeze([
  { id: 'theme', label: 'Theme' },
  { id: 'goals', label: 'Goals' },
  { id: 'style', label: 'Style' },
  { id: 'generate', label: 'Generate' },
  { id: 'preview', label: 'Preview' },
]);

function makeElementId(prefix, idx) {
  return `ai-${prefix}-${Math.random().toString(36).slice(2, 9)}-${idx}`;
}

/**
 * Pure converter: transforms an accepted, user-edited AI board draft into:
 * 1) A valid POST /api/v1/boards payload with fresh unique IDs and supported
 *    shape/text elements (zero fabricated image URLs).
 * 2) Valid VisionTheme records for POST /api/v1/boards/:boardId/themes/bulk.
 */
export function buildBoardPayloadFromDraft(draft, defaultTargetYear = 2027) {
  const palette = COLOR_PALETTES.find((p) => p.id === draft?.colorPalette?.id) || COLOR_PALETTES[0];
  const width = 1280;
  const height = 800;
  const elements = [];
  let z = 0;

  // Title banner
  elements.push({
    id: makeElementId('ttl', z),
    type: 'text',
    x: 56,
    y: 44,
    width: 760,
    height: 76,
    rotation: 0,
    zIndex: z++,
    opacity: 1,
    locked: false,
    hidden: false,
    content: { text: String(draft.title || 'My Vision Board').slice(0, 120) },
    styles: {
      fontFamily: 'Poppins',
      fontSize: 42,
      fontWeight: 800,
      color: palette.ink,
      textAlign: 'left',
      lineHeight: 1.15,
      padding: 6,
    },
    metadata: { label: 'Board Title', aiGenerated: true },
  });

  // Theme / description subtitle
  if (draft.description) {
    elements.push({
      id: makeElementId('sub', z),
      type: 'text',
      x: 56,
      y: 120,
      width: 720,
      height: 58,
      rotation: 0,
      zIndex: z++,
      opacity: 0.9,
      locked: false,
      hidden: false,
      content: { text: String(draft.description).slice(0, 360) },
      styles: {
        fontFamily: 'Poppins',
        fontSize: 18,
        fontWeight: 400,
        color: palette.ink,
        textAlign: 'left',
        lineHeight: 1.35,
        padding: 4,
      },
      metadata: { label: 'Board Description', aiGenerated: true },
    });
  }

  // Accent divider line
  elements.push({
    id: makeElementId('bar', z),
    type: 'shape',
    x: 56,
    y: 184,
    width: 1168,
    height: 4,
    rotation: 0,
    zIndex: z++,
    opacity: 0.85,
    locked: false,
    hidden: false,
    content: { shapeKind: 'rectangle' },
    styles: { backgroundColor: palette.accent, borderRadius: 4 },
    metadata: { label: 'Accent Divider', aiGenerated: true },
  });

  // Goal cards (arranged cleanly in a 2-column or 3-column grid)
  const goals = (draft.goals || []).slice(0, 6);
  const cols = goals.length >= 5 ? 3 : 2;
  const gap = 22;
  const gridLeft = 56;
  const gridWidth = 760;
  const cardW = Math.floor((gridWidth - gap * (cols - 1)) / cols);
  const cardH = goals.length > 4 ? 148 : 170;

  goals.forEach((goal, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = gridLeft + col * (cardW + gap);
    const y = 212 + row * (cardH + gap);

    elements.push({
      id: makeElementId('gbg', z),
      type: 'shape',
      x,
      y,
      width: cardW,
      height: cardH,
      rotation: 0,
      zIndex: z++,
      opacity: 1,
      locked: false,
      hidden: false,
      content: { shapeKind: 'rounded-rectangle' },
      styles: {
        backgroundColor: palette.surface,
        borderColor: palette.accent,
        borderWidth: 1,
        borderRadius: 16,
        shadow: 'sm',
      },
      metadata: { label: `Goal Card ${idx + 1}`, aiGenerated: true },
    });

    const goalBody = [
      goal.title,
      goal.description,
      goal.timeframe ? `Target: ${goal.timeframe}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    elements.push({
      id: makeElementId('gtx', z),
      type: 'text',
      x: x + 16,
      y: y + 14,
      width: cardW - 32,
      height: cardH - 28,
      rotation: 0,
      zIndex: z++,
      opacity: 1,
      locked: false,
      hidden: false,
      content: { text: goalBody.slice(0, 420) },
      styles: {
        fontFamily: 'Poppins',
        fontSize: 15,
        fontWeight: 600,
        color: palette.ink,
        textAlign: 'left',
        lineHeight: 1.35,
        padding: 4,
      },
      metadata: { label: String(goal.title || `Goal ${idx + 1}`).slice(0, 80), aiGenerated: true },
    });
  });

  // Right sidebar: First Step Planning card + Affirmation
  const sideX = 844;
  const sideW = 380;
  const firstStep = draft.firstStepSection;
  if (firstStep?.primaryAction) {
    elements.push({
      id: makeElementId('fsb', z),
      type: 'shape',
      x: sideX,
      y: 212,
      width: sideW,
      height: 280,
      rotation: 0,
      zIndex: z++,
      opacity: 1,
      locked: false,
      hidden: false,
      content: { shapeKind: 'rounded-rectangle' },
      styles: {
        backgroundColor: palette.accent,
        borderRadius: 18,
        shadow: 'md',
      },
      metadata: { label: 'First Step Card', aiGenerated: true },
    });

    const stepLines = [
      firstStep.title || 'My First Step',
      firstStep.primaryAction,
      ...(firstStep.supportingActions || []).slice(0, 3).map((a) => `• ${a}`),
      firstStep.timeframe ? `Window: ${firstStep.timeframe}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    elements.push({
      id: makeElementId('fst', z),
      type: 'text',
      x: sideX + 20,
      y: 230,
      width: sideW - 40,
      height: 244,
      rotation: 0,
      zIndex: z++,
      opacity: 1,
      locked: false,
      hidden: false,
      content: { text: stepLines.slice(0, 600) },
      styles: {
        fontFamily: 'Poppins',
        fontSize: 15,
        fontWeight: 600,
        color: '#FFFFFF',
        textAlign: 'left',
        lineHeight: 1.4,
        padding: 4,
      },
      metadata: { label: firstStep.title || 'First Step', aiGenerated: true },
    });
  }

  // Affirmation note
  const firstAffirmation = (draft.affirmations || []).filter(Boolean)[0];
  if (firstAffirmation) {
    elements.push({
      id: makeElementId('aff', z),
      type: 'text',
      x: sideX,
      y: 516,
      width: sideW,
      height: 120,
      rotation: 0,
      zIndex: z++,
      opacity: 0.95,
      locked: false,
      hidden: false,
      content: { text: `“${firstAffirmation}”`.slice(0, 240) },
      styles: {
        fontFamily: 'Poppins',
        fontSize: 18,
        fontWeight: 600,
        color: palette.ink,
        backgroundColor: palette.surface,
        borderRadius: 16,
        textAlign: 'center',
        lineHeight: 1.4,
        padding: 18,
        shadow: 'sm',
      },
      metadata: { label: 'Affirmation', aiGenerated: true },
    });
  }

  const boardPayload = {
    title: String(draft.title || 'My Vision Board')
      .trim()
      .slice(0, 120),
    description: String(draft.description || '')
      .trim()
      .slice(0, 1000),
    targetYear: defaultTargetYear,
    designSettings: {
      fontFamily: 'Poppins',
      accentColor: palette.accent,
      paletteId: palette.id,
      showCaptions: true,
    },
    canvasSettings: {
      width,
      height,
      backgroundColor: palette.bg,
      backgroundType: 'color',
      backgroundImageAssetId: null,
      backgroundOpacity: 1,
      showGrid: true,
      snapToGrid: true,
      gridSize: 20,
    },
    elements,
  };

  // Map Business -> Custom with customCategoryName so VisionTheme enum validation passes cleanly
  const validThemeCategory =
    draft.category === 'Business' ? 'Custom' : draft.category || 'Personal Growth';
  const customCategoryName =
    draft.category === 'Business'
      ? 'Business'
      : draft.category === 'Custom'
        ? String(draft.customCategoryName || 'Custom').slice(0, 60)
        : '';

  const themePayloads = goals.map((goal, idx) => ({
    name: String(goal.title || `Goal ${idx + 1}`).slice(0, 120),
    category: validThemeCategory,
    customCategoryName: validThemeCategory === 'Custom' ? customCategoryName || 'Custom' : '',
    goal: String(goal.title || '').slice(0, 500),
    goalDescription: String(goal.description || '').slice(0, 1200),
    measurableOutcome: String(goal.measurableOutcome || '').slice(0, 600),
    priority: ['low', 'medium', 'high'].includes(goal.priority) ? goal.priority : 'medium',
    targetYear: defaultTargetYear,
    status: 'active',
    position: idx,
  }));

  return { boardPayload, themePayloads };
}
