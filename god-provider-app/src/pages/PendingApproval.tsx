import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { LogOut, Clock, ShieldAlert } from 'lucide-react';

export default function PendingApproval() {
    const { signOut, user } = useAuth();
    const navigate = useNavigate();

    const handleSignOut = async () => {
        await signOut();
        navigate('/login');
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
            <div className="max-w-md w-full bg-white p-8 rounded-xl shadow-lg border border-gray-100 text-center">
                <div className="mx-auto w-16 h-16 bg-yellow-100 text-yellow-600 rounded-full flex items-center justify-center mb-6">
                    <Clock size={32} />
                </div>

                <h1 className="text-2xl font-bold text-gray-900 mb-2">Aguardando Aprovação</h1>
                <p className="text-gray-600 mb-6">
                    Olá, <strong>{user?.email}</strong>. Seu cadastro foi realizado com sucesso, mas o acesso à ferramenta requer aprovação de um administrador.
                </p>

                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 mb-8 text-left">
                    <div className="flex">
                        <ShieldAlert className="h-5 w-5 text-blue-600 mr-2 flex-shrink-0" />
                        <p className="text-sm text-blue-700">
                            Você receberá um aviso assim que seu acesso for liberado. Por favor, aguarde ou entre em contato com a liderança.
                        </p>
                    </div>
                </div>

                <button
                    onClick={handleSignOut}
                    className="flex items-center justify-center w-full px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                >
                    <LogOut size={16} className="mr-2" />
                    Sair e tentar novamente mais tarde
                </button>
            </div>
        </div>
    );
}
