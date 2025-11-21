// client/src/App.js
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';

import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import GroupCreationPage from './pages/GroupCreationPage'; // Assuming this is a wizard
import GroupDetailsPage from './pages/GroupDetailsPage';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import Navbar from './components/Common/Navbar';
import Footer from './components/Common/Footer';
import LoadingSpinner from './components/Common/LoadingSpinner';

// A private route component
const PrivateRoute = ({ children, allowedRoles }) => {
    const { isAuthenticated, loading, user } = useAuth();

    if (loading) {
        return <LoadingSpinner />;
    }

    // Development toggle: if running in development and localStorage has DEV_SHOW_DASHBOARD=1,
    // allow viewing private routes without authentication. This helps during local UI work.
    try {
        if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
            const devToggle = window.localStorage.getItem('DEV_SHOW_DASHBOARD');
            if (devToggle === '1') {
                return children;
            }
        }
    } catch (e) {
        // ignore
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to="/dashboard" replace />; // Or a permission denied page
    }

    return children;
};

function App() {
    return (
        <Router>
            <AuthProvider>
                <div className="flex flex-col min-h-screen">
                    <Navbar />
                    <main className="flex-grow container mx-auto px-4 py-8">
                        <Routes>
                            <Route path="/" element={<HomePage />} />
                            <Route path="/login" element={<LoginPage />} />
                            <Route path="/signup" element={<SignupPage />} />

                            <Route
                                path="/dashboard"
                                element={
                                    <PrivateRoute>
                                        <DashboardPage />
                                    </PrivateRoute>
                                }
                            />
                            <Route
                                path="/groups/new"
                                element={
                                    <PrivateRoute allowedRoles={['admin']}>
                                        <GroupCreationPage />
                                    </PrivateRoute>
                                }
                            />
                             <Route
                                path="/groups/:id"
                                element={
                                    <PrivateRoute>
                                        <GroupDetailsPage />
                                    </PrivateRoute>
                                }
                            />
                            <Route path="*" element={<NotFoundPage />} />
                        </Routes>
                    </main>
                    <Footer />
                </div>
            </AuthProvider>
        </Router>
    );
}

export default App;