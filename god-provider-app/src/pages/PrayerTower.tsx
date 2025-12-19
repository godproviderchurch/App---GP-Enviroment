
import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import type { PrayerWeek, PrayerSlot } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks, isSameWeek, addDays, addMinutes } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { UserPlus, X, ChevronLeft, ChevronRight, Calendar, Download } from 'lucide-react';
import { toPng } from 'html-to-image';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';
import { whatsappService } from '../modules/whatsapp';

export default function PrayerTower() {
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const [currentWeek, setCurrentWeek] = useState<PrayerWeek | null>(null);
    const [viewDate, setViewDate] = useState(new Date());
    const [slots, setSlots] = useState<PrayerSlot[]>([]);
    const [loading, setLoading] = useState(true);
    const { user, isAdmin, profile } = useAuth();
    const [selectedSlot, setSelectedSlot] = useState<PrayerSlot | null>(null);
    const gridRef = useRef<HTMLDivElement>(null);

    // --- ADMIN: Add User Feature ---
    const [allUsers, setAllUsers] = useState<{ id: string, full_name: string, phone?: string }[]>([]);
    const [selectedUserIdToAdd, setSelectedUserIdToAdd] = useState<string>('');

    useEffect(() => {
        if (isAdmin) {
            const fetchAllUsers = async () => {
                const { data } = await supabase
                    .from('users')
                    .select('id, full_name, phone')
                    .order('full_name');
                if (data) setAllUsers(data);
            };
            fetchAllUsers();
        }
    }, [isAdmin]);

    const handleAdminAddUser = async () => {
        if (!selectedUserIdToAdd || !selectedSlot) return;

        try {
            // Check duplicates
            if (selectedSlot.participants?.some(p => p.user_id === selectedUserIdToAdd)) {
                showNotification('Usuário já está neste turno.', 'error');
                return;
            }

            const { error } = await supabase
                .from('prayer_participants')
                .insert([{
                    slot_id: selectedSlot.id,
                    user_id: selectedUserIdToAdd
                }]);

            if (error) throw error;

            showNotification('Participante adicionado com sucesso!', 'success');

            // Send Notification
            // Need to calculate date
            const addedUser = allUsers.find(u => u.id === selectedUserIdToAdd);
            if (addedUser?.phone && currentWeek && selectedSlot) {
                const startDate = new Date(currentWeek.start_date);
                // Adjust for timezone if needed, similar to grid
                const localStart = addMinutes(startDate, startDate.getTimezoneOffset());
                const slotDate = addDays(localStart, selectedSlot.day_of_week);

                whatsappService.sendNotification('prayer_confirmation', addedUser.phone, {
                    name: addedUser.full_name.split(' ')[0],
                    date: format(slotDate, "dd/MM/yyyy", { locale: ptBR }),
                    time: selectedSlot.start_time.slice(0, 5)
                }).catch(console.error);
            }

            if (currentWeek) fetchSlots(currentWeek.id);
            setSelectedUserIdToAdd('');
            setSelectedSlot(null); // Close modal to reflect changes simply
        } catch (error) {
            console.error(error);
            showNotification('Erro ao adicionar participante.', 'error');
        }
    };
    // -------------------------------

    // Helper to generate hours 00:00 to 23:00
    const hours = Array.from({ length: 24 }, (_, i) => i);
    const days = [0, 1, 2, 3, 4, 5, 6]; // Sunday to Saturday

    useEffect(() => {
        fetchWeek(viewDate);
    }, [viewDate]);

    const navigateWeek = (direction: 'prev' | 'next' | 'current') => {
        if (direction === 'prev') setViewDate(d => subWeeks(d, 1));
        else if (direction === 'next') setViewDate(d => addWeeks(d, 1));
        else setViewDate(new Date());
    };

    const fetchWeek = async (date: Date) => {
        setLoading(true);
        try {
            // Find week that contains the viewDate
            // Using slightly buffered times to ensure coverage or just exact start match strategies
            const start = startOfWeek(date);

            // Query for a week that overlaps with this timeframe
            // More robust: search for week starting exactly at calculated start
            const { data: weeks, error } = await supabase
                .from('prayer_weeks')
                .select('*')
                .eq('start_date', start.toISOString());

            if (error) throw error;

            if (weeks && weeks.length > 0) {
                setCurrentWeek(weeks[0]);
                fetchSlots(weeks[0].id);
            } else {
                // Determine if we should create a week
                // Allow creation if it's future or current week. 
                // Or if admin. For now, let's allow auto-creation for valid navigation to ensure usability.
                await createWeek(date);
            }
        } catch (error) {
            console.error('Error fetching week:', error);
            setLoading(false);
        }
    };

    const createWeek = async (date: Date) => {
        const start = startOfWeek(date);
        const end = endOfWeek(date);

        try {
            const { data, error } = await supabase
                .from('prayer_weeks')
                .insert([{
                    start_date: start.toISOString(),
                    end_date: end.toISOString(),
                    active: true // You might want to evaluate if multiple active = true is okay. Assuming yes or ignored.
                }])
                .select()
                .single();

            if (error) throw error;
            setCurrentWeek(data);
            // Generate slots for this week
            await generateSlots(data.id);
        } catch (error) {
            console.error('Error creating week:', error);
        }
    };

    const generateSlots = async (weekId: string) => {
        const newSlots = [];
        for (const day of days) {
            for (const hour of hours) {
                newSlots.push({
                    week_id: weekId,
                    day_of_week: day,
                    start_time: `${hour.toString().padStart(2, '0')}:00:00`,
                    end_time: `${(hour + 1).toString().padStart(2, '0')}:00:00`
                });
            }
        }

        // Batch insert slots
        // Note: Supabase might have limits, but 24*7 = 168 rows is usually fine
        const { error } = await supabase.from('prayer_slots').insert(newSlots);
        if (!error) {
            fetchSlots(weekId);
        }
    };

    const fetchSlots = async (weekId: string) => {
        try {
            const { data, error } = await supabase
                .from('prayer_slots')
                .select(`
    *,
    participants: prayer_participants(
        id,
        user_id,
        user: users(full_name)
    )
        `)
                .eq('week_id', weekId);

            if (error) throw error;
            setSlots(data || []);
        } catch (error) {
            console.error('Error fetching slots:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleJoinSlot = async (slotId: string) => {
        if (!user) return;
        try {
            const { error } = await supabase
                .from('prayer_participants')
                .insert([{
                    slot_id: slotId,
                    user_id: user.id
                }]);

            if (error) throw error;

            // Send Notification
            const userPhone = (profile as any)?.phone;
            if (userPhone && currentWeek) {
                const slot = slots.find(s => s.id === slotId);
                if (slot) {
                    const startDate = new Date(currentWeek.start_date);
                    const localStart = addMinutes(startDate, startDate.getTimezoneOffset());
                    const slotDate = addDays(localStart, slot.day_of_week);

                    whatsappService.sendNotification('prayer_confirmation', userPhone, {
                        name: (profile as any)?.full_name?.split(' ')[0] || 'Irmão(ã)',
                        date: format(slotDate, "dd/MM/yyyy", { locale: ptBR }),
                        time: slot.start_time.slice(0, 5)
                    }).catch(console.error);
                }
            }

            if (currentWeek) fetchSlots(currentWeek.id);
            setSelectedSlot(null);
        } catch (error) {
            showNotification('Erro ao entrar no turno', 'error');
        }
    };

    const handleLeaveSlot = async (participantId: string) => {
        if (!await confirm({
            title: 'Sair do Turno',
            message: 'Tem certeza que deseja sair deste turno de oração?',
            confirmText: 'Sim, Sair',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;
        try {
            const { error } = await supabase
                .from('prayer_participants')
                .delete()
                .eq('id', participantId);

            if (error) throw error;
            if (currentWeek) fetchSlots(currentWeek.id);
            setSelectedSlot(null);
        } catch (error) {
            showNotification('Erro ao sair do turno', 'error');
        }
    };

    const getSlot = (day: number, hour: number) => {
        const timeStr = `${hour.toString().padStart(2, '0')}:00:00`;
        return slots.find(s => s.day_of_week === day && s.start_time === timeStr);
    };

    const handleDownloadImage = async () => {
        if (!gridRef.current) return;

        try {
            // Use html-to-image which uses SVG foreignObject for better fidelity
            const dataUrl = await toPng(gridRef.current, {
                cacheBust: true,
                backgroundColor: '#ffffff',
                pixelRatio: 3, // High quality
                style: {
                    // Ensure constraints that might cut off content are computed correctly
                    height: 'auto',
                    width: 'auto',
                    maxHeight: 'none',
                    maxWidth: 'none',
                    overflow: 'visible'
                }
            });

            const link = document.createElement('a');
            const weekStr = currentWeek
                ? `${format(new Date(currentWeek.start_date), "dd-MM")}_${format(new Date(currentWeek.end_date), "dd-MM")}`
                : format(viewDate, 'yyyy-MM-dd');

            link.href = dataUrl;
            link.download = `escala-oracao-${weekStr}.png`;
            link.click();
        } catch (error) {
            console.error('Error generating image:', error);
            showNotification('Erro ao gerar imagem', 'error');
        }
    };

    if (loading) return <div className="p-4">Carregando Torre de Oração...</div>;

    return (
        <div className="space-y-6 h-full flex flex-col">
            <div className="flex flex-col lg:flex-row justify-between items-center gap-4 lg:gap-0">
                <div className="flex items-center gap-4">
                    <h1 className="text-xl lg:text-2xl font-bold text-gray-900">Torre de Oração 24/7</h1>

                </div>
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
                    <div className="flex items-center space-x-2 lg:space-x-4 justify-center w-full lg:w-auto">
                        <button
                            onClick={handleDownloadImage}
                            className="p-2 bg-white border border-gray-200 shadow-sm hover:bg-gray-50 rounded-full transition-all text-gray-600 active:scale-95"
                            title="Baixar imagem da escala"
                        >
                            <Download className="w-5 h-5" />
                        </button>

                        <button
                            onClick={() => navigateWeek('prev')}
                            className="p-2 bg-gray-100 hover:bg-gray-200 rounded-full transition-colors text-gray-700 active:scale-95"
                            title="Semana anterior"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>

                        <button
                            onClick={() => navigateWeek('current')}
                            className="flex items-center space-x-2 px-4 py-2 bg-white border border-gray-200 shadow-sm hover:bg-gray-50 rounded-full transition-all active:scale-95"
                            title="Ir para hoje"
                        >
                            <Calendar className="w-4 h-4 text-gray-500" />
                            <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                                {isSameWeek(viewDate, new Date()) ? 'Esta Semana' : 'Ir para semana atual'}
                            </span>
                        </button>

                        <button
                            onClick={() => navigateWeek('next')}
                            className="p-2 bg-gray-100 hover:bg-gray-200 rounded-full transition-colors text-gray-700 active:scale-95"
                            title="Próxima semana"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    </div>

                    {currentWeek && (
                        <div className="text-sm font-medium text-gray-600 text-center lg:text-right w-full lg:min-w-[150px]">
                            {(() => {
                                // Parse dates safely handling timezone offsets
                                const start = new Date(currentWeek.start_date);
                                const end = new Date(currentWeek.end_date);
                                // Add offset to ensure we display the correct calendar day if UTC conversion shifted it back
                                const startLocal = addMinutes(start, start.getTimezoneOffset());
                                const endLocal = addMinutes(end, end.getTimezoneOffset());

                                return `${format(startLocal, "dd/MMM", { locale: ptBR })} - ${format(endLocal, "dd/MMM", { locale: ptBR })}`;
                            })()}
                        </div>
                    )}
                </div>
            </div>

            <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-100 overflow-auto">
                <div ref={gridRef} className="min-w-[800px] bg-white">
                    {/* Header Row */}
                    <div className="grid grid-cols-8 border-b sticky top-0 bg-white z-10">
                        <div className="p-3 text-center font-bold text-gray-400 text-xs uppercase tracking-wider border-r">
                            Horário
                        </div>
                        {days.map(day => {
                            const date = currentWeek ? addDays(addMinutes(new Date(currentWeek.start_date), new Date(currentWeek.start_date).getTimezoneOffset()), day) : addDays(startOfWeek(viewDate), day);
                            return (
                                <div key={day} className={`p-3 text-center border-r last:border-r-0 flex flex-col items-center justify-center ${isSameWeek(viewDate, new Date()) && day === new Date().getDay()
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'text-gray-700'
                                    }`}>
                                    <span className="font-bold mb-1">{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][day]}</span>
                                    <span className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-500 font-medium whitespace-nowrap uppercase">
                                        {format(date, 'dd-MMM', { locale: ptBR }).replace('.', '')}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    {/* Grid Body */}
                    {hours.map(hour => (
                        <div key={hour} className="grid grid-cols-8 border-b last:border-b-0">
                            <div className="p-2 text-center text-xs text-gray-500 border-r flex items-center justify-center">
                                {hour.toString().padStart(2, '0')}:00
                            </div>
                            {days.map(day => {
                                const slot = getSlot(day, hour);
                                const participantCount = slot?.participants?.length || 0;
                                const isParticipating = slot?.participants?.some(p => p.user_id === user?.id);

                                return (
                                    <div
                                        key={`${day}-${hour}`} // Fixed key string with dash
                                        className={`
border-r last:border-r-0 h-12 relative group cursor-pointer transition-colors
                      ${isParticipating ? 'bg-green-100 hover:bg-green-200' : participantCount > 0 ? 'bg-blue-50 hover:bg-blue-100' : 'hover:bg-gray-50'}
`}
                                        onClick={() => slot && setSelectedSlot(slot)}
                                    >
                                        {participantCount > 0 && (
                                            <div className="absolute inset-0 flex items-center justify-center p-1">
                                                <span className={`text-[10px] sm:text-xs font-bold ${isParticipating ? 'text-green-700' : 'text-blue-700'} text-center truncate w-full`}>
                                                    {slot?.participants?.[0]?.user?.full_name || 'Usuário'}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>

            {/* Slot Details Modal */}
            {selectedSlot && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-sm w-full p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-bold">Detalhes do Turno</h3>
                            <button onClick={() => setSelectedSlot(null)} className="text-gray-400 hover:text-gray-600">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="mb-6">
                            <p className="text-gray-600">
                                {['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][selectedSlot.day_of_week]}
                            </p>
                            <p className="text-2xl font-bold text-primary-600">
                                {selectedSlot.start_time.slice(0, 5)} - {selectedSlot.end_time.slice(0, 5)}
                            </p>
                        </div>

                        <div className="space-y-3 mb-6">
                            <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Participantes</h4>
                            {selectedSlot.participants && selectedSlot.participants.length > 0 ? (
                                <div className="border rounded-lg overflow-hidden">
                                    {selectedSlot.participants.map((p, index) => (
                                        <div key={p.id} className="flex justify-between items-center text-sm p-3 bg-gray-50 border-b last:border-b-0 border-gray-100">

                                            <div className="flex flex-col">
                                                <span className="font-medium text-gray-900">{p.user?.full_name}</span>
                                                {index === 0 && (
                                                    <span className="text-[10px] text-blue-600 font-bold uppercase tracking-wider">
                                                        Líder de Turno
                                                    </span>
                                                )}
                                            </div>

                                            {/* Botão de Sair/Remover */}
                                            {/* Admin pode remover qualquer um. Usuário comum só remove a si mesmo. */}
                                            {(p.user_id === user?.id || isAdmin) && (
                                                <button
                                                    onClick={() => handleLeaveSlot(p.id)}
                                                    className="text-red-600 hover:text-red-800 text-xs font-medium ml-2 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                                                    title={p.user_id === user?.id ? "Sair do turno" : "Remover usuário"}
                                                >
                                                    {p.user_id === user?.id ? 'Sair' : 'Remover'}
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-gray-500 italic">Ninguém neste turno ainda.</p>
                            )}
                        </div>

                        {/* Admin Add User Section */}
                        {isAdmin && (
                            <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-100">
                                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                                    Admin: Adicionar Participante
                                </h4>
                                <div className="flex gap-2">
                                    <select
                                        className="flex-1 text-sm border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 py-1.5"
                                        value={selectedUserIdToAdd}
                                        onChange={(e) => setSelectedUserIdToAdd(e.target.value)}
                                    >
                                        <option value="">Selecione um usuário...</option>
                                        {allUsers.map(u => (
                                            <option key={u.id} value={u.id}>{u.full_name}</option>
                                        ))}
                                    </select>
                                    <button
                                        onClick={handleAdminAddUser}
                                        disabled={!selectedUserIdToAdd}
                                        className="bg-blue-600 text-white px-3 py-1.5 rounded-md text-xs font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        Adicionar
                                    </button>
                                </div>
                            </div>
                        )}

                        {!selectedSlot.participants?.some(p => p.user_id === user?.id) && (
                            <button
                                onClick={() => handleJoinSlot(selectedSlot.id)}
                                className="w-full py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium flex items-center justify-center"
                            >
                                <UserPlus size={18} className="mr-2" />
                                Assumir Turno
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

