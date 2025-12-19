import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

type NotificationType = 'success' | 'error' | 'info';

interface Notification {
    id: string;
    message: string;
    type: NotificationType;
}

interface NotificationContextType {
    showNotification: (message: string, type?: NotificationType) => void;
}

const NotificationContext = createContext<NotificationContextType>({
    showNotification: () => { },
});

export const useNotification = () => useContext(NotificationContext);

export function NotificationProvider({ children }: { children: ReactNode }) {
    const [notification, setNotification] = useState<Notification | null>(null);

    const showNotification = (message: string, type: NotificationType = 'success') => {
        const id = Math.random().toString(36).substr(2, 9);
        setNotification({ id, message, type });

        // Auto-hide after 4 seconds
        setTimeout(() => {
            setNotification(null);
        }, 4000);
    };

    const hideNotification = () => {
        setNotification(null);
    };

    const getIcon = () => {
        switch (notification?.type) {
            case 'success':
                return <CheckCircle size={32} className="text-green-600" />;
            case 'error':
                return <AlertCircle size={32} className="text-red-600" />;
            case 'info':
                return <Info size={32} className="text-blue-600" />;
            default:
                return <CheckCircle size={32} className="text-green-600" />;
        }
    };

    const getBgColor = () => {
        switch (notification?.type) {
            case 'success':
                return 'bg-green-50 border-green-200';
            case 'error':
                return 'bg-red-50 border-red-200';
            case 'info':
                return 'bg-blue-50 border-blue-200';
            default:
                return 'bg-green-50 border-green-200';
        }
    };

    return (
        <NotificationContext.Provider value={{ showNotification }}>
            {children}

            {/* Notification Modal */}
            {notification && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 relative animate-slideUp">
                        {/* Close Button */}
                        <button
                            onClick={hideNotification}
                            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
                        >
                            <X size={20} />
                        </button>

                        {/* Logo */}
                        <div className="flex justify-center mb-6">
                            <img
                                src="/ICONE PRETO.png"
                                alt="God Provider Logo"
                                className="h-16 w-16"
                            />
                        </div>

                        {/* Icon */}
                        <div className="flex justify-center mb-4">
                            {getIcon()}
                        </div>

                        {/* Message */}
                        <div className={`text-center p-4 rounded-lg ${getBgColor()} border`}>
                            <p className="text-gray-800 font-medium leading-relaxed">
                                {notification.message}
                            </p>
                        </div>

                        {/* OK Button */}
                        <button
                            onClick={hideNotification}
                            className="mt-6 w-full py-3 bg-primary-600 text-white rounded-lg font-semibold hover:bg-primary-700 transition-colors shadow-sm"
                        >
                            OK
                        </button>
                    </div>
                </div>
            )}

            <style>{`
                @keyframes fadeIn {
                    from {
                        opacity: 0;
                    }
                    to {
                        opacity: 1;
                    }
                }

                @keyframes slideUp {
                    from {
                        transform: translateY(20px);
                        opacity: 0;
                    }
                    to {
                        transform: translateY(0);
                        opacity: 1;
                    }
                }

                .animate-fadeIn {
                    animation: fadeIn 0.2s ease-out;
                }

                .animate-slideUp {
                    animation: slideUp 0.3s ease-out;
                }
            `}</style>
        </NotificationContext.Provider>
    );
}
