export function getToken() {
	try {
		const u = JSON.parse(localStorage.getItem('user') || 'null');
		return u?.token || null;
	} catch (e) {
		return null;
	}
}

