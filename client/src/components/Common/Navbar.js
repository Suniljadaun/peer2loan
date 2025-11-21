import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function Navbar() {
    const { user, logout } = useAuth();
    return (
        <nav className="bg-gray-800 text-white p-4">
            <div className="container mx-auto flex justify-between">
                <div><Link to="/" className="font-bold">Peer2Loan</Link></div>
                <div>
                    {user ? (
                        <>
                            <span className="mr-4">{user.email}</span>
                            <button onClick={logout} className="bg-red-600 px-2 py-1 rounded">Logout</button>
                        </>
                    ) : (
                        <>
                            <Link to="/login" className="bg-blue-600 px-2 py-1 rounded mr-2">Login</Link>
                            <Link to="/signup" className="bg-green-600 px-2 py-1 rounded">Sign up</Link>
                        </>
                    )}
                </div>
            </div>
        </nav>
    );
}
