import { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Home, Calendar, Users, LogOut, User, ClipboardList, CalendarX, Castle, UserCog, MessageCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useAuth } from '../contexts/AuthContext';
import { FEATURES } from '../config/features';

function cn(...inputs: (string | undefined | null | false)[]) {
    return twMerge(clsx(inputs));
}

export default function MainLayout() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();
    const { profile, signOut } = useAuth();

    const isPrivileged = ['admin', 'leader', 'coordinator', 'volunteer'].includes(profile?.role || '');

    const navigation = [
        { name: 'Dashboard', href: '/', icon: Home },
        ...(isPrivileged ? [
            { name: 'Eventos', href: '/events', icon: Calendar },
            { name: 'Ministérios', href: '/ministries', icon: Users },
            { name: 'Escalas', href: '/schedules', icon: ClipboardList },
            { name: 'Indisponibilidade', href: '/unavailability', icon: CalendarX },
        ] : []),
        { name: 'Torre de Oração', href: '/prayer-tower', icon: Castle },
        { name: 'Perfil', href: '/profile', icon: User },
        ...(profile?.role === 'admin' ? [
            { name: 'Gerenciar Usuários', href: '/admin/users', icon: UserCog },
            ...(FEATURES.whatsapp ? [{ name: 'Configurar WhatsApp', href: '/admin/whatsapp', icon: MessageCircle }] : [])
        ] : []),
    ];

    const handleSignOut = async () => {
        await signOut();
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Mobile Header */}
            <div className="lg:hidden bg-white shadow-sm p-4 flex items-center justify-between sticky top-0 z-40">
                <div className="flex items-center space-x-2">
                    <img
                        src="/ICONE PRETO.png"
                        alt="Logo"
                        className="h-8 w-auto"
                    />
                    <span className="font-bold text-xl text-primary-600">God Provider</span>
                </div>
                <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 rounded-md hover:bg-gray-100">
                    {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
            </div>

            <div className="flex">
                {/* Sidebar */}
                <aside
                    className={cn(
                        "fixed inset-y-0 left-0 z-50 w-64 bg-primary-600 shadow-lg transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:h-screen text-white",
                        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
                    )}
                >
                    <div className="flex flex-col h-full">
                        <div className="p-6 border-b border-primary-500">
                            <div className="flex items-center space-x-3 mb-6">
                                <img
                                    src="/ICONE PRETO.png"
                                    alt="Logo"
                                    className="h-8 w-auto brightness-0 invert"
                                />
                                <h1 className="text-xl font-bold text-white">God Provider</h1>
                            </div>
                            <div className="mt-4 flex items-center">
                                {(profile as any)?.photo_url ? (
                                    <img
                                        src={(profile as any).photo_url}
                                        alt="Avatar"
                                        className="h-10 w-10 rounded-full object-cover border-2 border-primary-400"
                                    />
                                ) : (
                                    <div className="h-10 w-10 rounded-full bg-primary-500 flex items-center justify-center text-white font-bold">
                                        {profile?.full_name?.charAt(0) || 'U'}
                                    </div>
                                )}
                                <div className="ml-3">
                                    <p className="text-sm font-medium text-white">{profile?.full_name || 'Usuário'}</p>
                                    <p className="text-xs text-primary-200 capitalize">
                                        {profile?.role === 'admin' ? 'Administrador' :
                                            profile?.role === 'leader' ? 'Líder' :
                                                profile?.role === 'coordinator' ? 'Coordenador' :
                                                    profile?.role === 'volunteer' ? 'Voluntário' : 'Membro'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <nav className="flex-1 p-4 space-y-1">
                            {navigation.map((item) => {
                                const Icon = item.icon;
                                const isActive = location.pathname === item.href;
                                return (
                                    <Link
                                        key={item.name}
                                        to={item.href}
                                        onClick={() => setIsSidebarOpen(false)}
                                        className={cn(
                                            "flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors",
                                            isActive
                                                ? "bg-primary-500 text-white"
                                                : "text-primary-100 hover:bg-primary-500 hover:text-white"
                                        )}
                                    >
                                        <Icon className="mr-3 h-5 w-5" />
                                        {item.name}
                                    </Link>
                                );
                            })}
                        </nav>

                        <div className="p-4 border-t border-primary-500">
                            <button
                                onClick={handleSignOut}
                                className="flex items-center w-full px-4 py-3 text-sm font-medium text-primary-200 rounded-lg hover:bg-primary-500 hover:text-white transition-colors"
                            >
                                <LogOut className="mr-3 h-5 w-5" />
                                Sair
                            </button>
                        </div>
                    </div>
                </aside>

                {/* Overlay */}
                {isSidebarOpen && (
                    <div
                        className="fixed inset-0 bg-black/20 z-45 lg:hidden"
                        onClick={() => setIsSidebarOpen(false)}
                    />
                )}

                {/* Main Content */}
                <main className="flex-1 p-4 lg:p-8 overflow-y-auto h-[calc(100vh-64px)] lg:h-screen">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
