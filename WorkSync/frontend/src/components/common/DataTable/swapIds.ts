/** Dropping a dragged row on another swaps the two places; every other row keeps its place (a "move" would shift all the rows between them). */
export function swapIds<Id>(ids: Id[], from: number, to: number): Id[] {
  const swapped = [...ids];
  [swapped[from], swapped[to]] = [swapped[to] as Id, swapped[from] as Id];
  return swapped;
}
