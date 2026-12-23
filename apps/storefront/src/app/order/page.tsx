import type { Metadata } from 'next';
import { OrderNowForm } from './OrderNowForm';

export const metadata: Metadata = { title: 'Order now' };

export default function OrderPage() {
  return (
    <div className="container-x py-12">
      <OrderNowForm />
    </div>
  );
}
