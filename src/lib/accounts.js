import { STORAGE_KEY } from "../config";

/** The guest account: no sign-in, keeps the app's original storage so older data stays put. */
export const GUEST = { id: "guest", name: "Guest", email: null, guest: true };

/** Where a user's paper account is saved in localStorage. */
export const accountStorageKey = (user) => (user.guest ? STORAGE_KEY : `${STORAGE_KEY}-${user.id}`);
