import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Schedule, ScheduleSlot } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, Users, Clock, Check } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import { useNotification } from '../contexts/NotificationContext';

export default function MySchedules() {
    const { showNotification } = useNotification();
    const [schedules, setSchedules] = useState<(Schedule & { mySlot?: ScheduleSlot })[]>([]);
    const [loading, setLoading] = useState(true);
    const { user, isAdmin, isLeader } = useAuth();

    useEffect(() => {
        if (user) {
            fetchMySchedules();
        }
    }, [user]);

    const fetchMySchedules = async () => {
        try {
            // Busca os ministérios do usuário
            const { data: myMinistries } = await supabase
                .from('ministry_members')
                .select('ministry_id')
                .eq('user_id', user?.id);

            if (!myMinistries || myMinistries.length === 0) {
                setLoading(false);
                return;
            }

            const ministryIds = myMinistries.map(m => m.ministry_id);

            // Busca escalas desses ministérios
            const { data, error } = await supabase
                .from('schedules')
                .select(`
          *,
          event:events(*),
          ministry:ministries(*)
        `)
                .in('ministry_id', ministryIds)
                .order('created_at', { ascending: false });

            if (error) throw error;

            // Para cada escala, busca se o usuário está escalado
            const schedulesWithSlots = await Promise.all(
                (data || []).map(async (schedule) => {
                    const { data: slot } = await supabase
                        .from('schedule_slots')
                        .select('*')
                        .eq('schedule_id', schedule.id)
                        .eq('user_id', user?.id)
                        .maybeSingle();

                    return {
                        ...schedule,
                        mySlot: slot || undefined
                    };
                })
            );

            // Filtra apenas escalas onde o usuário está escalado
            const mySchedules = schedulesWithSlots.filter(s => s.mySlot);
            setSchedules(mySchedules);
        } catch (error) {
            console.error('Error fetching schedules:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleConfirm = async (slotId: string) => {
        try {
            const { error } = await supabase
                .from('schedule_slots')
                .update({
                    confirmed: true,
                    confirmed_at: new Date().toISOString()
                })
                .eq('id', slotId);

            if (error) throw error;
            fetchMySchedules();
        } catch (error) {
            showNotification('Erro ao confirmar presença', 'error');
        }
    };

    if (loading) return <div className="p-4">Carregando escalas...</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-gray-900">Minhas Escalas</h1>
                {(isAdmin || isLeader) && (
                    <Link
                        to="/schedules/manage"
                        className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                    >
                        Gerenciar Escalas
                    </Link>
                )}
            </div>

            {schedules.length === 0 ? (
                <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 text-center">
                    <Calendar size={48} className="mx-auto text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhuma escala encontrada</h3>
                    <p className="text-gray-600">
                        Você ainda não foi escalado em nenhum evento.
                    </p>
                </div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {schedules.map((schedule) => (
                        <div
                            key={schedule.id}
                            className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow"
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                                    <Calendar size={20} />
                                </div>
                                {schedule.mySlot && (
                                    schedule.mySlot.confirmed ? (
                                        <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-700 flex items-center">
                                            <Check size={12} className="mr-1" />
                                            Confirmado
                                        </span>
                                    ) : (
                                        <button
                                            onClick={() => handleConfirm(schedule.mySlot!.id)}
                                            className="px-3 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-700 hover:bg-yellow-200 transition-colors"
                                        >
                                            Confirmar Presença
                                        </button>
                                    )
                                )}
                            </div>

                            <h3 className="text-lg font-bold text-gray-900 mb-2">
                                {schedule.event?.title}
                            </h3>

                            <div className="space-y-2 text-sm text-gray-600">
                                <div className="flex items-center">
                                    <Users size={16} className="mr-2 text-gray-400" />
                                    {schedule.ministry?.name}
                                </div>
                                {schedule.event && (
                                    <div className="flex items-center">
                                        <Clock size={16} className="mr-2 text-gray-400" />
                                        {format(new Date(schedule.event.start_time), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                                    </div>
                                )}
                            </div>

                            <Link
                                to={`/schedules/${schedule.id}`}
                                className="mt-4 block text-center text-sm text-primary-600 hover:text-primary-700 font-medium"
                            >
                                Ver Detalhes →
                            </Link>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
