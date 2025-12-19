import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { UserUnavailability } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Calendar as CalendarIcon, Plus, Trash2, X } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';
import { whatsappService } from '../modules/whatsapp';

export default function Unavailability() {
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const [unavailabilities, setUnavailabilities] = useState<UserUnavailability[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const { user, isAdmin, isLeader, profile } = useAuth();

    const [formData, setFormData] = useState({
        start_date: '',
        end_date: '',
        reason: ''
    });

    useEffect(() => {
        if (user) {
            fetchUnavailabilities();
        }
    }, [user, isAdmin, isLeader]);

    const fetchUnavailabilities = async () => {
        try {
            let query = supabase
                .from('user_unavailability')
                .select(`
                    *,
                    user:users(full_name, email)
                `)
                .order('start_date', { ascending: false });

            // Se não for admin/líder, vê apenas as suas
            if (!isAdmin && !isLeader) {
                query = query.eq('user_id', user?.id);
            }

            const { data, error } = await query;

            if (error) throw error;
            setUnavailabilities(data || []);
        } catch (error) {
            console.error('Error fetching unavailabilities:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.start_date || !formData.end_date) {
            showNotification('Preencha as datas', 'error');
            return;
        }

        if (new Date(formData.end_date) < new Date(formData.start_date)) {
            showNotification('A data final não pode ser anterior à data inicial', 'error');
            return;
        }

        try {
            const { error } = await supabase
                .from('user_unavailability')
                .insert([{
                    user_id: user?.id,
                    start_date: formData.start_date,
                    end_date: formData.end_date,
                    reason: formData.reason || null
                }]);

            if (error) throw error;

            // Notify Leaders
            try {
                const { data: leaders } = await supabase
                    .from('users')
                    .select('phone')
                    .in('role', ['admin', 'leader', 'coordinator'])
                    .not('phone', 'is', null);

                if (leaders) {
                    const userName = (profile as any)?.full_name || 'Um voluntário';
                    const startFmt = format(new Date(formData.start_date + 'T12:00:00'), 'dd/MM', { locale: ptBR });
                    const endFmt = format(new Date(formData.end_date + 'T12:00:00'), 'dd/MM', { locale: ptBR });

                    // Parallel send
                    leaders.forEach(leader => {
                        if (leader.phone) {
                            whatsappService.sendNotification('unavailability_notice', leader.phone, {
                                user: userName,
                                start: startFmt,
                                end: endFmt,
                                reason: formData.reason || 'Sem motivo'
                            }).catch(console.error);
                        }
                    });
                }
            } catch (err) {
                console.error('Error sending notifications', err);
            }

            setShowModal(false);
            setFormData({ start_date: '', end_date: '', reason: '' });
            fetchUnavailabilities();
        } catch (error: any) {
            console.error('Error saving unavailability:', error);
            showNotification(`Erro ao salvar indisponibilidade: ${error.message || 'Erro desconhecido'}`);
        }
    };

    const handleDelete = async (id: string) => {
        if (!await confirm({
            title: 'Remover Indisponibilidade',
            message: 'Tem certeza que deseja remover esta indisponibilidade?',
            confirmText: 'Sim, Remover',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;

        try {
            const { error } = await supabase
                .from('user_unavailability')
                .delete()
                .eq('id', id);

            if (error) throw error;
            fetchUnavailabilities();
        } catch (error: any) {
            console.error('Error deleting unavailability:', error);
            showNotification(`Erro ao remover indisponibilidade: ${error.message || 'Erro desconhecido'}`, 'error');
        }
    };

    if (loading) return <div className="p-4">Carregando...</div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">
                        {(isAdmin || isLeader) ? 'Indisponibilidades da Equipe' : 'Minhas Indisponibilidades'}
                    </h1>
                    <p className="text-gray-600 mt-1">
                        {(isAdmin || isLeader) ? 'Visualize quem não poderá ser escalado' : 'Marque os dias em que você não poderá ser escalado'}
                    </p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="flex items-center justify-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 w-full md:w-auto"
                >
                    <Plus size={20} className="mr-2" />
                    Nova Indisponibilidade
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                {unavailabilities.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                        <CalendarIcon size={48} className="mx-auto text-gray-400 mb-4" />
                        <p>Nenhuma indisponibilidade cadastrada.</p>
                        <p className="text-sm mt-2">Clique em "Nova Indisponibilidade" para adicionar.</p>
                    </div>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {unavailabilities.map((item) => (
                            <div key={item.id} className="p-4 flex items-center justify-between hover:bg-gray-50">
                                <div className="flex items-center">
                                    <div className="p-2 bg-red-100 text-red-600 rounded-lg mr-4">
                                        <CalendarIcon size={20} />
                                    </div>
                                    <div>
                                        {(isAdmin || isLeader) && item.user && (
                                            <p className="text-sm font-bold text-primary-700 mb-1">
                                                {item.user.full_name}
                                            </p>
                                        )}
                                        <p className="font-medium text-gray-900">
                                            {/* Fix: Parse YYYY-MM-DD as local date to avoid timezone shift */
                                                format(new Date(item.start_date + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR })}
                                            {' → '}
                                            {format(new Date(item.end_date + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR })}
                                        </p>
                                        {item.reason && (
                                            <p className="text-sm text-gray-500">{item.reason}</p>
                                        )}
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleDelete(item.id)}
                                    className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                                    title="Remover"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Add Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Nova Indisponibilidade</h2>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Data Inicial</label>
                                <input
                                    type="date"
                                    required
                                    className="block w-full rounded-md border-gray-300 border p-2 focus:ring-primary-500 focus:border-primary-500"
                                    value={formData.start_date}
                                    onChange={e => setFormData({ ...formData, start_date: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Data Final</label>
                                <input
                                    type="date"
                                    required
                                    className="block w-full rounded-md border-gray-300 border p-2 focus:ring-primary-500 focus:border-primary-500"
                                    value={formData.end_date}
                                    onChange={e => setFormData({ ...formData, end_date: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Motivo (Opcional)</label>
                                <textarea
                                    className="block w-full rounded-md border-gray-300 border p-2 focus:ring-primary-500 focus:border-primary-500"
                                    rows={3}
                                    placeholder="Ex: Viagem, compromisso pessoal..."
                                    value={formData.reason}
                                    onChange={e => setFormData({ ...formData, reason: e.target.value })}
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
                                    Salvar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
