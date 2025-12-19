import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { Schedule, ScheduleSlot, MinistryMember, MinistryRole, Event, Ministry } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { ArrowLeft, UserPlus, Trash2, Edit, X, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';
import { whatsappService } from '../modules/whatsapp';

export default function ScheduleDetails() {
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { isAdmin, isLeader } = useAuth();

    const [schedule, setSchedule] = useState<Schedule | null>(null);
    const [slots, setSlots] = useState<ScheduleSlot[]>([]);
    const [availableMembers, setAvailableMembers] = useState<MinistryMember[]>([]);
    const [roles, setRoles] = useState<MinistryRole[]>([]);
    const [userUnavailability, setUserUnavailability] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Edit Schedule Modal
    const [showEditModal, setShowEditModal] = useState(false);
    const [events, setEvents] = useState<Event[]>([]);
    const [ministries, setMinistries] = useState<Ministry[]>([]);
    const [editData, setEditData] = useState({
        event_id: '',
        ministry_id: ''
    });

    const canEdit = isAdmin || isLeader;

    useEffect(() => {
        if (id) {
            fetchScheduleDetails();
            if (canEdit) {
                fetchEventsAndMinistries();
            }
        }
    }, [id, canEdit]);

    const fetchScheduleDetails = async () => {
        try {
            const { data: scheduleData, error: scheduleError } = await supabase
                .from('schedules')
                .select(`
          *,
          event:events(*),
          ministry:ministries(*)
        `)
                .eq('id', id)
                .single();

            if (scheduleError) throw scheduleError;
            setSchedule(scheduleData);
            setEditData({
                event_id: scheduleData.event_id,
                ministry_id: scheduleData.ministry_id
            });

            const { data: slotsData, error: slotsError } = await supabase
                .from('schedule_slots')
                .select(`
          *,
          user:users(full_name, email),
          role:ministry_roles(name)
        `)
                .eq('schedule_id', id);

            if (slotsError) throw slotsError;
            setSlots(slotsData || []);

            // Fetch conflicts
            const userIds = slotsData?.map(s => s.user_id).filter(Boolean) || [];
            if (userIds.length > 0 && scheduleData.event) {
                const eventDate = new Date(scheduleData.event.start_time);
                const eventDateStr = format(eventDate, 'yyyy-MM-dd');

                const { data: unavData } = await supabase
                    .from('user_unavailability')
                    .select('*')
                    .in('user_id', userIds)
                    .lte('start_date', eventDateStr)
                    .gte('end_date', eventDateStr);

                setUserUnavailability(unavData || []);
            }

            const { data: membersData, error: membersError } = await supabase
                .from('ministry_members')
                .select(`
          *,
          user:users(full_name, email, phone)
        `)
                .eq('ministry_id', scheduleData.ministry_id);

            if (membersError) throw membersError;
            setAvailableMembers(membersData || []);

            const { data: rolesData, error: rolesError } = await supabase
                .from('ministry_roles')
                .select('*')
                .eq('ministry_id', scheduleData.ministry_id);

            if (rolesError) throw rolesError;
            setRoles(rolesData || []);

        } catch (error) {
            console.error('Error fetching schedule:', error);
            navigate('/schedules');
        } finally {
            setLoading(false);
        }
    };

    const fetchEventsAndMinistries = async () => {
        try {
            const [eventsRes, ministriesRes] = await Promise.all([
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

            if (eventsRes.data) setEvents(eventsRes.data);
            if (ministriesRes.data) setMinistries(ministriesRes.data);
        } catch (error) {
            console.error('Error fetching events/ministries:', error);
        }
    };

    const handleUpdateSchedule = async () => {
        if (!editData.event_id || !editData.ministry_id) {
            showNotification('Selecione evento e ministério', 'error');
            return;
        }

        try {
            const { error } = await supabase
                .from('schedules')
                .update({
                    event_id: editData.event_id,
                    ministry_id: editData.ministry_id
                })
                .eq('id', id);

            if (error) throw error;

            setShowEditModal(false);
            fetchScheduleDetails();
        } catch (error: any) {
            if (error.code === '23505') {
                showNotification('Já existe uma escala para este evento e ministério.', 'error');
            } else {
                showNotification('Erro ao atualizar escala', 'error');
            }
        }
    };

    const handleAddSlot = async () => {
        if (!id) return;
        try {
            const { error } = await supabase
                .from('schedule_slots')
                .insert([{
                    schedule_id: id,
                    role_id: null,
                    user_id: null
                }]);

            if (error) throw error;
            fetchScheduleDetails();
        } catch (error) {
            showNotification('Erro ao adicionar slot', 'error');
        }
    };

    const handleUpdateSlot = async (slotId: string, userId: string | null, roleId: string | null, notes: string | null) => {
        try {
            // Se estiver selecionando um usuário, verificar indisponibilidade
            if (userId && schedule?.event) {
                // Fix: Use local date instead of UTC to avoid "next day" issue for late events
                const eventObj = new Date(schedule.event.start_time);
                const year = eventObj.getFullYear();
                const month = String(eventObj.getMonth() + 1).padStart(2, '0');
                const day = String(eventObj.getDate()).padStart(2, '0');
                const eventDate = `${year}-${month}-${day}`;

                const { data: unavailability, error: unavailabilityError } = await supabase
                    .from('user_unavailability')
                    .select('*')
                    .eq('user_id', userId)
                    .lte('start_date', eventDate)
                    .gte('end_date', eventDate);

                if (unavailabilityError) throw unavailabilityError;

                if (unavailability && unavailability.length > 0) {
                    const reason = unavailability[0].reason ? ` Motivo: ${unavailability[0].reason}` : '';
                    showNotification(`Este usuário está indisponível nesta data.${reason}`, 'error');
                    return;
                }
            }

            const { error } = await supabase
                .from('schedule_slots')
                .update({
                    user_id: userId || null,
                    role_id: roleId || null,
                    notes: notes || null
                })
                .eq('id', slotId);

            if (error) throw error;

            if (userId && schedule?.event) {
                const member = availableMembers.find(m => m.user_id === userId);
                if (member?.user?.phone) {
                    const eventDate = new Date(schedule.event.start_time);
                    whatsappService.sendNotification('schedule_assigned', member.user.phone, {
                        name: member.user.full_name.split(' ')[0],
                        event: schedule.event.title,
                        date: format(eventDate, "dd/MM/yyyy", { locale: ptBR }),
                        time: format(eventDate, "HH:mm", { locale: ptBR }),
                        details: notes || ''
                    }).catch(console.error);
                }
            }

            fetchScheduleDetails();
        } catch (error) {
            console.error('Error updating slot:', error);
            showNotification('Erro ao atualizar slot', 'error');
        }
    };

    const handleDeleteSlot = async (slotId: string, userName?: string) => {
        const message = userName
            ? `Tem certeza que deseja remover ${userName} desta escala?`
            : 'Tem certeza que deseja remover este voluntário?';

        if (!await confirm({
            title: 'Remover Voluntário',
            message: message,
            confirmText: 'Sim, Remover',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;
        try {
            const { error } = await supabase
                .from('schedule_slots')
                .delete()
                .eq('id', slotId);

            if (error) throw error;
            fetchScheduleDetails();
        } catch (error) {
            showNotification('Erro ao remover voluntário', 'error');
        }
    };

    if (loading) return <div className="p-4">Carregando...</div>;
    if (!schedule) return <div className="p-4">Escala não encontrada</div>;

    return (
        <div className="space-y-6">
            <button
                onClick={() => navigate(canEdit ? '/schedules/manage' : '/schedules')}
                className="flex items-center text-gray-600 hover:text-primary-600 transition-colors"
            >
                <ArrowLeft size={20} className="mr-2" />
                Voltar
            </button>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">{schedule.event?.title}</h1>
                        <p className="text-gray-600 mt-1">{schedule.ministry?.name}</p>
                        {schedule.event && (
                            <p className="text-sm text-gray-500 mt-2">
                                {new Date(schedule.event.start_time).toLocaleString('pt-BR')}
                            </p>
                        )}
                    </div>
                    <div className="flex space-x-2">
                        {canEdit && (
                            <>
                                <button
                                    onClick={() => setShowEditModal(true)}
                                    className="flex items-center px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
                                >
                                    <Edit size={20} className="mr-2" />
                                    Editar Escala
                                </button>
                                <button
                                    onClick={handleAddSlot}
                                    className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                                >
                                    <UserPlus size={20} className="mr-2" />
                                    Adicionar Pessoa
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-100">
                    <h2 className="text-lg font-bold text-gray-900">Escalados</h2>
                </div>

                <div className="divide-y divide-gray-100">
                    {slots.length === 0 ? (
                        <div className="p-6 text-center text-gray-500">
                            Nenhuma pessoa escalada ainda.
                        </div>
                    ) : (
                        slots.map((slot) => (
                            <div key={slot.id} className="p-4">
                                {canEdit ? (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 mb-1">
                                                Pessoa
                                                {(() => {
                                                    const conflict = userUnavailability.find(u => u.user_id === slot.user_id);
                                                    if (conflict) {
                                                        return (
                                                            <span className="ml-2 inline-flex items-center text-red-600 text-xs animate-pulse">
                                                                <AlertTriangle size={12} className="mr-0.5" />
                                                                Indisponível!
                                                            </span>
                                                        );
                                                    }
                                                    return null;
                                                })()}
                                            </label>
                                            <select
                                                className={`w-full rounded-md border p-2 text-sm transition-colors ${userUnavailability.find(u => u.user_id === slot.user_id)
                                                    ? 'border-red-300 bg-red-50 focus:border-red-500 focus:ring-red-200'
                                                    : 'border-gray-300 focus:border-primary-500'
                                                    }`}
                                                value={slot.user_id || ''}
                                                onChange={e => handleUpdateSlot(slot.id, e.target.value, slot.role_id, slot.notes)}
                                            >
                                                <option value="">Selecione...</option>
                                                {availableMembers.map(member => (
                                                    <option key={member.user_id} value={member.user_id}>
                                                        {member.user?.full_name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 mb-1">Função</label>
                                            <select
                                                className="w-full rounded-md border-gray-300 border p-2 text-sm"
                                                value={slot.role_id || ''}
                                                onChange={e => handleUpdateSlot(slot.id, slot.user_id, e.target.value, slot.notes)}
                                            >
                                                <option value="">Nenhuma</option>
                                                {roles.map(role => (
                                                    <option key={role.id} value={role.id}>
                                                        {role.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="flex items-end">
                                            <button
                                                onClick={() => handleDeleteSlot(slot.id, slot.user?.full_name)}
                                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                                                title="Remover"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center justify-between">
                                        <div className="w-full">
                                            <div className="flex items-center justify-between">
                                                <p className="font-medium text-gray-900">{slot.user?.full_name || 'Não definido'}</p>
                                                {/* Check Conflict */}
                                                {(() => {
                                                    const conflict = userUnavailability.find(u => u.user_id === slot.user_id);
                                                    if (conflict) {
                                                        return (
                                                            <div className="group relative ml-2">
                                                                <div className="flex items-center text-red-600 bg-red-50 px-2 py-1 rounded-full border border-red-100 cursor-help">
                                                                    <AlertTriangle size={14} className="mr-1" />
                                                                    <span className="text-xs font-bold">Indisponível</span>
                                                                </div>
                                                                <div className="absolute right-0 top-full mt-1 w-48 bg-white text-xs p-2 rounded shadow-lg border border-red-100 z-10 hidden group-hover:block">
                                                                    <p className="font-bold text-red-700 mb-1">Motivo:</p>
                                                                    <p className="text-gray-600">{conflict.reason || 'Sem motivo informado'}</p>
                                                                </div>
                                                            </div>
                                                        );
                                                    }
                                                    return null;
                                                })()}
                                            </div>
                                            {slot.role && (
                                                <p className="text-sm text-gray-500">{slot.role.name}</p>
                                            )}
                                            {slot.confirmed && (
                                                <span className="inline-block mt-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-700">
                                                    Confirmado
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Edit Schedule Modal */}
            {showEditModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Editar Escala</h2>
                            <button onClick={() => setShowEditModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Evento</label>
                                <select
                                    className="block w-full rounded-md border-gray-300 border p-2 focus:ring-primary-500 focus:border-primary-500"
                                    value={editData.event_id}
                                    onChange={e => setEditData({ ...editData, event_id: e.target.value })}
                                >
                                    <option value="">Selecione um evento</option>
                                    {events.map(event => (
                                        <option key={event.id} value={event.id}>
                                            {event.title} - {new Date(event.start_time).toLocaleDateString('pt-BR')}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Ministério</label>
                                <select
                                    className="block w-full rounded-md border-gray-300 border p-2 focus:ring-primary-500 focus:border-primary-500"
                                    value={editData.ministry_id}
                                    onChange={e => setEditData({ ...editData, ministry_id: e.target.value })}
                                >
                                    <option value="">Selecione um ministério</option>
                                    {ministries.map(ministry => (
                                        <option key={ministry.id} value={ministry.id}>
                                            {ministry.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    onClick={() => setShowEditModal(false)}
                                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleUpdateSchedule}
                                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                                >
                                    Salvar Alterações
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
