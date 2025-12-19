import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, Users, Clock, AlertCircle, MessageCircle, Plus, Edit, X } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';
import UpcomingSchedulesCard from '../components/UpcomingSchedulesCard';
import PrayerSchedulesCard from '../components/PrayerSchedulesCard';
import ScheduleConflictsCard from '../components/ScheduleConflictsCard';

interface DashboardStats {
    totalMembers: number;
    activeMinistries: number;
    upcomingEvents: number;
    pendingSchedules: number;
}

interface Announcement {
    id: string;
    title: string;
    content: string;
    priority: 'low' | 'medium' | 'high';
    created_at: string;
}

interface PastoralMessage {
    id: string;
    title: string;
    content: string;
    reference: string;
}

export default function Dashboard() {
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const { profile, isAdmin, isLeader } = useAuth();
    const navigate = useNavigate();
    const [stats, setStats] = useState<DashboardStats>({
        totalMembers: 0,
        activeMinistries: 0,
        upcomingEvents: 0,
        pendingSchedules: 0
    });
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [pastoralMessage, setPastoralMessage] = useState<PastoralMessage | null>(null);
    const [loading, setLoading] = useState(true);

    // Modals
    const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
    const [showMessageModal, setShowMessageModal] = useState(false);

    // Form Data
    const [announcementForm, setAnnouncementForm] = useState({ title: '', content: '', priority: 'medium' });
    const [messageForm, setMessageForm] = useState({ title: '', content: '', reference: '' });

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            // Fetch Stats
            const [members, ministries, events] = await Promise.all([
                supabase.from('users').select('id', { count: 'exact' }),
                supabase.from('ministries').select('id', { count: 'exact' }).eq('active', true),
                supabase.from('events').select('id', { count: 'exact' }).gte('start_time', new Date().toISOString())
            ]);

            // Count pending confirmations for the current user
            let pendingCount = 0;
            if (profile?.id) {
                // Get user's schedule slots that are not confirmed for future events
                const { data: pendingSlots } = await supabase
                    .from('schedule_slots')
                    .select(`
                        id,
                        confirmed,
                        schedule:schedules(
                            id,
                            event:events(
                                id,
                                start_time
                            )
                        )
                    `)
                    .eq('user_id', profile.id)
                    .or('confirmed.is.null,confirmed.eq.false');

                // Filter only future events
                if (pendingSlots) {
                    const now = new Date().toISOString();
                    pendingCount = pendingSlots.filter(slot => {
                        const eventStartTime = (slot.schedule as any)?.event?.start_time;
                        return eventStartTime && eventStartTime >= now;
                    }).length;
                }
            }

            setStats({
                totalMembers: members.count || 0,
                activeMinistries: ministries.count || 0,
                upcomingEvents: events.count || 0,
                pendingSchedules: pendingCount
            });

            // Fetch Announcements
            const { data: announcementsData } = await supabase
                .from('announcements')
                .select('*')
                .eq('active', true)
                .order('created_at', { ascending: false })
                .limit(5);
            setAnnouncements(announcementsData || []);

            // Fetch Pastoral Message
            const { data: messageData } = await supabase
                .from('pastoral_messages')
                .select('*')
                .eq('active', true)
                .order('created_at', { ascending: false })
                .limit(1)
                .single();
            setPastoralMessage(messageData);

        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveAnnouncement = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const { error } = await supabase.from('announcements').insert([{
                title: announcementForm.title,
                content: announcementForm.content,
                priority: announcementForm.priority,
                created_by: profile?.id
            }]);
            if (error) throw error;
            setShowAnnouncementModal(false);
            setAnnouncementForm({ title: '', content: '', priority: 'medium' });
            fetchDashboardData();
        } catch (error) {
            console.error(error);
            showNotification('Erro ao salvar aviso');
        }
    };

    const handleDeleteAnnouncement = async (id: string) => {
        if (!await confirm({
            title: 'Excluir Aviso',
            message: 'Tem certeza que deseja excluir este aviso?',
            confirmText: 'Sim, Excluir',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;
        try {
            await supabase.from('announcements').update({ active: false }).eq('id', id);
            fetchDashboardData();
        } catch (error) {
            console.error(error);
        }
    };

    const handleSaveMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            // Deactivate old messages
            await supabase.from('pastoral_messages').update({ active: false }).neq('id', '00000000-0000-0000-0000-000000000000'); // Update all

            // Only insert if content is provided
            if (messageForm.content.trim()) {
                const { error } = await supabase.from('pastoral_messages').insert([{
                    title: messageForm.title,
                    content: messageForm.content,
                    reference: messageForm.reference
                }]);
                if (error) throw error;
            }

            setShowMessageModal(false);
            setMessageForm({ title: '', content: '', reference: '' });
            fetchDashboardData();
            showNotification('Mensagem atualizada com sucesso');
        } catch (error) {
            console.error(error);
            showNotification('Erro ao salvar mensagem');
        }
    };

    if (loading) return <div className="p-8">Carregando...</div>;

    return (
        <div className="flex flex-col gap-8">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">
                        Olá, {profile?.full_name?.split(' ')[0]}
                    </h1>
                    <p className="text-gray-600">Bem-vindo ao God Provider Enviroment</p>
                </div>
                <div className="text-right">
                    <p className="text-sm text-gray-500">
                        {format(new Date(), "EEEE, d 'de' MMMM", { locale: ptBR })}
                    </p>
                </div>
            </div>

            {/* Stats Grid */}
            {isAdmin && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 order-2 lg:order-1">
                    <div
                        onClick={() => navigate('/admin/users')}
                        className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 cursor-pointer transition-all hover:shadow-md hover:scale-105 hover:border-blue-200"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
                                <Users size={24} />
                            </div>
                            <span className="text-xs font-medium text-gray-500 bg-gray-50 px-2 py-1 rounded-full">Total</span>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900">{stats.totalMembers}</h3>
                        <p className="text-sm text-gray-600">Membros Ativos</p>
                    </div>

                    <div
                        onClick={() => navigate('/ministries')}
                        className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 cursor-pointer transition-all hover:shadow-md hover:scale-105 hover:border-purple-200"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="p-3 bg-purple-50 text-purple-600 rounded-lg">
                                <Users size={24} />
                            </div>
                            <span className="text-xs font-medium text-gray-500 bg-gray-50 px-2 py-1 rounded-full">Ativos</span>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900">{stats.activeMinistries}</h3>
                        <p className="text-sm text-gray-600">Ministérios</p>
                    </div>

                    <div
                        onClick={() => navigate('/events')}
                        className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 cursor-pointer transition-all hover:shadow-md hover:scale-105 hover:border-orange-200"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="p-3 bg-orange-50 text-orange-600 rounded-lg">
                                <Calendar size={24} />
                            </div>
                            <span className="text-xs font-medium text-gray-500 bg-gray-50 px-2 py-1 rounded-full">Próximos</span>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900">{stats.upcomingEvents}</h3>
                        <p className="text-sm text-gray-600">Eventos Agendados</p>
                    </div>

                    <div
                        onClick={() => navigate('/schedules')}
                        className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 cursor-pointer transition-all hover:shadow-md hover:scale-105 hover:border-green-200"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="p-3 bg-green-50 text-green-600 rounded-lg">
                                <Clock size={24} />
                            </div>
                            <span className="text-xs font-medium text-gray-500 bg-gray-50 px-2 py-1 rounded-full">Pendentes</span>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900">{stats.pendingSchedules}</h3>
                        <p className="text-sm text-gray-600">Escalas para Confirmar</p>
                    </div>
                </div>
            )}


            {/* Main Content Layout */}
            <div className="space-y-6 order-1 lg:order-2">

                {/* Section: Alerts & Conflicts */}
                {(isAdmin || isLeader) && <ScheduleConflictsCard />}

                {/* Row 1: Pastoral Message (Full Width) */}
                <div className="w-full bg-gradient-to-br from-primary-600 to-primary-800 rounded-2xl p-8 text-white relative overflow-hidden shadow-md">
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                        <MessageCircle size={120} />
                    </div>

                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-6">
                            <div className="flex items-center space-x-3">
                                <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                                    <MessageCircle size={24} />
                                </div>
                                <h2 className="text-xl font-bold">Mensagem Pastoral</h2>
                            </div>
                            {isAdmin && (
                                <button
                                    onClick={() => setShowMessageModal(true)}
                                    className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                                    title="Editar mensagem"
                                >
                                    <Edit size={18} />
                                </button>
                            )}
                        </div>

                        {pastoralMessage ? (
                            <div className="space-y-4 max-w-4xl">
                                {pastoralMessage.title && (
                                    <h3 className="text-lg font-semibold text-primary-100">{pastoralMessage.title}</h3>
                                )}
                                <p className="text-lg leading-relaxed font-medium">
                                    "{pastoralMessage.content}"
                                </p>
                                <p className="text-primary-200 font-medium mt-4">
                                    — {pastoralMessage.reference}
                                </p>
                            </div>
                        ) : (
                            <p className="text-primary-200 italic">Nenhuma mensagem cadastrada.</p>
                        )}
                    </div>
                </div>

                {/* Row 2: Two Columns for Schedules */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Left: Ministry Schedules */}
                    <div className="h-full">
                        <UpcomingSchedulesCard />
                    </div>

                    {/* Right: Prayer Schedules */}
                    <div className="h-full">
                        <PrayerSchedulesCard />
                    </div>
                </div>

                {/* Row 3: Announcements (Full Width) */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                    <div className="flex justify-between items-center mb-6">
                        <div className="flex items-center space-x-3">
                            <AlertCircle className="text-accent" size={24} />
                            <h2 className="text-lg font-bold text-gray-900">Avisos Importantes</h2>
                        </div>
                        {isAdmin && (
                            <button
                                onClick={() => setShowAnnouncementModal(true)}
                                className="p-2 text-gray-400 hover:text-primary-600 hover:bg-gray-50 rounded-lg transition-colors"
                            >
                                <Plus size={20} />
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {announcements.length > 0 ? (
                            announcements.map((announcement) => (
                                <div key={announcement.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100 relative group transition-all hover:bg-gray-100">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="font-semibold text-gray-900 line-clamp-1">{announcement.title}</h3>
                                        {isAdmin && (
                                            <button
                                                onClick={() => handleDeleteAnnouncement(announcement.id)}
                                                className="text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                <X size={16} />
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-sm text-gray-600 mb-3 line-clamp-2">{announcement.content}</p>
                                    <div className="flex items-center justify-between mt-auto">
                                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${announcement.priority === 'high' ? 'bg-red-100 text-red-700' :
                                            announcement.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                                                'bg-blue-100 text-blue-700'
                                            }`}>
                                            {announcement.priority === 'high' ? 'Urgente' :
                                                announcement.priority === 'medium' ? 'Importante' : 'Informativo'}
                                        </span>
                                        <span className="text-xs text-gray-400">
                                            {format(new Date(announcement.created_at), "d 'de' MMM", { locale: ptBR })}
                                        </span>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="col-span-full text-center text-gray-500 py-8">Nenhum aviso no momento.</div>
                        )}
                    </div>
                </div>

            </div >

            {/* Modals */}
            {
                showAnnouncementModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-xl max-w-md w-full p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-xl font-bold">Novo Aviso</h2>
                                <button onClick={() => setShowAnnouncementModal(false)}><X size={24} /></button>
                            </div>
                            <form onSubmit={handleSaveAnnouncement} className="space-y-4">
                                <input
                                    type="text"
                                    placeholder="Título"
                                    className="w-full p-2 border rounded-md"
                                    value={announcementForm.title}
                                    onChange={e => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                                    required
                                />
                                <textarea
                                    placeholder="Conteúdo"
                                    className="w-full p-2 border rounded-md"
                                    rows={3}
                                    value={announcementForm.content}
                                    onChange={e => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
                                    required
                                />
                                <select
                                    className="w-full p-2 border rounded-md"
                                    value={announcementForm.priority}
                                    onChange={e => setAnnouncementForm({ ...announcementForm, priority: e.target.value as any })}
                                >
                                    <option value="low">Informativo</option>
                                    <option value="medium">Importante</option>
                                    <option value="high">Urgente</option>
                                </select>
                                <button type="submit" className="w-full bg-primary-600 text-white py-2 rounded-md">Salvar</button>
                            </form>
                        </div>
                    </div>
                )
            }

            {
                showMessageModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-xl max-w-md w-full p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-xl font-bold">Nova Mensagem Pastoral</h2>
                                <button onClick={() => setShowMessageModal(false)}><X size={24} /></button>
                            </div>
                            <form onSubmit={handleSaveMessage} className="space-y-4">
                                <div className="bg-blue-50 p-3 rounded-md mb-4 text-sm text-blue-800">
                                    Deixe o conteúdo vazio para remover a mensagem atual.
                                </div>
                                <input
                                    type="text"
                                    placeholder="Título (Opcional)"
                                    className="w-full p-2 border rounded-md"
                                    value={messageForm.title}
                                    onChange={e => setMessageForm({ ...messageForm, title: e.target.value })}
                                />
                                <textarea
                                    placeholder="Mensagem"
                                    className="w-full p-2 border rounded-md"
                                    rows={4}
                                    value={messageForm.content}
                                    onChange={e => setMessageForm({ ...messageForm, content: e.target.value })}
                                />
                                <input
                                    type="text"
                                    placeholder="Referência / Autor"
                                    className="w-full p-2 border rounded-md"
                                    value={messageForm.reference}
                                    onChange={e => setMessageForm({ ...messageForm, reference: e.target.value })}
                                />
                                <button type="submit" className="w-full bg-primary-600 text-white py-2 rounded-md">Salvar</button>
                            </form>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
