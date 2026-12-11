/** Title and question of the reject window (`ActionDialog` with a reason), for one thing or several chosen together. */
export function rejectPrompt(count: number, noun = 'request') {
  const many = count > 1;
  const heading = `${noun.charAt(0).toUpperCase()}${noun.slice(1)}`;
  return {
    title: many ? `Reject ${count} ${heading}s` : `Reject ${heading}`,
    message: `Are you sure you want to reject ${many ? `these ${count} ${noun}s` : `this ${noun}`}? The employee will see your reason.`,
  };
}
