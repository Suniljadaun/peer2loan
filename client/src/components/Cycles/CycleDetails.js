import React, { useEffect, useState } from 'react';
import axios from '../../api/axiosInstance';

export default function CycleDetails({ cycleId, onClose }) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(null);

  useEffect(() => {
    try {
      const s = localStorage.getItem('user');
      if (s) {
        const u = JSON.parse(s);
        setRole(u.role || null);
      }
    } catch (e) {}
    let mounted = true;
    const fetch = async () => {
      try {
        const res = await axios.get(`/payments/cycle/${cycleId}`);
        if (mounted) setPayments(res.data || []);
      } catch (e) {
        if (mounted) setPayments([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetch();
    return () => { mounted = false; };
  }, [cycleId]);

  const refresh = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`/payments/cycle/${cycleId}`);
      setPayments(res.data || []);
    } finally { setLoading(false); }
  };

  const approve = async (paymentId) => {
    try {
      await axios.put(`/payments/${paymentId}/approve`);
      await refresh();
    } catch (e) { console.error(e); }
  };
  const reject = async (paymentId) => {
    try {
      await axios.put(`/payments/${paymentId}/reject`);
      await refresh();
    } catch (e) { console.error(e); }
  };

  return (
    <div className="p-4 bg-white border rounded shadow-md">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-lg font-medium">Cycle details</h3>
        <button className="text-sm text-gray-600" onClick={onClose}>Close</button>
      </div>
      {loading ? (
        <div className="text-sm text-gray-500">Loading payments…</div>
      ) : (
        <div>
          {payments.length === 0 ? (
            <div className="text-sm text-gray-500">No payments yet</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-600">
                  <th className="pr-4">Member</th>
                  <th className="pr-4">Amount</th>
                  <th className="pr-4">Status</th>
                  <th className="pr-4">Proof</th>
                  <th className="pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p._id} className="border-t">
                    <td className="pr-4 py-2">{p.member_id?.name || p.member_id}</td>
                    <td className="pr-4 py-2">{p.amount}</td>
                    <td className="pr-4 py-2">{p.status}</td>
                    <td className="pr-4 py-2">{p.proof_url ? (<a href={`${process.env.REACT_APP_API_URL || 'http://localhost:5000'}${p.proof_url}`} target="_blank" rel="noreferrer">view</a>) : '-'}</td>
                    <td className="pr-4 py-2">
                      {p.status !== 'paid' && role && (role === 'admin' || role === 'organizer') && (
                        <>
                          <button className="bg-green-600 text-white px-2 py-1 mr-2 rounded" onClick={() => approve(p._id)}>Approve</button>
                          <button className="bg-red-600 text-white px-2 py-1 rounded" onClick={() => reject(p._id)}>Reject</button>
                        </>
                      )}
                      {p.status !== 'paid' && !role && <span className="text-xs text-gray-500">(login as organizer/admin to approve)</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
