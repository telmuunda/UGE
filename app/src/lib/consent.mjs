export function revokeConsent(removePreviousChoice, saveRejection, clearPreferences) {
  const errors = [];
  for (const action of [removePreviousChoice, saveRejection, clearPreferences]) {
    try { action(); }
    catch (error) { errors.push(error); }
  }
  if (errors.length) throw new AggregateError(errors, 'Cookie consent revocation did not complete cleanly.');
}
