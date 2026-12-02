import appLogo from '@/assets/images/logo.svg';

/** Product name shown in the UI (login heading, browser tab, logo alt text). Change it here only. */
export const APP_NAME = 'Horilla HR';

/** Product logo. To rebrand, replace the file or point this to another image. */
export const APP_LOGO: string = appLogo;

export const PAGE_SIZES = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 20;
export const SEARCH_DEBOUNCE_MS = 300;
