import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Event, Ministry, MinistryRole, Schedule } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, UserPlus, Check, X, AlertCircle, Clock, Trash2, Send } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';
import { whatsappService } from '../modules/whatsapp';

interface UserOption {
    id: string;
    full_name: string;
    email: string;
    role: string;
    phone?: string;
}

export default function ManageSchedules() {
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [events, setEvents] = useState<Event[]>([]);
    const [ministries, setMinistries] = useState<Ministry[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const { isAdmin, isLeader, profile, loading: authLoading } = useAuth();
    const navigate = useNavigate();

    // Dados para o formulário
    const [scalableUsers, setScalableUsers] = useState<UserOption[]>([]);
    const [ministryRoles, setMinistryRoles] = useState<MinistryRole[]>([]);

    // Estado do formulário único
    const [formData, setFormData] = useState({
        event_id: '',
        ministry_id: '',
        user_id: '',
        role_id: ''
    });

    useEffect(() => {
        if (authLoading) return;

        if (isAdmin || isLeader) {
            fetchData();
        } else {
            navigate('/schedules');
        }
    }, [isAdmin, isLeader, authLoading]);

    // Carregar roles e membros quando o ministério mudar
    useEffect(() => {
        if (formData.ministry_id) {
            fetchMinistryRoles(formData.ministry_id);
            fetchMinistryMembers(formData.ministry_id);
        } else {
            setMinistryRoles([]);
            setScalableUsers([]);
        }
    }, [formData.ministry_id]);

    const fetchData = async () => {
        try {
            const [schedulesRes, eventsRes, ministriesRes] = await Promise.all([
                supabase
                    .from('schedules')
                    .select(`
                        *,
                        event:events(*),
                        ministry:ministries(*)
                    `)
                    .order('created_at', { ascending: false }),
                supabase
                    .from('events')
                    .select('*')
                    .gte('start_time', new Date().toISOString())
                    .order('start_time'),
                supabase
                    .from('ministries')
                    .select('*')
                    .eq('active', true)
                    .order('name')
            ]);

            if (schedulesRes.error) throw schedulesRes.error;
            if (eventsRes.error) throw eventsRes.error;
            if (ministriesRes.error) throw ministriesRes.error;

            // Filtrar escalas baseado em permissões
            let filteredSchedules = (schedulesRes.data as unknown as Schedule[]) || [];
            if (!isAdmin && isLeader) {
                const ledMinistries = profile?.led_ministry_ids || [];
                filteredSchedules = filteredSchedules.filter(schedule =>
                    ledMinistries.includes(schedule.ministry_id)
                );
            }
            setSchedules(filteredSchedules);
            setEvents(eventsRes.data || []);

            // Filtrar ministérios baseado em permissões
            let filteredMinistries = ministriesRes.data || [];
            if (!isAdmin && isLeader) {
                const ledMinistries = profile?.led_ministry_ids || [];
                filteredMinistries = filteredMinistries.filter(ministry =>
                    ledMinistries.includes(ministry.id)
                );
            }
            setMinistries(filteredMinistries);
        } catch (error) {
            console.error('Error fetching data:', error);
            showNotification('Erro ao carregar dados', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteSchedule = async (scheduleId: string) => {
        if (!await confirm({
            title: 'Excluir Escala',
            message: 'Tem certeza que deseja excluir esta escala? Todos os dados serão perdidos.',
            confirmText: 'Sim, Excluir',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;

        try {
            // Delete associated slots first
            const { error: slotsError } = await supabase
                .from('schedule_slots')
                .delete()
                .eq('schedule_id', scheduleId);

            if (slotsError) throw slotsError;

            // Delete schedule
            const { error } = await supabase
                .from('schedules')
                .delete()
                .eq('id', scheduleId);

            if (error) throw error;

            showNotification('Escala excluída com sucesso', 'success');
            fetchData();
        } catch (error) {
            console.error('Error deleting schedule:', error);
            showNotification('Erro ao excluir escala', 'error');
        }
    };

    const fetchMinistryMembers = async (ministryId: string) => {
        try {
            const { data, error } = await supabase
                .from('ministry_members')
                .select(`
                    user_id,
                    user:users (
                        id,
                        full_name,
                        email,
                        role,
                        phone
                    )
                `)
                .eq('ministry_id', ministryId);

            if (error) throw error;

            // Transform data to UserOption format
            const members = (data || [])
                .filter((item: any) => item.user)
                .map((item: any) => ({
                    id: item.user.id,
                    full_name: item.user.full_name,
                    email: item.user.email,
                    role: item.user.role,
                    phone: item.user.phone
                }))
                .sort((a: any, b: any) => a.full_name.localeCompare(b.full_name));

            setScalableUsers(members);
        } catch (error) {
            console.error('Error fetching members:', error);
            showNotification('Erro ao carregar membros', 'error');
        }
    };

    const fetchMinistryRoles = async (ministryId: string) => {
        try {
            const { data, error } = await supabase
                .from('ministry_roles')
                .select('*')
                .eq('ministry_id', ministryId)
                .order('name');

            if (error) throw error;
            setMinistryRoles(data || []);
        } catch (error) {
            console.error('Error fetching roles:', error);
            showNotification('Erro ao carregar funções', 'error');
        }
    };

    const handleCreateSchedule = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            // 1. Verificar/Criar Escala (Evento + Ministério)
            const { data: existingSchedule } = await supabase
                .from('schedules')
                .select('id')
                .eq('event_id', formData.event_id)
                .eq('ministry_id', formData.ministry_id)
                .single();

            let scheduleId = existingSchedule?.id;

            if (!scheduleId) {
                const { data: newScheduleData, error: scheduleError } = await supabase
                    .from('schedules')
                    .insert([{
                        event_id: formData.event_id,
                        ministry_id: formData.ministry_id,
                        status: 'pending'
                    }])
                    .select()
                    .single();

                if (scheduleError) throw scheduleError;
                scheduleId = newScheduleData.id;
            }

            // 2. Adicionar Pessoa (Slot)
            const { error: slotError } = await supabase
                .from('schedule_slots')
                .insert([{
                    schedule_id: scheduleId,
                    user_id: formData.user_id,
                    role_id: formData.role_id,
                    confirmed: false
                }]);

            if (slotError) {
                if (slotError.code === '23505') { // Unique violation
                    showNotification('Esta pessoa já está escalada para este evento e ministério.', 'error');
                    return;
                }
                throw slotError;
            }

            showNotification('Pessoa escalada com sucesso!', 'success');

            // Send WhatsApp Notification
            const selectedUser = scalableUsers.find(u => u.id === formData.user_id);
            const selectedEvent = events.find(e => e.id === formData.event_id);

            if (selectedUser?.phone && selectedEvent) {
                const eventDate = new Date(selectedEvent.start_time);
                whatsappService.sendNotification('schedule_assigned', selectedUser.phone, {
                    name: selectedUser.full_name.split(' ')[0],
                    event: selectedEvent.title,
                    date: format(eventDate, "dd/MM/yyyy", { locale: ptBR }),
                    time: format(eventDate, "HH:mm", { locale: ptBR }),
                    details: ''
                }).catch(console.error);
            }

            setShowCreateModal(false);
            setFormData({ event_id: '', ministry_id: '', user_id: '', role_id: '' });
            fetchData();
        } catch (error: any) {
            console.error('Error creating schedule:', error);
            showNotification('Erro ao criar escala: ' + error.message, 'error');
        }
    };

    const handleSendReminders = async () => {
        if (!await confirm({
            title: 'Enviar Lembretes',
            message: 'Deseja enviar lembretes via WhatsApp para todas as pessoas escaladas para AMANHÃ?',
            confirmText: 'Enviar',
            cancelText: 'Cancelar'
        })) return;

        try {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const startStr = tomorrow.toISOString().split('T')[0] + 'T00:00:00';
            const endStr = tomorrow.toISOString().split('T')[0] + 'T23:59:59';

            // 1. Get events for tomorrow
            const { data: eventsTomorrow } = await supabase
                .from('events')
                .select('id, title, start_time')
                .gte('start_time', startStr)
                .lte('start_time', endStr);

            if (!eventsTomorrow || eventsTomorrow.length === 0) {
                showNotification('Nenhum evento encontrado para amanhã.', 'info');
                return;
            }

            // 2. Get schedules for these events
            const eventIds = eventsTomorrow.map(e => e.id);
            const { data: scheds } = await supabase
                .from('schedules')
                .select('id, event_id, ministry_id')
                .in('event_id', eventIds);

            if (!scheds || scheds.length === 0) {
                showNotification('Nenhuma escala encontrada para amanhã.', 'info');
                return;
            }

            // 3. Get slots with users
            const schedIds = scheds.map(s => s.id);
            const { data: slots } = await supabase
                .from('schedule_slots')
                .select(`
                  id, user_id, schedule_id,
                  user:users(full_name, phone)
               `)
                .in('schedule_id', schedIds)
                .not('user_id', 'is', null);

            if (!slots || slots.length === 0) {
                showNotification('Ninguém escalado para amanhã.', 'info');
                return;
            }

            let sentCount = 0;
            // 4. Send messages
            for (const slot of slots) {
                // Type assertion for user join result
                const user = slot.user as any;
                if (user?.phone) {
                    const sched = scheds.find(s => s.id === slot.schedule_id);
                    const evt = eventsTomorrow.find(e => e.id === sched?.event_id);
                    if (evt) {
                        const timeStr = format(new Date(evt.start_time), 'HH:mm', { locale: ptBR });
                        whatsappService.sendNotification('schedule_reminder', user.phone, {
                            event: evt.title,
                            time: timeStr
                        }).catch(console.error);
                        sentCount++;
                    }
                }
            }

            showNotification(`${sentCount} lembretes enviados!`, 'success');

        } catch (error) {
            console.error(error);
            showNotification('Erro ao enviar lembretes', 'error');
        }
    };

    if (loading) return <div className="p-4">Carregando...</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Gerenciar Escalas</h1>
                    <p className="text-gray-600 mt-1">Escale voluntários para os eventos</p>
                </div>
                <div className="flex space-x-2">
                    <button
                        onClick={handleSendReminders}
                        className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors shadow-sm"
                        title="Enviar lembretes para escalas de amanhã"
                    >
                        <Send size={20} className="mr-2" />
                        Lembretes (Amanhã)
                    </button>
                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                    >
                        <UserPlus size={20} className="mr-2" />
                        Escalar Pessoa
                    </button>
                </div>
            </div>

            {schedules.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
                    <Calendar size={48} className="mx-auto text-gray-300 mb-4" />
                    <p className="text-gray-600 font-medium">Nenhuma escala encontrada</p>
                    <p className="text-sm text-gray-500 mt-2">Clique em "Escalar Pessoa" para começar</p>
                </div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {schedules.map((schedule) => (
                        <div
                            key={schedule.id}
                            onClick={() => navigate(`/schedules/${schedule.id}`)}
                            className="group block bg-white p-5 rounded-xl shadow-sm border border-gray-100 hover:shadow-md hover:border-primary-200 transition-all cursor-pointer"
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div className="flex items-center space-x-3">
                                    <div className="p-2 bg-purple-50 text-purple-600 rounded-lg group-hover:bg-purple-100 transition-colors">
                                        <Calendar size={20} />
                                    </div>
                                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                                        {schedule.ministry?.name}
                                    </span>
                                </div>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteSchedule(schedule.id);
                                    }}
                                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors z-10"
                                    title="Excluir Escala"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>

                            <h3 className="text-lg font-bold text-gray-900 mb-2 group-hover:text-primary-700 transition-colors">
                                {schedule.event?.title}
                            </h3>

                            {schedule.event && (
                                <div className="text-sm text-gray-500 flex items-center">
                                    <Clock size={16} className="mr-1.5" />
                                    {format(new Date(schedule.event.start_time), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Modal de Criação de Escala - Formulário Único */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl transform transition-all">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-gray-900">Nova Escalação</h2>
                            <button
                                onClick={() => setShowCreateModal(false)}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateSchedule} className="space-y-4">
                            {/* 1. Evento */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Evento
                                </label>
                                <select
                                    required
                                    className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2.5 bg-gray-50 focus:bg-white transition-colors"
                                    value={formData.event_id}
                                    onChange={e => setFormData({ ...formData, event_id: e.target.value })}
                                >
                                    <option value="">Selecione um evento...</option>
                                    {events.map(event => (
                                        <option key={event.id} value={event.id}>
                                            {event.title} - {format(new Date(event.start_time), "dd/MM/yyyy", { locale: ptBR })}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* 2. Ministério */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Ministério
                                </label>
                                <select
                                    required
                                    className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2.5 bg-gray-50 focus:bg-white transition-colors"
                                    value={formData.ministry_id}
                                    onChange={e => setFormData({ ...formData, ministry_id: e.target.value, role_id: '' })}
                                >
                                    <option value="">Selecione um ministério...</option>
                                    {ministries.map(ministry => (
                                        <option key={ministry.id} value={ministry.id}>
                                            {ministry.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* 3. Pessoa */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Pessoa
                                    </label>
                                    <select
                                        required
                                        disabled={!formData.ministry_id}
                                        className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2.5 bg-gray-50 focus:bg-white transition-colors disabled:opacity-50"
                                        value={formData.user_id}
                                        onChange={e => setFormData({ ...formData, user_id: e.target.value })}
                                    >
                                        <option value="">Selecione...</option>
                                        {scalableUsers.map(user => (
                                            <option key={user.id} value={user.id}>
                                                {user.full_name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* 4. Função */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Função
                                    </label>
                                    <select
                                        required
                                        disabled={!formData.ministry_id}
                                        className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 p-2.5 bg-gray-50 focus:bg-white transition-colors disabled:opacity-50"
                                        value={formData.role_id}
                                        onChange={e => setFormData({ ...formData, role_id: e.target.value })}
                                    >
                                        <option value="">Selecione...</option>
                                        {ministryRoles.map(role => (
                                            <option key={role.id} value={role.id}>
                                                {role.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {!formData.ministry_id && (
                                <div className="flex items-center p-3 text-sm text-blue-700 bg-blue-50 rounded-lg">
                                    <AlertCircle size={16} className="mr-2 flex-shrink-0" />
                                    Selecione um ministério para ver as funções disponíveis.
                                </div>
                            )}

                            <div className="pt-4 flex space-x-3">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className="flex-1 px-4 py-2.5 text-gray-700 hover:bg-gray-100 rounded-lg font-medium transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-bold shadow-md hover:shadow-lg transition-all flex justify-center items-center"
                                >
                                    <Check size={18} className="mr-2" />
                                    Confirmar Escalação
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
