/** matches the app's folder name */
export const ROUTE = '/playlist-tags';

/** queries are kept in the path, so they survive navigating away and back */
export function getRouteQuery(pathname: string): string | undefined {
	if (pathname !== ROUTE && !pathname.startsWith(`${ROUTE}/`)) return undefined;

	const query = pathname.slice(ROUTE.length + 1);
	try {
		return decodeURIComponent(query);
	} catch {
		// v1 didn't encode queries
		return query;
	}
}

export function getQueryRoute(query: string): string {
	return query ? `${ROUTE}/${encodeURIComponent(query)}` : ROUTE;
}
