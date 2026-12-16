import { Fragment, isValidElement, type ReactNode } from 'react';
import { RowActionSpacer } from './RowActionButton';

/** Whether what a row's actions render is nothing at all: no node, only `false` / `null` from unmet conditions, or only the alignment spacers. */
export function isEmptyActions(node: ReactNode): boolean {
  if (node === null || node === undefined || typeof node === 'boolean' || node === '') return true;
  if (Array.isArray(node)) return node.every(isEmptyActions);
  if (!isValidElement<{ children?: ReactNode }>(node)) return false;
  if (node.type === Fragment) return isEmptyActions(node.props.children);
  return node.type === RowActionSpacer;
}

/**
 * Whether no row of the list has any action to show (so the Actions column would be an empty strip). Only a list that has rows can be called empty;
 * a component that renders its own buttons counts as "has actions", so the column is only ever hidden when it is certain to be empty.
 */
export const rowActionsEmpty = <T,>(rows: T[], rowActions: ((row: T) => ReactNode) | undefined): boolean => !rowActions || (rows.length > 0 && rows.every((row) => isEmptyActions(rowActions(row))));
