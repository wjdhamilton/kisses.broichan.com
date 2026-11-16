// Runtime searches are asynchronous; an unfinished search is never a route.
// Arrays remain accepted for authored routes and small offline fixtures.
export const ROUTE_PENDING = Object.freeze({ status: 'pending' });

export function isRoutePending(result) {
  return result?.status === 'pending';
}

export function routePoints(result) {
  if (Array.isArray(result)) return result;
  return result?.status === 'found' && Array.isArray(result.route) ? result.route : null;
}
