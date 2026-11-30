import { useId } from 'react';

/** Unique, stable id per field instance (two forms can both have a field called "email"). */
export const useFieldId = (name: string) => `${name}-${useId().replace(/:/g, '')}`;
