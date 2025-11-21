import React, { useState } from 'react';
import axios from '../../api/axiosInstance';

export default function PaymentForm({ groupId, onSuccess }) {
  const [amount, setAmount] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!amount || isNaN(Number(amount))) return setError('Enter a valid amount');
    setLoading(true);
    try {
      if (file) {
        const fd = new FormData();
        fd.append('group_id', groupId);
        fd.append('amount', Number(amount));
        fd.append('proof', file);
        const res = await axios.post('/payments', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        setAmount(''); setFile(null);
        if (onSuccess) onSuccess(res.data);
      } else {
        const res = await axios.post('/payments', { group_id: groupId, amount: Number(amount) });
        setAmount('');
        if (onSuccess) onSuccess(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3">
      <div className="flex items-center gap-2">
        <input className="border px-2 py-1 rounded" placeholder="Amount" value={amount} onChange={e => setAmount(e.target.value)} />
        <input type="file" onChange={e => setFile(e.target.files[0] || null)} className="ml-2" />
        <button className="bg-blue-600 text-white px-3 py-1 rounded" disabled={loading}>{loading ? 'Submitting...' : 'Pay'}</button>
      </div>
      {error && <div className="text-red-600 text-sm mt-1">{error}</div>}
      <div className="text-xs text-gray-500 mt-1">Note: proof will be uploaded to the server uploads/ directory.</div>
    </form>
  );
}
