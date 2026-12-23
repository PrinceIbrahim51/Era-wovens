import { businessContact } from '@/lib/contact';

/** Contact lines for Contact and policy pages; shows only the details that are configured. */
export function ContactDetails({ withGrievance = false }: { withGrievance?: boolean }) {
  const c = businessContact();
  const any = c.email || c.whatsapp || c.address;
  return (
    <ul>
      {withGrievance && c.grievanceOfficer && <li>Grievance officer: {c.grievanceOfficer}</li>}
      {c.whatsapp && <li>WhatsApp: <a href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noopener noreferrer">{c.whatsappDisplay}</a></li>}
      {c.email && <li>Email: <a href={`mailto:${c.email}`}>{c.email}</a></li>}
      {c.address && <li>Address: {c.address}</li>}
      {!any && <li>Reply on the WhatsApp chat or email thread of your order, and we’ll get back to you.</li>}
    </ul>
  );
}
