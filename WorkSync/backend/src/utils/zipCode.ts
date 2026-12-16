/** A zip / postal code is digits only, 4 to 10 of them (a US ZIP has 5, an Indian PIN 6); letters and symbols are refused everywhere a zip is saved. */
export const ZIP_PATTERN = /^\d{4,10}$/;
export const ZIP_MESSAGE = 'Enter the zip code using digits only (4 to 10 digits)';
