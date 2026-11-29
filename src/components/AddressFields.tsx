import { TextField } from './ui/Field';
import type { FieldErrors } from '../../shared/validation';
import type { Address } from '../../shared/domain';

export function AddressFields({
  value,
  onChange,
  errors,
}: {
  value: Address;
  onChange: (patch: Partial<Address>) => void;
  errors: FieldErrors;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField className="sm:col-span-2" label="Street address" required autoComplete="street-address" value={value.street} onChange={(e) => onChange({ street: e.target.value })} error={errors.street} placeholder="e.g. 12 Main Road" />
      <TextField label="Suburb" required autoComplete="address-level3" value={value.suburb} onChange={(e) => onChange({ suburb: e.target.value })} error={errors.suburb} />
      <TextField label="City / town" required autoComplete="address-level2" value={value.city} onChange={(e) => onChange({ city: e.target.value })} error={errors.city} />
      <TextField label="Postal code" required autoComplete="postal-code" inputMode="numeric" maxLength={4} value={value.postalCode} onChange={(e) => onChange({ postalCode: e.target.value.replace(/\D/g, '') })} error={errors.postalCode} />
    </div>
  );
}
