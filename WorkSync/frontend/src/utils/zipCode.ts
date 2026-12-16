/** A zip / postal code is digits only, 4 to 10 of them (a US ZIP has 5, an Indian PIN 6): the same rule as the server's `utils/zipCode.ts`. */
export const ZIP_PATTERN = /^\d{4,10}$/;
export const ZIP_MESSAGE = 'Enter the zip code using digits only (4 to 10 digits)';
export const ZIP_MAX_LENGTH = 10;

/** What a person typed or pasted, with everything but digits taken out ("560 001" becomes "560001"). */
export const digitsOnly = (text: string) => text.replace(/\D/g, '');
