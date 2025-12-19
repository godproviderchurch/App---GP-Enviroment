import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Seed() {
    const [status, setStatus] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);

    const users = [
        { email: 'admin@godprovider.com', password: 'password123', name: 'Admin User', role: 'admin' },
        { email: 'ycaropablo.design@gmail.com', password: 'password123', name: 'Ycaro Admin', role: 'admin' },
        { email: 'leader@godprovider.com', password: 'password123', name: 'Leader User', role: 'leader' },
        { email: 'volunteer@godprovider.com', password: 'password123', name: 'Volunteer User', role: 'volunteer' },
        { email: 'member@godprovider.com', password: 'password123', name: 'Member User', role: 'member' },
    ];

    const runSeed = async () => {
        setLoading(true);
        setStatus(['Iniciando criação...']);
        const newStatus: string[] = [];

        for (const user of users) {
            try {
                // Tenta criar o usuário
                const { data, error } = await supabase.auth.signUp({
                    email: user.email,
                    password: user.password,
                    options: {
                        data: {
                            full_name: user.name,
                            role: user.role,
                        },
                    },
                });

                if (error) {
                    console.error(error);
                    newStatus.push(`❌ Erro em ${user.name}: ${error.message}`);
                } else if (data.user) {
                    if (data.session) {
                        newStatus.push(`✅ ${user.name} criado com sucesso!`);
                    } else {
                        newStatus.push(`⚠️ ${user.name} criado, mas requer confirmação de email.`);
                    }
                }
            } catch (e: any) {
                newStatus.push(`❌ Erro crítico: ${e.message}`);
            }
        }

        setStatus(newStatus);
        setLoading(false);
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4">
            <div className="max-w-2xl w-full bg-white p-8 rounded-xl shadow-lg">
                <h1 className="text-2xl font-bold mb-4 text-center">Configuração Inicial</h1>

                <div className="bg-blue-50 p-4 rounded-md mb-6 text-sm text-blue-800 space-y-2">
                    <p className="font-bold">Antes de clicar no botão abaixo:</p>
                    <ol className="list-decimal list-inside space-y-1">
                        <li>Vá no <strong>Supabase &gt; SQL Editor</strong>.</li>
                        <li>Copie e rode o conteúdo do arquivo <code>RESET_DB.sql</code> (está na pasta do projeto).</li>
                        <li>Vá no <strong>Supabase &gt; Authentication &gt; Providers &gt; Email</strong>.</li>
                        <li>Desmarque a opção <strong>"Confirm email"</strong> (Isso é essencial para testes).</li>
                    </ol>
                </div>

                <button
                    onClick={runSeed}
                    disabled={loading}
                    className="w-full py-3 px-4 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 font-medium"
                >
                    {loading ? 'Criando Usuários...' : 'Criar Usuários de Teste'}
                </button>

                <div className="mt-6 space-y-2 bg-gray-50 p-4 rounded-md min-h-[100px]">
                    {status.length === 0 && <p className="text-gray-400 text-center">O status aparecerá aqui...</p>}
                    {status.map((msg, i) => (
                        <div key={i} className={`text-sm border-b pb-1 ${msg.includes('❌') ? 'text-red-600' : msg.includes('⚠️') ? 'text-yellow-600' : 'text-green-600'}`}>
                            {msg}
                        </div>
                    ))}
                </div>

                <div className="mt-6 pt-4 border-t text-center">
                    <a href="/login" className="text-primary-600 hover:underline">Voltar para Login</a>
                </div>
            </div>
        </div>
    );
}
