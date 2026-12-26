export const AI_TONE_OPTIONS = Object.freeze([
  { value: 'motivational', label: 'Motivational' },
  { value: 'confident', label: 'Confident' },
  { value: 'calm', label: 'Calm' },
  { value: 'professional', label: 'Professional' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'inspirational', label: 'Inspirational' },
  { value: 'friendly', label: 'Friendly' },
  { value: 'ambitious', label: 'Ambitious' },
  { value: 'aspirational', label: 'Aspirational' },
  { value: 'personal', label: 'Personal' },
]);

export const AI_STYLE_OPTIONS = Object.freeze([
  { value: 'photorealistic', label: 'Photorealistic' },
  { value: 'cinematic', label: 'Cinematic' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'luxury', label: 'Luxury' },
  { value: 'dreamlike', label: 'Dreamlike' },
  { value: 'inspirational', label: 'Inspirational' },
  { value: 'artistic', label: 'Artistic' },
  { value: 'vintage', label: 'Vintage' },
  { value: 'modern', label: 'Modern' },
  { value: 'illustration', label: 'Illustration' },
  { value: 'watercolor', label: 'Watercolor' },
]);

export const AI_ASPECT_RATIO_OPTIONS = Object.freeze([
  { value: '1:1', label: '1:1 Square' },
  { value: '4:5', label: '4:5 Portrait' },
  { value: '16:9', label: '16:9 Landscape' },
  { value: '9:16', label: '9:16 Story' },
]);

export const AI_REFINE_MODE_OPTIONS = Object.freeze([
  { value: 'default', label: 'Balanced refinement' },
  { value: 'specific', label: 'Make more specific' },
  { value: 'realistic', label: 'Make more realistic' },
  { value: 'milestones', label: 'Break into milestones' },
  { value: 'simplify', label: 'Simplify wording' },
  { value: 'ambitious', label: 'Make more ambitious' },
  { value: 'alternatives', label: 'Generate alternatives' },
]);

export const AI_TEXT_ACTION_OPTIONS = Object.freeze([
  { value: 'generate', label: 'Generate text' },
  { value: 'rewrite', label: 'Rewrite' },
  { value: 'improve', label: 'Improve wording' },
  { value: 'shorten', label: 'Shorten' },
  { value: 'expand', label: 'Expand' },
  { value: 'grammar', label: 'Correct grammar' },
  { value: 'tone', label: 'Change tone' },
  { value: 'affirmations', label: 'Generate affirmations' },
  { value: 'motivational', label: 'Motivational statement' },
  { value: 'goal_statement', label: 'Goal → board statement' },
  { value: 'heading', label: 'Generate heading' },
  { value: 'caption', label: 'Generate caption' },
  { value: 'description', label: 'Generate description' },
]);

export const AI_PRIVACY_DISCLOSURE =
  'Only the content you submit here is sent to the configured OpenRouter AI model to generate suggestions. Nothing changes until you accept.';

export const AI_FEATURE_META = Object.freeze({
  refineGoal: {
    title: 'Refine goal with AI',
    description:
      'Turn a rough intention into specific, editable suggestions. Your original goal stays untouched until you accept.',
    submitLabel: 'Refine goal',
    flag: 'goalRefinement',
  },
  generateGoals: {
    title: 'Generate goals with AI',
    description:
      'Describe a broad aspiration and get structured, editable goal ideas with milestones, habits, and obstacles.',
    submitLabel: 'Generate goals',
    flag: 'goalGeneration',
  },
  breakdownGoal: {
    title: 'Goal action plan',
    description:
      'Break an existing goal into milestones, weekly actions, daily habits, and practical workarounds. Timelines are suggestions only.',
    submitLabel: 'Create action plan',
    flag: 'goalBreakdown',
  },
  suggestThemes: {
    title: 'Suggest vision themes',
    description:
      'Get relevant life chapter recommendations using VisionCraft’s predefined categories.',
    submitLabel: 'Suggest themes',
    flag: 'themeSuggestions',
  },
  suggestScenes: {
    title: 'Generate visual scene ideas',
    description:
      'Convert your goal into vivid, photographable scenes. Edit or choose whichever fits your vision.',
    submitLabel: 'Generate scenes',
    flag: 'sceneSuggestions',
  },
  generateCaptions: {
    title: 'Generate caption ideas',
    description:
      'Explore concise, original captions tailored to your goal, scene, and chosen tone.',
    submitLabel: 'Generate captions',
    flag: 'captionGeneration',
  },
  generateAffirmations: {
    title: 'Generate affirmations',
    description:
      'Create grounded, present-tense affirmations matched to your goal and personal motivation.',
    submitLabel: 'Generate affirmations',
    flag: 'affirmationGeneration',
  },
  generateImagePrompt: {
    title: 'Image prompt assistant',
    description:
      'Craft detailed text prompts for external image tools. No images are automatically generated or uploaded.',
    submitLabel: 'Create prompt',
    flag: 'imagePromptGeneration',
  },
});
