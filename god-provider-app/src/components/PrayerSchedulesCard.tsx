import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Castle, Clock } from 'lucide-react';
import { format, addDays, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Link } from 'react-router-dom';

interface PrayerSchedule {
    id: string;
    slot_id: string;
    day_name: string;
    start_time: string; // ISO String
    end_time_raw: string; // HH:00:00
    is_leader: boolean;
    day_of_week: number;
}

export default function PrayerSchedulesCard() {
    const { profile } = useAuth();
    const [schedules, setSchedules] = useState<PrayerSchedule[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (profile?.id) {
            fetchPrayerSchedules();
        }
    }, [profile?.id]);

    const fetchPrayerSchedules = async () => {
        try {
            // Fetch Prayer Tower Slots for current user
            // We need to fetch participants for the same slot to determine leadership (first participant)
            const { data: userEntries, error } = await supabase
                .from('prayer_participants')
                .select(`
                    id,
                    created_at,
                    slot:prayer_slots(
                        id,
                        day_of_week,
                        start_time,
                        end_time,
                        week:prayer_weeks(
                            start_date,
                            active
                        ),
                        participants:prayer_participants(
                            user_id,
                            created_at
                        )
                    )
                `)
                .eq('user_id', profile?.id);

            if (error) throw error;

            const now = new Date();
            const schedulesList: PrayerSchedule[] = [];

            userEntries?.forEach((entry: any) => {
                const slot = entry.slot;
                if (slot && slot.week) { // Check if week exists and maybe if we want only active weeks
                    // Calculate date
                    const weekStart = parseISO(slot.week.start_date);
                    const slotDate = addDays(weekStart, slot.day_of_week);

                    const [hours, minutes] = slot.start_time.split(':');
                    slotDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);

                    // Only future or current slots (allow showing current ongoing slot?)
                    // Let's show everything from "now" onwards
                    // Actually, if we want "Upcoming", we can filter < now.getTime() - 1 hour

                    if (slotDate.getTime() > now.getTime() - 60 * 60 * 1000) { // Show until end of slot approximately
                        // Determine Leader
                        // Sort participants by created_at ascending
                        const participants = slot.participants || [];
                        participants.sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

                        const isLeader = participants.length > 0 && participants[0].user_id === profile?.id;

                        schedulesList.push({
                            id: entry.id,
                            slot_id: slot.id,
                            day_name: format(slotDate, 'EEEE', { locale: ptBR }),
                            start_time: slotDate.toISOString(),
                            end_time_raw: slot.end_time,
                            is_leader: isLeader,
                            day_of_week: slot.day_of_week
                        });
                    }
                }
            });

            // Sort by date/time
            schedulesList.sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

            setSchedules(schedulesList.slice(0, 5)); // Limit to 5
        } catch (error) {
            console.error('Error fetching prayer schedules:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 h-full">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Torre de Oração</h2>
                <p className="text-sm text-gray-500">Carregando...</p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 h-full flex flex-col">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                    <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                        <Castle size={20} />
                    </div>
                    <h2 className="text-lg font-bold text-gray-900">Torre de Oração</h2>
                </div>
                <Link
                    to="/prayer-tower"
                    className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                    Ver torre
                </Link>
            </div>

            {schedules.length === 0 ? (
                <div className="text-center py-8 flex-1 flex flex-col justify-center">
                    <Castle size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-sm text-gray-500">Nenhum turno agendado.</p>
                    <Link to="/prayer-tower" className="mt-2 text-sm text-primary-600 hover:underline">
                        Agendar agora
                    </Link>
                </div>
            ) : (
                <div className="space-y-3">
                    {schedules.map(schedule => (
                        <div
                            key={schedule.id}
                            className="block p-4 rounded-lg border border-blue-100 bg-blue-50/30 hover:bg-blue-50 transition-all"
                        >
                            <div className="flex items-start justify-between">
                                <Link to="/prayer-tower" className="flex-1">
                                    <div className="flex items-center justify-between mb-1">
                                        <h3 className="font-semibold text-gray-900 capitalize">
                                            {schedule.day_name}
                                        </h3>
                                        {schedule.is_leader && (
                                            <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-200 text-blue-800 px-2 py-0.5 rounded-full">
                                                Líder
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center text-sm text-gray-700">
                                        <Clock size={14} className="mr-1.5 text-blue-500" />
                                        {format(new Date(schedule.start_time), "dd 'de' MMM", { locale: ptBR })}
                                        <span className="mx-1">•</span>
                                        {format(new Date(schedule.start_time), "HH:mm")} - {schedule.end_time_raw.slice(0, 5)}
                                    </div>
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
