export const AI_TONE_OPTIONS = Object.freeze([
  { value: 'minimal', label: 'Minimal' },
  { value: 'motivational', label: 'Motivational' },
  { value: 'confident', label: 'Confident' },
  { value: 'calm', label: 'Calm' },
  { value: 'aspirational', label: 'Aspirational' },
  { value: 'professional', label: 'Professional' },
  { value: 'personal', label: 'Personal' },
]);

export const AI_STYLE_OPTIONS = Object.freeze([
  { value: 'photorealistic', label: 'Photorealistic' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'cinematic', label: 'Cinematic' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'illustration', label: 'Illustration' },
  { value: 'watercolor', label: 'Watercolor' },
]);

export const AI_ASPECT_RATIO_OPTIONS = Object.freeze([
  { value: '1:1', label: '1:1 Square' },
  { value: '4:5', label: '4:5 Portrait' },
  { value: '16:9', label: '16:9 Landscape' },
  { value: '9:16', label: '9:16 Story' },
]);

export const AI_FEATURE_META = Object.freeze({
  refineGoal: {
    title: 'Refine goal with AI',
    description:
      'Turn a rough intention into specific, editable suggestions. Your original goal stays untouched until you accept.',
    submitLabel: 'Refine goal',
    flag: 'goalRefinement',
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
      'Craft a detailed text prompt for external image tools. No images are automatically generated or uploaded.',
    submitLabel: 'Create prompt',
    flag: 'imagePromptGeneration',
  },
});
