import type { Metadata } from 'next';
import { ContactDetails } from '@/components/ContactDetails';
import { Prose } from '@/components/Prose';

export const metadata: Metadata = { title: 'Contact us' };

export default function Contact() {
  return (
    <Prose eyebrow="Help" title="Contact us">
      <p>For orders, bulk enquiries or help with an existing order, reach us here. Please include your order reference (it starts with ERA-) if you have one.</p>
      <ContactDetails withGrievance />
    </Prose>
  );
}
