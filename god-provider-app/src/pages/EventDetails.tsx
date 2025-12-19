import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { Event } from '../types';
import { useAuth } from '../contexts/AuthContext';
import {
    Calendar as CalendarIcon,
    MapPin,
    Clock,
    ArrowLeft,
    Edit,
    Trash2,
    Users,
    Save,
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';

export default function EventDetails() {
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { isAdmin, isLeader } = useAuth();

    const [event, setEvent] = useState<Event | null>(null);

    const [loading, setLoading] = useState(true);

    // Edit Event State
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({
        title: '',
        description: '',
        start_time: '',
        end_time: '',
        location: '',
        type: 'service' as Event['type']
    });



    useEffect(() => {
        if (id) {
            fetchEventDetails();
        }
    }, [id]);

    const fetchEventDetails = async () => {
        try {
            const { data, error } = await supabase
                .from('events')
                .select('*')
                .eq('id', id)
                .single();

            if (error) throw error;
            setEvent(data);
            setEditForm({
                title: data.title,
                description: data.description || '',
                start_time: new Date(data.start_time).toISOString().slice(0, 16),
                end_time: new Date(data.end_time).toISOString().slice(0, 16),
                location: data.location || '',
                type: data.type
            });
        } catch (error) {
            console.error('Error fetching event:', error);
            navigate('/events');
        } finally {
            setLoading(false);
        }
    };



    const handleUpdateEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const { error } = await supabase
                .from('events')
                .update({
                    title: editForm.title,
                    description: editForm.description,
                    start_time: editForm.start_time,
                    end_time: editForm.end_time,
                    location: editForm.location,
                    type: editForm.type
                })
                .eq('id', id);

            if (error) throw error;

            setIsEditing(false);
            fetchEventDetails();
            showNotification('Evento atualizado com sucesso!');
        } catch (error) {
            console.error('Error updating event:', error);
            showNotification('Erro ao atualizar evento.', 'error');
        }
    };

    const handleDeleteEvent = async () => {
        if (!await confirm({
            title: 'Excluir Evento',
            message: 'Tem certeza que deseja excluir este evento? Todas as escalas associadas também serão excluídas.',
            confirmText: 'Sim, Excluir',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;

        try {
            const { error } = await supabase
                .from('events')
                .delete()
                .eq('id', id);

            if (error) throw error;

            showNotification('Evento excluído com sucesso!');
            navigate('/events');
        } catch (error) {
            console.error('Error deleting event:', error);
            showNotification('Erro ao excluir evento.', 'error');
        }
    };



    if (loading) return <div className="p-4">Carregando...</div>;
    if (!event) return <div className="p-4">Evento não encontrado</div>;

    return (
        <div className="space-y-6">
            <button
                onClick={() => navigate('/events')}
                className="flex items-center text-gray-600 hover:text-primary-600 transition-colors"
            >
                <ArrowLeft size={20} className="mr-2" />
                Voltar para Eventos
            </button>

            {/* Event Details Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6">
                    {isEditing ? (
                        <form onSubmit={handleUpdateEvent} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Título</label>
                                <input
                                    type="text"
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={editForm.title}
                                    onChange={e => setEditForm({ ...editForm, title: e.target.value })}
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Início</label>
                                    <input
                                        type="datetime-local"
                                        required
                                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                        value={editForm.start_time}
                                        onChange={e => setEditForm({ ...editForm, start_time: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Fim</label>
                                    <input
                                        type="datetime-local"
                                        required
                                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                        value={editForm.end_time}
                                        onChange={e => setEditForm({ ...editForm, end_time: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Local</label>
                                <input
                                    type="text"
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={editForm.location}
                                    onChange={e => setEditForm({ ...editForm, location: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Tipo</label>
                                <select
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={editForm.type}
                                    onChange={e => setEditForm({ ...editForm, type: e.target.value as any })}
                                >
                                    <option value="service">Culto</option>
                                    <option value="conference">Conferência</option>
                                    <option value="course">Curso</option>
                                    <option value="other">Outro</option>
                                </select>
                            </div>

                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(false)}
                                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                                >
                                    <Save size={20} className="mr-2" />
                                    Salvar Alterações
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div>
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    <div className="flex items-center space-x-3 mb-2">
                                        <h1 className="text-3xl font-bold text-gray-900">{event.title}</h1>
                                        <span className={`px-3 py-1 text-sm font-semibold rounded-full capitalize
                                            ${event.type === 'service' ? 'bg-blue-100 text-blue-700' :
                                                event.type === 'conference' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-700'}`}>
                                            {event.type === 'service' ? 'Culto' : event.type}
                                        </span>
                                    </div>
                                    <div className="space-y-2 text-gray-600">
                                        <div className="flex items-center">
                                            <CalendarIcon size={20} className="mr-2 text-gray-400" />
                                            {format(new Date(event.start_time), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                                        </div>
                                        <div className="flex items-center">
                                            <Clock size={20} className="mr-2 text-gray-400" />
                                            {format(new Date(event.start_time), "HH:mm")} - {format(new Date(event.end_time), "HH:mm")}
                                        </div>
                                        {event.location && (
                                            <div className="flex items-center">
                                                <MapPin size={20} className="mr-2 text-gray-400" />
                                                {event.location}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {(isAdmin || isLeader) && (
                                    <div className="flex space-x-2">
                                        <button
                                            onClick={() => setIsEditing(true)}
                                            className="p-2 text-gray-400 hover:text-primary-600 transition-colors rounded-lg hover:bg-gray-50"
                                            title="Editar Evento"
                                        >
                                            <Edit size={24} />
                                        </button>
                                        <button
                                            onClick={handleDeleteEvent}
                                            className="p-2 text-gray-400 hover:text-red-600 transition-colors rounded-lg hover:bg-red-50"
                                            title="Excluir Evento"
                                        >
                                            <Trash2 size={24} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Action to Schedules */}
            <div className="flex justify-center">
                <button
                    onClick={() => navigate('/schedules')}
                    className="flex items-center px-6 py-3 bg-white border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all shadow-sm group"
                >
                    <Users size={20} className="mr-3 text-purple-600" />
                    Gerenciar Escalas deste Evento
                    <ArrowLeft size={16} className="ml-2 rotate-180 group-hover:translate-x-1 transition-transform" />
                </button>
            </div>
        </div>
    );
}
