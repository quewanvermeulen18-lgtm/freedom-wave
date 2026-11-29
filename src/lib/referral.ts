import { SITE_URL } from './supabase';

export function referralUrl(code: string): string {
  return `${SITE_URL}/ref/${code}`;
}

export function referralShareMessage(link: string, businessName = 'Freedom Wave'): string {
  return `Hi! I want to share ${businessName} with you. They offer internet services and free WiFi testing. Check whether they cover your area here: ${link}`;
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function facebookShareUrl(link: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`;
}
