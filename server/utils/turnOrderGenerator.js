exports.generate = (members, policy='fixed') => {
	if (!Array.isArray(members)) return [];
	if (policy === 'randomized') {
		const a = members.slice();
		for (let i = a.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[a[i], a[j]] = [a[j], a[i]];
		}
		return a;
	}
	return members;
};

