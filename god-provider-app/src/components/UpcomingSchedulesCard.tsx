import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, Clock, MapPin } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Link } from 'react-router-dom';

interface UpcomingSchedule {
    id: string;
    schedule_id: string;
    event_title: string;
    event_start_time: string;
    event_location: string | null;
    ministry_name: string;
    role_name: string | null;
    confirmed: boolean;
}

export default function UpcomingSchedulesCard() {
    const { profile } = useAuth();
    const [schedules, setSchedules] = useState<UpcomingSchedule[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (profile?.id) {
            fetchUpcomingSchedules();
        }
    }, [profile?.id]);

    const fetchUpcomingSchedules = async () => {
        try {
            const { data, error } = await supabase
                .from('schedule_slots')
                .select(`
                    id,
                    confirmed,
                    schedule_id,
                    role:ministry_roles(name),
                    schedule:schedules(
                        id,
                        event:events(
                            title,
                            start_time,
                            location
                        ),
                        ministry:ministries(name)
                    )
                `)
                .eq('user_id', profile?.id)
                .order('id', { ascending: false });

            if (error) throw error;

            // Filtrar e formatar apenas eventos futuros
            const now = new Date();
            const upcoming = data
                ?.map(slot => ({
                    id: slot.id,
                    schedule_id: slot.schedule_id,
                    event_title: (slot.schedule as any)?.event?.title || 'Evento sem título',
                    event_start_time: (slot.schedule as any)?.event?.start_time || '',
                    event_location: (slot.schedule as any)?.event?.location || null,
                    ministry_name: (slot.schedule as any)?.ministry?.name || 'Ministério não definido',
                    role_name: (slot.role as any)?.name || null,
                    confirmed: slot.confirmed || false
                }))
                .filter(schedule => new Date(schedule.event_start_time) > now)
                .sort((a, b) => new Date(a.event_start_time).getTime() - new Date(b.event_start_time).getTime())
                .slice(0, 5) || []; // Mostrar apenas as próximas 5

            setSchedules(upcoming);
        } catch (error) {
            console.error('Error fetching schedules:', error);
        } finally {
            setLoading(false);
        }
    };

    const confirmSchedule = async (slotId: string, event: React.MouseEvent) => {
        event.preventDefault(); // Evitar navegação do Link
        try {
            const { error } = await supabase
                .from('schedule_slots')
                .update({ confirmed: true, confirmed_at: new Date().toISOString() })
                .eq('id', slotId);

            if (error) throw error;

            // Atualiza estado local
            setSchedules(prev => prev.map(s =>
                s.id === slotId ? { ...s, confirmed: true } : s
            ));
        } catch (error) {
            console.error('Error confirming schedule:', error);
        }
    };

    if (loading) {
        return (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Próximas Escalas</h2>
                <p className="text-sm text-gray-500">Carregando...</p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 h-full">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                    <div className="p-2 bg-purple-100 text-purple-600 rounded-lg">
                        <Calendar size={20} />
                    </div>
                    <h2 className="text-lg font-bold text-gray-900">Escalas</h2>
                </div>
                <Link
                    to="/schedules"
                    className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                >
                    Ver todas
                </Link>
            </div>

            {schedules.length === 0 ? (
                <div className="text-center py-8">
                    <Calendar size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-sm text-gray-500">Você não possui escalas próximas</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {schedules.map(schedule => (
                        <div
                            key={schedule.id}
                            className={`block p-4 rounded-lg border transition-all ${!schedule.confirmed
                                ? 'border-yellow-200 bg-yellow-50/50'
                                : 'border-gray-200 hover:border-primary-300 hover:bg-primary-50/30'
                                }`}
                        >
                            <div className="flex items-start justify-between">
                                <Link to={`/schedules/${schedule.schedule_id}`} className="flex-1">
                                    <h3 className="font-semibold text-gray-900 mb-1">
                                        {schedule.event_title}
                                    </h3>
                                    <div className="flex items-center text-sm text-gray-600 mb-2">
                                        <Clock size={14} className="mr-1" />
                                        {format(new Date(schedule.event_start_time), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                                    </div>
                                    {schedule.event_location && (
                                        <div className="flex items-center text-xs text-gray-500 mb-2">
                                            <MapPin size={12} className="mr-1" />
                                            {schedule.event_location}
                                        </div>
                                    )}
                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-full font-medium">
                                            {schedule.ministry_name}
                                        </span>
                                        {schedule.role_name && (
                                            <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded-full">
                                                {schedule.role_name}
                                            </span>
                                        )}
                                    </div>
                                </Link>
                                <div className="ml-3 flex flex-col items-end">
                                    {schedule.confirmed ? (
                                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                                            Confirmado
                                        </span>
                                    ) : (
                                        <button
                                            onClick={(e) => confirmSchedule(schedule.id, e)}
                                            className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold bg-yellow-500 text-white hover:bg-yellow-600 transition-colors shadow-sm animate-pulse"
                                        >
                                            Confirmar Presença
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
