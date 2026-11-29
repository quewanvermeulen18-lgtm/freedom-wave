import { setGlobalOptions } from 'firebase-functions/options';
import { REGION } from './config';

setGlobalOptions({ region: REGION, maxInstances: 10 });

export { completeRegistration, updateProfile, requestAccountDeletion, cancelAccountDeletion } from './customers';
export { submitContactMessage } from './contact';
export { resolveReferralCode, submitLead, declineBooking } from './leads';
export { getAvailability, createBooking, adminUpdateBooking } from './bookings';
export {
  claimAdmin,
  adminSetAdmin,
  adminUpdateLead,
  adminDeleteLead,
  adminSetCustomerStatus,
  adminProcessDeletion,
  adminUpdateReward,
} from './admin';
export { dispatchNotification, dataRetention } from './scheduled';
export { sitemap } from './seo';
