import React from 'react';

export default function GroupCard({ group }) {
	return <div className="p-2 border">{group?.name || 'Group'}</div>;
}

