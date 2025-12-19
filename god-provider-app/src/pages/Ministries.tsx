import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Ministry } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Users, ChevronRight, X, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';

export default function Ministries() {
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const [ministries, setMinistries] = useState<Ministry[]>([]);
    const [loading, setLoading] = useState(true);
    const { isAdmin, user } = useAuth();
    const [showModal, setShowModal] = useState(false);

    // Form states
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [color, setColor] = useState('#6366f1');

    useEffect(() => {
        if (user) {
            fetchMinistries();
        }
    }, [user, isAdmin]);

    const fetchMinistries = async () => {
        try {
            let data: Ministry[] = [];

            if (isAdmin) {
                const response = await supabase
                    .from('ministries')
                    .select('*')
                    .eq('active', true)
                    .order('name');

                if (response.error) throw response.error;
                data = response.data || [];
            } else if (user) {
                // Para não admins, busque apenas os ministérios onde o usuário é membro
                const { data: memberData, error: memberError } = await supabase
                    .from('ministry_members')
                    .select('ministry_id')
                    .eq('user_id', user.id);

                if (memberError) throw memberError;

                const ministryIds = memberData?.map(m => m.ministry_id) || [];

                if (ministryIds.length > 0) {
                    const response = await supabase
                        .from('ministries')
                        .select('*')
                        .in('id', ministryIds)
                        .eq('active', true)
                        .order('name');

                    if (response.error) throw response.error;
                    data = response.data || [];
                }
            }

            setMinistries(data);
        } catch (error) {
            console.error('Error fetching ministries:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteMinistry = async (e: React.MouseEvent, id: string, ministryName: string) => {
        e.preventDefault();
        e.stopPropagation();

        if (!await confirm({
            title: 'Excluir Ministério',
            message: `Tem certeza que deseja excluir o ministério "${ministryName}"? Membros e escalas associados podem ser afetados.`,
            confirmText: 'Excluir',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;

        try {
            const { error } = await supabase
                .from('ministries')
                .update({ active: false })
                .eq('id', id);

            if (error) throw error;

            showNotification('Ministério excluído com sucesso');
            fetchMinistries();
        } catch (error) {
            console.error('Error deleting ministry:', error);
            showNotification('Erro ao excluir ministério', 'error');
        }
    };

    const handleCreateMinistry = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const { error } = await supabase.from('ministries').insert([
                {
                    name,
                    description,
                    color
                },
            ]);

            if (error) throw error;

            setShowModal(false);
            fetchMinistries();
            setName('');
            setDescription('');
            setColor('#6366f1');
        } catch (error) {
            showNotification('Erro ao criar ministério', 'error');
            console.error(error);
        }
    };

    if (loading) return <div className="p-4">Carregando ministérios...</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-gray-900">Ministérios</h1>
                {isAdmin && (
                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                    >
                        <Plus size={20} className="mr-2" />
                        Novo Ministério
                    </button>
                )}
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {ministries.map((ministry) => (
                    <Link
                        key={ministry.id}
                        to={`/ministries/${ministry.id}`}
                        className="block bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow group"
                    >
                        <div className="flex justify-between items-start">
                            <div
                                className="p-3 rounded-lg mb-4 transition-colors"
                                style={{
                                    backgroundColor: `${ministry.color || '#6366f1'}20`,
                                    color: ministry.color || '#6366f1'
                                }}
                            >
                                <Users size={24} />
                            </div>
                            <div className="flex items-center space-x-2">
                                {isAdmin && (
                                    <button
                                        onClick={(e) => handleDeleteMinistry(e, ministry.id, ministry.name)}
                                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Excluir Ministério"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                )}
                                <ChevronRight size={20} className="text-gray-400 group-hover:text-primary-600 transition-colors" />
                            </div>
                        </div>

                        <h3 className="text-lg font-bold text-gray-900 mb-2">{ministry.name}</h3>
                        <p className="text-sm text-gray-600 line-clamp-2">{ministry.description || 'Sem descrição'}</p>
                    </Link>
                ))}
            </div>

            {/* Create Ministry Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Novo Ministério</h2>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>
                        <form onSubmit={handleCreateMinistry} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Nome</label>
                                <input
                                    type="text"
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                    placeholder="Ex: Louvor, Infantil, Recepção"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Cor do Card</label>
                                <div className="flex items-center space-x-2 mt-1">
                                    <input
                                        type="color"
                                        className="h-10 w-10 rounded border border-gray-300 cursor-pointer"
                                        value={color}
                                        onChange={e => setColor(e.target.value)}
                                    />
                                    <input
                                        type="text"
                                        className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                        value={color}
                                        onChange={e => setColor(e.target.value)}
                                        placeholder="#6366f1"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Descrição</label>
                                <textarea
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    rows={3}
                                    value={description}
                                    onChange={e => setDescription(e.target.value)}
                                    placeholder="Breve descrição do ministério..."
                                />
                            </div>

                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                                >
                                    Criar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
