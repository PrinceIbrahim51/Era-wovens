import 'server-only';

/**
 * Public business contact details, from Vercel environment variables:
 *   OWNER_EMAIL             also where order emails go
 *   OWNER_WHATSAPP_NUMBER   also where WhatsApp orders go (country code + number, digits only)
 *   BUSINESS_ADDRESS        optional postal address shown on Contact and legal pages
 *   GRIEVANCE_OFFICER       optional name of the grievance officer (Consumer Protection (E-Commerce) Rules, 2020)
 */
export function businessContact() {
  const wa = (process.env.OWNER_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
  const whatsapp = /^\d{10,15}$/.test(wa) ? wa : null;
  const email = process.env.OWNER_EMAIL?.trim();
  return {
    name: 'Era Wovens',
    email: email && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? email : null,
    whatsapp,
    whatsappDisplay: whatsapp ? `+${whatsapp.slice(0, whatsapp.length - 10)} ${whatsapp.slice(-10, -5)} ${whatsapp.slice(-5)}` : null,
    address: process.env.BUSINESS_ADDRESS?.trim() || null,
    grievanceOfficer: process.env.GRIEVANCE_OFFICER?.trim() || null,
  };
}
