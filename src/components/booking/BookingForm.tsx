// Phase 3 placeholder: the booking interface is implemented in Phase 4.
export interface BookingResult {
  bookingId: string;
  preferredDate: string;
  preferredTime: string;
}
export function BookingForm(_props: {
  leadId: string;
  leadToken: string;
  address: { street: string; suburb: string; city: string; postalCode: string };
  onBooked: (r: BookingResult) => void;
  onCancel: () => void;
}) {
  return <p className="text-slate-600">Online booking is coming soon. Our team will contact you to arrange your free test.</p>;
}
