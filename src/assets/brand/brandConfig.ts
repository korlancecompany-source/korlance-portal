import korlanceMark from './korlance-mark.webp';
import korlanceLogo from './korlance-logo.png';

export const BRAND = {
  name: 'KORLANCE',
  tagline: 'Build today. Lead tomorrow.',
  email: 'contact@korlance.in',
  website: 'https://korlance.in/',
  description:
    'Practical training in technology and healthcare. Capability grows through thoughtful production, guided practice, and portfolio evidence.',
  assets: {
    mark: korlanceMark,
    logo: korlanceLogo,
    favicon: '/favicon.png',
  },
  colors: {
    violet: '#7c3aed',
    violetDark: '#671eb8',
    violetLight: '#a855f7',
    violetSoft: '#c4b5fd',
    night: '#130a24',
    nightDeep: '#0d0718',
    canvas: '#faf9fc',
    ink: '#17131f',
    inkSecondary: '#514a59',
    inkMuted: '#6f6878',
    border: '#eae6f0',
    borderStrong: '#ded5e9',
    tint: '#faf7ff',
    tintMuted: '#f1edf7',
  },
  offices: [
    {
      city: 'Hyderabad',
      label: 'Hyderabad · Hitech City',
      address:
        '1st Floor, Think Space Building, Plot No. 84, Patrika Nagar, Street No. 01, Hitech City, Hyderabad – 500081',
    },
    {
      city: 'Bengaluru',
      label: 'Bengaluru · JP Nagar 7th Phase',
      address:
        'IDFC FIRST Bank JP Nagar 7th Phase Branch, No. 31, Fourth Floor, Kothanur Main Road, RBI Layout, Bengaluru 560078',
    },
  ],
  domains: [
    'AI / Machine Learning',
    'Data Science',
    'Cyber Security',
    'Full Stack Development',
    'Cloud & DevOps',
    'UI / UX Design',
    'Medical Coding',
    'Pharmacovigilance',
  ] as const,
} as const;

export type KorlanceDomain = (typeof BRAND.domains)[number] | string;
