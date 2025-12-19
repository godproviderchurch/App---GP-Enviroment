import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Event } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Plus, MapPin, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import { useNotification } from '../contexts/NotificationContext';

export default function Events() {
    const { showNotification } = useNotification();
    const [events, setEvents] = useState<Event[]>([]);
    const [loading, setLoading] = useState(true);
    const { isAdmin } = useAuth();
    const [showModal, setShowModal] = useState(false);

    // Form states
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');
    const [location, setLocation] = useState('');
    const [type, setType] = useState<Event['type']>('service');

    useEffect(() => {
        fetchEvents();
    }, []);

    const fetchEvents = async () => {
        try {
            const { data, error } = await supabase
                .from('events')
                .select('*')
                .order('start_time', { ascending: true });

            if (error) throw error;
            setEvents(data || []);
        } catch (error) {
            console.error('Error fetching events:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const { error } = await supabase.from('events').insert([
                {
                    title,
                    description,
                    start_time: startTime,
                    end_time: endTime,
                    location,
                    type,
                },
            ]);

            if (error) throw error;

            setShowModal(false);
            fetchEvents();
            // Reset form
            setTitle('');
            setDescription('');
            setStartTime('');
            setEndTime('');
            setLocation('');
        } catch (error) {
            showNotification('Erro ao criar evento', 'error');
            console.error(error);
        }
    };

    if (loading) return <div className="p-4">Carregando eventos...</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-gray-900">Eventos e Cultos</h1>
                {isAdmin && (
                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                    >
                        <Plus size={20} className="mr-2" />
                        Novo Evento
                    </button>
                )}
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {events.map((event) => (
                    <Link to={`/events/${event.id}`} key={event.id} className="block bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow group">
                        <div className="flex items-start space-x-4">
                            {/* Date Box */}
                            <div className="flex-shrink-0 w-16 h-16 bg-primary-50 rounded-lg flex flex-col items-center justify-center text-primary-700 border border-primary-100 group-hover:bg-primary-100 transition-colors">
                                <span className="text-2xl font-bold leading-none">
                                    {format(new Date(event.start_time), 'dd')}
                                </span>
                                <span className="text-xs font-semibold uppercase mt-1">
                                    {format(new Date(event.start_time), 'MMM', { locale: ptBR })}
                                </span>
                            </div>

                            {/* Content */}
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start mb-1">
                                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize
                                        ${event.type === 'service' ? 'bg-blue-100 text-blue-700' :
                                            event.type === 'conference' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-700'}`}>
                                        {event.type === 'service' ? 'Culto' : event.type}
                                    </span>
                                </div>

                                <h3 className="text-lg font-bold text-gray-900 mb-1 truncate">{event.title}</h3>

                                <div className="space-y-1 text-sm text-gray-500">
                                    <div className="flex items-center">
                                        <Clock size={14} className="mr-1.5" />
                                        {format(new Date(event.start_time), "HH:mm")} - {format(new Date(event.end_time), "HH:mm")}
                                    </div>
                                    {event.location && (
                                        <div className="flex items-center truncate">
                                            <MapPin size={14} className="mr-1.5 flex-shrink-0" />
                                            {event.location}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </Link>
                ))}
            </div>

            {/* Create Event Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <h2 className="text-xl font-bold mb-4">Novo Evento</h2>
                        <form onSubmit={handleCreateEvent} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Título</label>
                                <input
                                    type="text"
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={title}
                                    onChange={e => setTitle(e.target.value)}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Início</label>
                                    <input
                                        type="datetime-local"
                                        required
                                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                        value={startTime}
                                        onChange={e => setStartTime(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Fim</label>
                                    <input
                                        type="datetime-local"
                                        required
                                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                        value={endTime}
                                        onChange={e => setEndTime(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Local</label>
                                <input
                                    type="text"
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={location}
                                    onChange={e => setLocation(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Tipo</label>
                                <select
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={type}
                                    onChange={e => setType(e.target.value as any)}
                                >
                                    <option value="service">Culto</option>
                                    <option value="conference">Conferência</option>
                                    <option value="course">Curso</option>
                                    <option value="other">Outro</option>
                                </select>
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
                                    Criar Evento
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
