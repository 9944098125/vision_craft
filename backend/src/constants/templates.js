import { SYSTEM_TEMPLATES } from './systemTemplates.js';

export const KNOWN_TEMPLATES = Object.freeze([
  { id: 'tpl-editorial-year', title: 'Editorial Year Map', category: 'Life & Career' },
  { id: 'tpl-calm-rituals', title: 'Calm Rituals Collage', category: 'Wellness' },
  { id: 'tpl-horizon-atlas', title: 'Horizon Travel Atlas', category: 'Travel' },
  { id: 'tpl-makers-desk', title: "Maker's Desk", category: 'Creative' },
  { id: 'tpl-summit-focus', title: 'Quiet Summit Focus', category: 'Life & Career' },
  { id: 'tpl-seaside-reset', title: 'Seaside Reset', category: 'Wellness' },
  ...SYSTEM_TEMPLATES.map((tpl) => ({ id: tpl.id, title: tpl.name, category: tpl.category })),
]);

export const KNOWN_TEMPLATE_IDS = Object.freeze(KNOWN_TEMPLATES.map((tpl) => tpl.id));
