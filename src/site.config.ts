export interface AdSlotConfig {
  id: string;
  label: string;
  sizes: [number, number][];
  minHeight: string;
  format?: 'auto' | 'rectangle' | 'horizontal';
}

export const siteConfig = {
  title: "Grimm's Resolution",
  description:
    'Backend Dev & AI/ML Tinkerer. Solving non-existent problems with over-engineered solutions.',
  url: 'https://grimms-resolution.pages.dev',
  language: 'en-IN',
  author: {
    name: 'Abhay Patgar',
    handle: 'abhaygp',
    role: 'Backend Dev & AI/ML Tinkerer',
    bio: 'Solving non-existent problems with over-engineered solutions. Writing about Python systems, reverse-engineering legacy hardware, AI engineering, and backend architecture.',
    email: 'abhaygp18.dev@gmail.com',
    socials: {
      github: 'https://github.com/darkbits018',
      linkedin: 'https://www.linkedin.com/in/abhaygp',
      x: 'https://x.com/united_emotion',
    },
  },
  ads: {
    // Flip `enabled` to true and choose 'adsense' or 'gam' once approved
    enabled: false,
    mode: 'adsense' as 'adsense' | 'gam',
    // Set to true while testing layout; set to false in production before approval
    showPlaceholders: true,
    adsenseClientId: 'ca-pub-XXXXXXXXXXXXXXXX',
    gamNetworkCode: 'XXXXXXXX',
    slots: {
      headerBanner: {
        id: 'gr-header-banner',
        label: 'Header Banner (728x90 / 320x50)',
        sizes: [
          [728, 90],
          [320, 50],
        ],
        minHeight: '90px',
        format: 'horizontal',
      },
      inArticle: {
        id: 'gr-in-article',
        label: 'In-Article Slot (336x280 / Responsive)',
        sizes: [
          [336, 280],
          [300, 250],
        ],
        minHeight: '250px',
        format: 'auto',
      },
      sidebar: {
        id: 'gr-sidebar',
        label: 'Sidebar Slot (300x250)',
        sizes: [[300, 250]],
        minHeight: '250px',
        format: 'rectangle',
      },
    } satisfies Record<string, AdSlotConfig>,
  },
  // Direct sponsor / house promo banner (works on Day 1 without AdSense)
  sponsorBanner: {
    enabled: true,
    title: 'Available for technical writing & backend consulting',
    description:
      'Need deep-dive Python, RAG, or systems tutorials with working code? Reach out directly.',
    ctaLabel: 'Get in touch',
    ctaHref: '/contact',
    isExternal: false,
  },
};
