import { createContext, useContext, useState, useRef, useCallback } from 'react';
import type { ReactNode } from 'react';
import { X, AlertTriangle, HelpCircle } from 'lucide-react';

interface ConfirmationOptions {
    title?: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    type?: 'danger' | 'info';
}

interface ConfirmationContextType {
    confirm: (options: ConfirmationOptions) => Promise<boolean>;
}

const ConfirmationContext = createContext<ConfirmationContextType>({
    confirm: () => Promise.resolve(false),
});

export const useConfirmation = () => useContext(ConfirmationContext);

export function ConfirmationProvider({ children }: { children: ReactNode }) {
    const [isOpen, setIsOpen] = useState(false);
    const [options, setOptions] = useState<ConfirmationOptions>({
        message: '',
        type: 'danger'
    });

    // Armazena a função resolve da Promise atual
    const resolveRef = useRef<(value: boolean) => void>(() => { });

    const confirm = useCallback((opts: ConfirmationOptions) => {
        setOptions({
            title: opts.title || 'Confirmação',
            message: opts.message,
            confirmText: opts.confirmText || 'Confirmar',
            cancelText: opts.cancelText || 'Cancelar',
            type: opts.type || 'danger'
        });
        setIsOpen(true);

        return new Promise<boolean>((resolve) => {
            resolveRef.current = resolve;
        });
    }, []);

    const handleConfirm = () => {
        setIsOpen(false);
        resolveRef.current(true);
    };

    const handleCancel = () => {
        setIsOpen(false);
        resolveRef.current(false);
    };

    const getIcon = () => {
        if (options.type === 'danger') {
            return <AlertTriangle size={48} className="text-red-500" />;
        }
        return <HelpCircle size={48} className="text-blue-500" />;
    };

    return (
        <ConfirmationContext.Provider value={{ confirm }}>
            {children}

            {isOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 relative animate-slideUp border border-gray-100">
                        {/* Close Button via X */}
                        <button
                            onClick={handleCancel}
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
                            <div className={`p-4 rounded-full ${options.type === 'danger' ? 'bg-red-50' : 'bg-blue-50'}`}>
                                {getIcon()}
                            </div>
                        </div>

                        {/* Title */}
                        <h3 className="text-xl font-bold text-center text-gray-900 mb-2">
                            {options.title}
                        </h3>

                        {/* Message */}
                        <div className="text-center mb-8">
                            <p className="text-gray-600 font-medium leading-relaxed">
                                {options.message}
                            </p>
                        </div>

                        {/* Actions */}
                        <div className="flex space-x-3">
                            <button
                                onClick={handleCancel}
                                className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
                            >
                                {options.cancelText}
                            </button>
                            <button
                                onClick={handleConfirm}
                                className={`flex-1 py-3 text-white rounded-lg font-semibold transition-colors shadow-sm ${options.type === 'danger'
                                        ? 'bg-red-600 hover:bg-red-700'
                                        : 'bg-primary-600 hover:bg-primary-700'
                                    }`}
                            >
                                {options.confirmText}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ConfirmationContext.Provider>
    );
}
