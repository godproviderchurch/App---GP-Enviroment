
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useNotification } from '../contexts/NotificationContext';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const navigate = useNavigate();
    const { showNotification } = useNotification();

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const { error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (error) {
                setError(error.message);
            } else {
                navigate('/');
            }
        } catch (err: any) {
            setError('Ocorreu um erro inesperado.');
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = (e: React.MouseEvent) => {
        e.preventDefault();
        showNotification('Para redefinir sua senha, entre em contato com seu Líder ou Administrador.', 'info');
    };

    return (
        <div className="h-screen w-full flex items-center justify-center bg-background px-4 overflow-hidden">
            {/* Card Container - Maior e mais largo */}
            <div
                className="w-full max-w-[480px] bg-white rounded-2xl shadow-xl flex flex-col p-8 md:p-12 md:min-h-[500px]"
            >
                {/* Header (Logo + Título) - Levemente maior */}
                <div className="flex items-center justify-center space-x-5 mb-8">
                    <img
                        src="/ICONE PRETO.png"
                        alt="Logo"
                        className="h-12 w-auto"
                    />
                    <h1 className="text-xl md:text-2xl font-bold text-primary-600 leading-tight text-left">
                        God Provider<br />Environment
                    </h1>
                </div>

                {/* Google Button - Mais alto e fonte maior */}
                <button
                    onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/` } })}
                    className="w-full flex items-center justify-center px-4 py-3 border border-gray-200 shadow-sm text-base font-medium rounded-xl text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                >
                    <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="h-5 w-5 mr-3" alt="Google" />
                    Entrar com Google
                </button>

                {/* Divider - Mais espaçamento vertical */}
                <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-gray-200" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase tracking-wider font-semibold">
                        <span className="px-3 bg-white text-gray-400">ou</span>
                    </div>
                </div>

                {/* Form - Inputs maiores */}
                <form className="space-y-5" onSubmit={handleLogin}>
                    {error && (
                        <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm text-center border border-red-100 font-medium">
                            {error}
                        </div>
                    )}

                    <div className="space-y-4">
                        <div>
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="block w-full px-4 py-3.5 border border-gray-300 rounded-xl placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500 text-base shadow-sm transition-all"
                                placeholder="Seu email"
                            />
                        </div>
                        <div className="relative">
                            <input
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="block w-full px-4 py-3.5 border border-gray-300 rounded-xl placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500 text-base shadow-sm transition-all"
                                placeholder="Sua senha"
                            />
                            <button
                                onClick={handleForgotPassword}
                                className="absolute right-4 top-4 text-xs font-semibold text-gray-400 hover:text-primary-600 transition-colors uppercase cursor-pointer bg-transparent border-0"
                                type="button"
                            >
                                ESQUECEU?
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 px-4 border border-transparent text-base font-bold rounded-xl text-white bg-accent hover:bg-accent-hover focus:outline-none focus:ring-4 focus:ring-accent/20 disabled:opacity-50 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 mt-2"
                    >
                        {loading ? 'Entrando...' : 'Acessar Conta'}
                    </button>
                </form>

                {/* Footer Link - Mais espaçamento */}
                <div className="mt-8 pt-4 border-t border-gray-50 text-center">
                    <p className="text-gray-500 text-sm">
                        Ainda não tem acesso?{' '}
                        <a href="/request-access" className="font-bold text-primary-600 hover:text-primary-700 transition-colors hover:underline">
                            Solicitar aqui
                        </a>
                    </p>
                </div>
            </div>
        </div>
    );
}
