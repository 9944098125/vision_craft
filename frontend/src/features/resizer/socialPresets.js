/**
 * Social media & banner export presets for Prompt 17: AI-Powered Social Media Resizer.
 * Dimensions are export canvas dimensions — safe-area guides are approximate visual helpers,
 * not platform rendering guarantees (platforms change UI overlays across devices and versions).
 */

export const SOCIAL_RESIZE_PRESETS = Object.freeze([
  {
    id: 'linkedin-profile-banner',
    platform: 'LinkedIn',
    format: 'Profile banner',
    label: 'LinkedIn Profile Banner',
    width: 1584,
    height: 396,
    ratio: '4:1',
    safeArea: {
      top: 0.08,
      right: 0.04,
      bottom: 0.14,
      left: 0.22,
      note: 'Approximate guide: bottom-left may be covered by your circular profile photo on desktop/mobile.',
    },
  },
  {
    id: 'linkedin-company-banner',
    platform: 'LinkedIn',
    format: 'Company banner',
    label: 'LinkedIn Company Banner',
    width: 1128,
    height: 191,
    ratio: '5.9:1',
    safeArea: {
      top: 0.12,
      right: 0.05,
      bottom: 0.12,
      left: 0.05,
      note: 'Approximate guide: ultra-wide strip; keep primary headline centered vertically.',
    },
  },
  {
    id: 'instagram-square-post',
    platform: 'Instagram',
    format: 'Square post',
    label: 'Instagram Square Post',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    safeArea: {
      top: 0.05,
      right: 0.05,
      bottom: 0.05,
      left: 0.05,
      note: 'Approximate guide: keep text 5% inside edges to avoid tight feed crops.',
    },
  },
  {
    id: 'instagram-portrait-post',
    platform: 'Instagram',
    format: 'Portrait post',
    label: 'Instagram Portrait Post',
    width: 1080,
    height: 1350,
    ratio: '4:5',
    safeArea: {
      top: 0.06,
      right: 0.05,
      bottom: 0.08,
      left: 0.05,
      note: 'Approximate guide: profile grid preview may center-crop 4:5 posts toward square.',
    },
  },
  {
    id: 'instagram-story',
    platform: 'Instagram',
    format: 'Story',
    label: 'Instagram Story',
    width: 1080,
    height: 1920,
    ratio: '9:16',
    safeArea: {
      top: 0.14,
      right: 0.06,
      bottom: 0.18,
      left: 0.06,
      note: 'Approximate guide: top bar (profile/close) and bottom reply field overlap Story edges.',
    },
  },
  {
    id: 'facebook-cover',
    platform: 'Facebook',
    format: 'Cover',
    label: 'Facebook Cover',
    width: 851,
    height: 315,
    ratio: '2.7:1',
    safeArea: {
      top: 0.08,
      right: 0.12,
      bottom: 0.16,
      left: 0.14,
      note: 'Approximate guide: mobile devices crop side edges and lower-left may overlap avatar.',
    },
  },
  {
    id: 'youtube-channel-banner',
    platform: 'YouTube',
    format: 'Channel banner',
    label: 'YouTube Channel Banner',
    width: 2560,
    height: 1440,
    ratio: '16:9',
    safeArea: {
      // YouTube TV uses full 2560x1440; mobile/desktop core safe zone is centered ~1546x423
      top: (1440 - 423) / 2 / 1440,
      right: (2560 - 1546) / 2 / 2560,
      bottom: (1440 - 423) / 2 / 1440,
      left: (2560 - 1546) / 2 / 2560,
      note: 'Approximate guide: keep key text inside the center ~1546×423 strip visible across TV, desktop, and mobile.',
    },
  },
  {
    id: 'pinterest-standard-pin',
    platform: 'Pinterest',
    format: 'Standard pin',
    label: 'Pinterest Standard Pin',
    width: 1000,
    height: 1500,
    ratio: '2:3',
    safeArea: {
      top: 0.05,
      right: 0.06,
      bottom: 0.08,
      left: 0.06,
      note: 'Approximate guide: keep headlines clear of bottom corners where UI badges may appear.',
    },
  },
  {
    id: 'x-header',
    platform: 'X',
    format: 'Header',
    label: 'X Header',
    width: 1500,
    height: 500,
    ratio: '3:1',
    safeArea: {
      top: 0.12,
      right: 0.05,
      bottom: 0.22,
      left: 0.18,
      note: 'Approximate guide: top/bottom may crop on mobile and lower-left overlaps profile photo.',
    },
  },
  {
    id: 'custom',
    platform: 'Custom',
    format: 'Custom dimensions',
    label: 'Custom Size',
    width: null,
    height: null,
    ratio: 'Custom',
    safeArea: {
      top: 0.05,
      right: 0.05,
      bottom: 0.05,
      left: 0.05,
      note: 'Generic 5% visual margin guide.',
    },
  },
]);

export const SOCIAL_PLATFORM_GROUPS = Object.freeze([
  'LinkedIn',
  'Instagram',
  'Facebook',
  'YouTube',
  'Pinterest',
  'X',
  'Custom',
]);

export function resolveSocialPreset(presetId, customWidth, customHeight) {
  const preset = SOCIAL_RESIZE_PRESETS.find((p) => p.id === presetId) || SOCIAL_RESIZE_PRESETS[2]; // default IG Square
  if (preset.id === 'custom') {
    return {
      preset,
      width: Math.round(Number(customWidth) || 0),
      height: Math.round(Number(customHeight) || 0),
    };
  }
  return {
    preset,
    width: preset.width,
    height: preset.height,
  };
}
