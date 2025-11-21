import React, { useEffect, useState } from 'react';
import axios from '../api/axiosInstance';
import PaymentForm from '../components/Payments/PaymentForm';
import CycleDetails from '../components/Cycles/CycleDetails';

export default function DashboardPage() {
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [openCycle, setOpenCycle] = useState(null);

    useEffect(() => {
        const fetchGroups = async () => {
            try {
                const res = await axios.get('/groups');
                setGroups(res.data || []);
            } catch (err) {
                setError(err.response?.data?.message || err.message);
            } finally {
                setLoading(false);
            }
        };
        fetchGroups();
    }, []);

    const startGroup = async (groupId) => {
        try {
            await axios.post(`/groups/${groupId}/start`);
            // update group in list by fetching fresh data for that group
            const updated = await axios.get(`/groups/${groupId}`);
            setGroups((prev) => prev.map(g => g._id === groupId ? updated.data : g));
            alert('Group started successfully');
        } catch (err) {
            alert('Failed to start group: ' + (err.response?.data?.message || err.message));
        }
    };

    if (loading) return <div>Loading...</div>;
    if (error) return <div className="text-red-600">Error: {error}</div>;

    return (
        <div>
            <h1 className="text-2xl font-bold mb-4">Dashboard</h1>
            <div className="grid gap-4">
                {groups.length === 0 && <div>No groups yet</div>}
                {groups.map(group => (
                    <div key={group._id} className="p-4 border rounded">
                        <div className="flex justify-between items-center">
                            <div>
                                <h2 className="font-semibold">{group.name}</h2>
                                <div className="text-sm text-gray-600">Members: {group.num_members} • Status: {group.status}</div>
                                        {group.turn_order && group.turn_order.length > 0 && (
                                            <div className="text-sm text-gray-700 mt-2">Turn order: {group.turn_order.map(t => t.name || t).join(' → ')}</div>
                                        )}
                            </div>
                            <div>
                                {group.status !== 'active' ? (
                                    <button className="bg-green-600 text-white px-3 py-1 rounded" onClick={() => startGroup(group._id)}>Start group</button>
                                ) : (
                                    <span className="px-3 py-1 rounded bg-gray-200 text-gray-800">Active</span>
                                )}
                            </div>
                        </div>
                        {/* Cycles table (summary) */}
                        {group._id && (
                            <div className="mt-3">
                                <h3 className="font-medium">Upcoming cycles</h3>
                                <CyclesTable groupId={group._id} onRowClick={(c) => setOpenCycle(c)} />
                                <PaymentForm groupId={group._id} onSuccess={() => alert('Payment recorded (dev)')} />
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {openCycle && (
                <div className="fixed inset-0 flex items-start justify-center p-8">
                    <div className="bg-black/50 absolute inset-0" onClick={() => setOpenCycle(null)} />
                    <div className="relative z-10 w-full max-w-3xl">
                        <CycleDetails cycleId={openCycle._id || openCycle} onClose={() => setOpenCycle(null)} />
                    </div>
                </div>
            )}
        </div>
    );
}

function CyclesTable({ groupId, onRowClick }) {
    const [cycles, setCycles] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;
        const fetchCycles = async () => {
            try {
                const res = await axios.get(`/cycles/group/${groupId}`);
                if (mounted) setCycles(res.data || []);
            } catch (e) {
                if (mounted) setCycles([]);
            } finally {
                if (mounted) setLoading(false);
            }
        };
        fetchCycles();
        return () => { mounted = false; };
    }, [groupId]);

    if (loading) return <div className="text-sm text-gray-500">Loading cycles…</div>;
    if (!cycles || cycles.length === 0) return <div className="text-sm text-gray-500">No cycles</div>;

    return (
        <div className="overflow-x-auto mt-2">
            <table className="w-full text-sm">
                <thead>
                    <tr className="text-left text-gray-600">
                        <th className="pr-4">Month</th>
                        <th className="pr-4">Status</th>
                        <th className="pr-4">Payout Recipient</th>
                        <th className="pr-4">Pot</th>
                    </tr>
                </thead>
                <tbody>
                    {cycles.map(c => (
                        <tr key={c._id} className="border-t hover:bg-gray-50 cursor-pointer" onClick={() => onRowClick && onRowClick(c)}>
                            <td className="pr-4 py-2">{c.month}</td>
                            <td className="pr-4 py-2">{c.status}</td>
                            <td className="pr-4 py-2">{c.payout_recipient || '-'}</td>
                            <td className="pr-4 py-2">{c.pot_total ?? 0}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
