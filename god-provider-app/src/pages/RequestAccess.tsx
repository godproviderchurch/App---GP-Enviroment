import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ArrowLeft, Mail, Lock, User, Key } from 'lucide-react';

export default function RequestAccess() {
    const [formData, setFormData] = useState({
        full_name: '',
        email: '',
        password: '',
        confirmPassword: '',
        access_code: ''
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        // Validações
        if (formData.password !== formData.confirmPassword) {
            setError('As senhas não coincidem.');
            setLoading(false);
            return;
        }

        if (formData.password.length < 6) {
            setError('A senha deve ter no mínimo 6 caracteres.');
            setLoading(false);
            return;
        }

        if (!formData.access_code.trim()) {
            setError('O código de acesso é obrigatório.');
            setLoading(false);
            return;
        }

        try {
            // Validate access code first
            const { data: isValid, error: validationError } = await supabase
                .rpc('validate_access_code', { code_to_check: formData.access_code });

            if (validationError) {
                console.error('Validation error:', validationError);
                setError('Erro ao validar código de acesso.');
                setLoading(false);
                return;
            }

            if (!isValid) {
                setError('Código de acesso inválido. Verifique com a administração.');
                setLoading(false);
                return;
            }

            // If code is valid, proceed with signup (without email confirmation)
            const { data, error: signUpError } = await supabase.auth.signUp({
                email: formData.email,
                password: formData.password,
                options: {
                    data: {
                        full_name: formData.full_name
                    }
                }
            });

            if (signUpError) {
                setError(signUpError.message);
            } else if (data.user) {
                setSuccess(true);
            }
        } catch (err: any) {
            console.error('Signup error:', err);
            setError('Ocorreu um erro inesperado. Tente novamente.');
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4">
                <div className="max-w-md w-full bg-white p-8 rounded-xl shadow-lg border border-gray-100 text-center">
                    <div className="mx-auto w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-6">
                        <Mail size={32} />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">Cadastro Realizado!</h1>
                    <p className="text-gray-600 mb-6">
                        Seu cadastro foi realizado com sucesso. Seu acesso será liberado após aprovação de um administrador.
                    </p>
                    <p className="text-sm text-gray-500 mb-6">
                        Você receberá uma notificação quando seu acesso for aprovado. Caso tenha esquecido sua senha, entre em contato com a administração.
                    </p>
                    <button
                        onClick={() => navigate('/login')}
                        className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                    >
                        Voltar para Login
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4">
            <div className="text-center mb-8">
                <img
                    src="/ICONE PRETO.png"
                    alt="God Provider Logo"
                    className="h-24 mx-auto mb-4"
                />
                <h1 className="text-4xl font-bold text-primary-600">
                    God Provider Enviroment
                </h1>
            </div>

            <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-xl shadow-lg border border-gray-100">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-gray-900">Solicitar Acesso</h2>
                    <p className="mt-2 text-sm text-gray-600">
                        Preencha os dados abaixo para criar sua conta
                    </p>
                </div>

                <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
                    {error && (
                        <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm border border-red-100">
                            {error}
                        </div>
                    )}

                    <div className="space-y-4">
                        <div>
                            <label htmlFor="full_name" className="block text-sm font-medium text-gray-700 mb-1">
                                Nome Completo
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <User size={18} className="text-gray-400" />
                                </div>
                                <input
                                    id="full_name"
                                    name="full_name"
                                    type="text"
                                    required
                                    value={formData.full_name}
                                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                                    className="appearance-none block w-full pl-10 pr-3 py-2 border border-secondary rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                                    placeholder="Seu nome completo"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                                E-mail
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Mail size={18} className="text-gray-400" />
                                </div>
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="appearance-none block w-full pl-10 pr-3 py-2 border border-secondary rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                                    placeholder="seu@email.com"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                                Senha
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Lock size={18} className="text-gray-400" />
                                </div>
                                <input
                                    id="password"
                                    name="password"
                                    type="password"
                                    autoComplete="new-password"
                                    required
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="appearance-none block w-full pl-10 pr-3 py-2 border border-secondary rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-1">
                                Confirmar Senha
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Lock size={18} className="text-gray-400" />
                                </div>
                                <input
                                    id="confirmPassword"
                                    name="confirmPassword"
                                    type="password"
                                    autoComplete="new-password"
                                    required
                                    value={formData.confirmPassword}
                                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                                    className="appearance-none block w-full pl-10 pr-3 py-2 border border-secondary rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="access_code" className="block text-sm font-medium text-gray-700 mb-1">
                                Código de Acesso
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Key size={18} className="text-gray-400" />
                                </div>
                                <input
                                    id="access_code"
                                    name="access_code"
                                    type="text"
                                    required
                                    value={formData.access_code}
                                    onChange={(e) => setFormData({ ...formData, access_code: e.target.value.toUpperCase() })}
                                    className="appearance-none block w-full pl-10 pr-3 py-2 border border-secondary rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm uppercase"
                                    placeholder="Digite o código fornecido"
                                />
                            </div>
                            <p className="mt-1 text-xs text-gray-500">
                                Solicite o código com a liderança da igreja
                            </p>
                        </div>
                    </div>

                    <div>
                        <button
                            type="submit"
                            disabled={loading}
                            className="group relative w-full flex justify-center py-2.5 px-4 border border-transparent text-sm font-bold rounded-md text-white bg-accent hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent disabled:opacity-50 transition-colors shadow-sm"
                        >
                            {loading ? 'Processando...' : 'Solicitar Acesso'}
                        </button>
                    </div>
                </form>

                <div className="text-center">
                    <button
                        onClick={() => navigate('/login')}
                        className="flex items-center justify-center w-full text-sm font-medium text-primary-600 hover:text-primary-500 transition-colors"
                    >
                        <ArrowLeft size={16} className="mr-2" />
                        Voltar para Login
                    </button>
                </div>
            </div>
        </div>
    );
}
