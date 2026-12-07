export function createDashboardRedirectUrl(role, token, user, urls) {
  const baseUrl = (role === 'entrepreneur' ? urls.entrepreneur : urls.customer).replace(/\/+$/, '');
  const handoff = new URLSearchParams({ session: token, user: JSON.stringify(user) });
  return `${baseUrl}/#${handoff.toString()}`;
}
