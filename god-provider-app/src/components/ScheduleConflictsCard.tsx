import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { AlertTriangle, Calendar, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Conflict {
    slot_id: string;
    schedule_id: string;
    user_name: string;
    event_title: string;
    event_date: string;
    ministry_name: string;
    reason: string;
}

export default function ScheduleConflictsCard() {
    const { profile, isAdmin, isLeader } = useAuth();
    const navigate = useNavigate();
    const [conflicts, setConflicts] = useState<Conflict[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isAdmin || isLeader) {
            fetchConflicts();
        }
    }, [isAdmin, isLeader, profile]);

    const fetchConflicts = async () => {
        try {
            // 1. Fetch future schedules with slots and events
            const today = new Date().toISOString();

            let query = supabase
                .from('schedule_slots')
                .select(`
                    id,
                    user_id,
                    user:users(full_name),
                    schedule:schedules!inner(
                        id,
                        ministry_id,
                        ministry:ministries(name),
                        event:events!inner(
                            title,
                            start_time
                        )
                    )
                `)
                .gte('schedule.event.start_time', today);

            const { data: slotsData, error: slotsError } = await query;
            if (slotsError) throw slotsError;

            // Filter for Leader (only their ministries)
            let relevantSlots = (slotsData || []) as any[];
            if (!isAdmin && isLeader) {
                const ledMinistries = profile?.led_ministry_ids || [];
                relevantSlots = relevantSlots.filter(slot =>
                    ledMinistries.includes(slot.schedule.ministry_id)
                );
            }

            if (relevantSlots.length === 0) {
                setConflicts([]);
                setLoading(false);
                return;
            }

            // 2. Identify unique user IDs to fetch availability
            const userIds = [...new Set(relevantSlots.map(s => s.user_id).filter(Boolean))];

            if (userIds.length === 0) {
                setConflicts([]);
                setLoading(false);
                return;
            }

            // 3. Fetch unavailability for these users
            const { data: unavailabilityData, error: unavError } = await supabase
                .from('user_unavailability')
                .select('*')
                .in('user_id', userIds)
                .gte('end_date', new Date().toISOString().split('T')[0]); // Only relevant future/current unavailability

            if (unavError) throw unavError;

            // 4. Cross-check for conflicts
            const foundConflicts: Conflict[] = [];

            relevantSlots.forEach(slot => {
                const eventDate = new Date(slot.schedule.event.start_time);
                // Adjust for local timezone comparison simple approach: string comparison YYYY-MM-DD
                // Note: event.start_time is usually ISO UTC. We want to check if that specific DATE is blocked.
                // Assuming unavailability dates are stored as YYYY-MM-DD strings.

                // Convert event date to YYYY-MM-DD based on local time logic? 
                // Or safely assume the event date component. 
                // Let's use the local representation of the event time to match how users think about dates.
                const eventDateStr = format(eventDate, 'yyyy-MM-dd');

                const userUnavailabilities = unavailabilityData?.filter(u => u.user_id === slot.user_id) || [];

                const conflict = userUnavailabilities.find(u =>
                    eventDateStr >= u.start_date && eventDateStr <= u.end_date
                );

                if (conflict) {
                    foundConflicts.push({
                        slot_id: slot.id,
                        schedule_id: slot.schedule.id,
                        user_name: slot.user?.full_name || 'Usuário',
                        event_title: slot.schedule.event.title,
                        event_date: slot.schedule.event.start_time,
                        ministry_name: slot.schedule.ministry.name,
                        reason: conflict.reason || 'Indisponibilidade marcada'
                    });
                }
            });

            setConflicts(foundConflicts);

        } catch (error) {
            console.error('Error checking conflicts:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading || conflicts.length === 0) return null;

    return (
        <div className="bg-red-50 rounded-xl shadow-sm border border-red-100 p-6 mb-6">
            <div className="flex items-center space-x-3 mb-4">
                <div className="p-2 bg-white text-red-600 rounded-lg shadow-sm">
                    <AlertTriangle size={24} />
                </div>
                <div>
                    <h2 className="text-lg font-bold text-red-900">Conflitos de Escala Detectados</h2>
                    <p className="text-sm text-red-700">
                        Alguns voluntários escalados marcaram indisponibilidade.
                    </p>
                </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {conflicts.map((conflict) => (
                    <div
                        key={conflict.slot_id}
                        onClick={() => navigate(`/schedules/${conflict.schedule_id}`)}
                        className="bg-white p-4 rounded-lg border border-red-100 shadow-sm cursor-pointer hover:shadow-md transition-all group"
                    >
                        <div className="flex justify-between items-start mb-2">
                            <h3 className="font-bold text-gray-900 group-hover:text-primary-700 transition-colors">
                                {conflict.user_name}
                            </h3>
                            <span className="text-xs font-semibold px-2 py-1 bg-red-100 text-red-700 rounded-full">
                                Indisponível
                            </span>
                        </div>

                        <div className="space-y-1 mb-3">
                            <p className="text-sm text-gray-600 flex items-center">
                                <span className="font-medium mr-1">Evento:</span> {conflict.event_title}
                            </p>
                            <p className="text-sm text-gray-500 flex items-center">
                                <Calendar size={14} className="mr-1.5" />
                                {format(new Date(conflict.event_date), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                            </p>
                            <p className="text-sm text-gray-500">
                                <span className="font-medium">Motivo:</span> {conflict.reason}
                            </p>
                        </div>

                        <div className="flex items-center text-primary-600 text-sm font-medium group-hover:underline">
                            Resolver Conflito <ArrowRight size={16} className="ml-1" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
