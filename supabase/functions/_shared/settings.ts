// GENERATED from /shared by scripts/sync-shared.mjs. Do not edit here; edit /shared and run `npm run sync:shared`.
import type { CoverageStatus } from './domain.ts';

/** Public website settings, stored in the `settings` table (id `public`). Editable in Admin > Settings. */
export interface SiteSettings {
  businessName: string;
  slogan: string;
  contact: {
    phone: string;
    whatsapp: string; // digits incl. country code, e.g. 27821234567
    email: string;
    address: string;
    hours: string;
  };
  social: { facebook: string; instagram: string; tiktok: string; x: string; linkedin: string; youtube: string };
  content: {
    heroHeadline: string;
    heroText: string;
    aboutHeadline: string;
    aboutText: string; // paragraphs separated by blank lines
    whyChoose: { title: string; text: string }[];
    services: { title: string; text: string }[];
    testimonials: { name: string; area: string; quote: string }[];
    faqs: { q: string; a: string }[];
    freeTestText: string;
  };
  seo: {
    defaultTitle: string;
    defaultDescription: string;
    googleSiteVerification: string;
    gaMeasurementId: string;
    ogImageUrl: string;
    pages: Partial<Record<string, { title?: string; description?: string }>>;
  };
  legal: {
    registeredName: string; // registered company name, if different
    registrationNumber: string;
    informationOfficerName: string;
    informationOfficerEmail: string;
    /** months to keep leads that never converted before they are deleted */
    leadRetentionMonths: number;
  };
  referral: {
    rewardsEnabled: boolean;
    rewardType: string; // e.g. "Account credit", "Cash", "Free month" - set by admin
    rewardDescription: string; // what a referrer receives - set by admin
  };
}

/** Booking availability, stored in the `settings` table (id `booking`). */
export interface BookingSettings {
  enabled: boolean;
  /** 0=Sunday ... 6=Saturday */
  workingDays: number[];
  /** Slot start times in 24h HH:MM */
  timeSlots: string[];
  /** How many tests can be booked in the same slot */
  capacityPerSlot: number;
  /** Earliest bookable day, counted from today */
  minDaysAhead: number;
  /** Latest bookable day, counted from today */
  maxDaysAhead: number;
  /** ISO dates (YYYY-MM-DD) that cannot be booked, e.g. public holidays */
  blockedDates: string[];
}

export interface InternetPackage {
  id?: string;
  packageName: string;
  speed: string;
  monthlyPrice: number | null;
  description: string;
  features: string[];
  active: boolean;
  sortOrder: number;
}

export interface ServiceArea {
  id?: string;
  suburb: string;
  city: string;
  slug: string; // e.g. internet-in-florida
  coverageStatus: CoverageStatus;
  availableServices: string[];
  /** Only published areas get a public SEO landing page and sitemap entry */
  published: boolean;
  seoTitle: string;
  seoDescription: string;
  localInfo: string;
  faqs: { q: string; a: string }[];
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  businessName: 'Freedom Wave',
  slogan: 'Connect Without Limits.',
  contact: { phone: '', whatsapp: '', email: '', address: '', hours: '' },
  social: { facebook: '', instagram: '', tiktok: '', x: '', linkedin: '', youtube: '' },
  content: {
    heroHeadline: 'Reliable Internet. Without Limits.',
    heroText:
      'Freedom Wave connects homes and businesses to fast, dependable internet. Check whether we cover your address and book a free WiFi signal test at your property.',
    aboutHeadline: 'Internet that works for the way you live',
    aboutText:
      'Freedom Wave is an internet service provider focused on dependable connectivity and friendly, local support.\n\nBefore you commit to anything, our team can visit your property and test the signal strength for free, so you know exactly what to expect.',
    whyChoose: [
      { title: 'Reliable connectivity', text: 'A connection you can count on for work, school, streaming and staying in touch.' },
      { title: 'Free signal testing', text: 'We test the signal at your property before installation, at no cost to you.' },
      { title: 'Local support', text: 'Talk to a real team that knows your area and responds quickly.' },
      { title: 'Options that fit', text: 'Compare our available packages and choose the one that suits your needs.' },
    ],
    services: [
      { title: 'Home internet', text: 'Stay connected for streaming, gaming, remote work and the whole family.' },
      { title: 'Business internet', text: 'Connectivity for small businesses, offices and shops.' },
      { title: 'Free WiFi testing', text: 'An on-site signal and availability test before you sign up.' },
      { title: 'Installation & support', text: 'Professional installation and help whenever you need it.' },
    ],
    testimonials: [],
    faqs: [
      { q: 'How do I know if Freedom Wave covers my area?', a: 'Use the Check Availability form with your address. Our team will confirm availability and can book a free on-site WiFi test.' },
      { q: 'Is the WiFi test really free?', a: 'Yes. The signal and availability test at your property is free and there is no obligation to sign up.' },
      { q: 'How much does the internet cost?', a: 'Our current packages and prices are listed on the Internet Packages page. If none are listed yet, contact us and we will share the options available at your address.' },
      { q: 'How does the referral programme work?', a: 'Create a free account to get your personal referral link. Share it with friends and family and track their progress in your dashboard. Any rewards only apply once a referred person is successfully installed.' },
      { q: 'What do you do with my personal information?', a: 'We only use your details to respond to your enquiry and provide our services, as explained in our Privacy Policy. Marketing messages are optional and you can opt out at any time.' },
    ],
    freeTestText:
      'Not sure what signal you will get? A Freedom Wave technician can test the signal strength and internet availability at your property completely free, with no obligation.',
  },
  seo: {
    defaultTitle: 'Freedom Wave | Reliable Internet. Without Limits.',
    defaultDescription:
      'Freedom Wave is an internet service provider. Check availability at your address, view packages and book a free WiFi signal test.',
    googleSiteVerification: '',
    gaMeasurementId: '',
    ogImageUrl: '',
    pages: {},
  },
  legal: { registeredName: '', registrationNumber: '', informationOfficerName: '', informationOfficerEmail: '', leadRetentionMonths: 24 },
  referral: { rewardsEnabled: false, rewardType: '', rewardDescription: '' },
};

export const DEFAULT_BOOKING_SETTINGS: BookingSettings = {
  enabled: true,
  workingDays: [0, 6], // weekends only (Sunday = 0, Saturday = 6); admins can change this in Settings
  timeSlots: ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'], // hourly
  capacityPerSlot: 1,
  minDaysAhead: 1,
  maxDaysAhead: 21,
  blockedDates: [],
};

/** Deep-merge stored settings over defaults so missing fields never crash the site. */
export function mergeSettings<T>(defaults: T, stored: unknown): T {
  if (stored === null || typeof stored !== 'object' || Array.isArray(stored)) return defaults;
  const out: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
  for (const [k, v] of Object.entries(stored as Record<string, unknown>)) {
    const d = (defaults as Record<string, unknown>)[k];
    if (d && typeof d === 'object' && !Array.isArray(d) && v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = mergeSettings(d, v);
    } else if (v !== undefined && v !== null) {
      out[k] = v;
    }
  }
  return out as T;
}
