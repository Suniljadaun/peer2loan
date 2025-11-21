import { useState, useEffect } from 'react';
import axiosInstance from '../api/axiosInstance';

export default function useGroupData() {
	const [groups, setGroups] = useState([]);
	useEffect(() => {
		let mounted = true;
		axiosInstance.get('/groups').then(r => mounted && setGroups(r.data)).catch(() => {});
		return () => { mounted = false; };
	}, []);
	return { groups };
}

