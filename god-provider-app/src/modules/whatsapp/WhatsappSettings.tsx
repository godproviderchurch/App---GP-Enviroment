import { useState, useEffect } from 'react';
import { Save, RefreshCw, Smartphone, AlertCircle, CheckCircle, Send } from 'lucide-react';
import { whatsappService } from './service';
import type { WhatsappConfig } from './types';

import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function WhatsappSettings() {
    const { profile, loading: authLoading } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Protect route logic
    useEffect(() => {
        if (!authLoading && profile?.role !== 'admin') {
            navigate('/');
        }
    }, [authLoading, profile, navigate]);

    const [testing, setTesting] = useState(false);
    const [msg, setMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [testPhone, setTestPhone] = useState('');

    const [config, setConfig] = useState<WhatsappConfig>({
        id: '',
        api_url: '',
        api_token: '',
        instance_id: '',
        is_active: false,
        templates: {
            schedule_assigned: '',
            schedule_reminder: '',
            prayer_confirmation: '',
            prayer_reminder: '',
            unavailability_notice: ''
        },
        created_at: '',
        updated_at: ''
    });

    useEffect(() => {
        loadConfig();
    }, []);

    const loadConfig = async () => {
        setLoading(true);
        try {
            const data = await whatsappService.getConfig();
            if (data) {
                setConfig(data);
            }
        } catch (error) {
            console.error(error);
            setMsg({ type: 'error', text: 'Erro ao carregar configurações.' });
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setMsg(null);
        try {
            // We assume there's one config with ID (loaded in state)
            // If id is empty but we're saving, we actually want to update the single existing row if possible
            // But if we loaded successfully, we have an ID.
            if (!config.id) {
                // Determine ID if missing (shouldn't happen with correct DB seed)
                const current = await whatsappService.getConfig();
                if (current) config.id = current.id;
            }

            if (config.id) {
                await whatsappService.saveConfig(config.id, {
                    api_url: config.api_url,
                    api_token: config.api_token,
                    instance_id: config.instance_id,
                    is_active: config.is_active,
                    templates: config.templates
                });
                setMsg({ type: 'success', text: 'Configurações salvas com sucesso!' });
            } else {
                setMsg({ type: 'error', text: 'Erro crítico: Configuração não encontrada no banco.' });
            }
        } catch (error: any) {
            setMsg({ type: 'error', text: 'Erro ao salvar: ' + error.message });
        } finally {
            setSaving(false);
        }
    };

    const handleTest = async () => {
        if (!testPhone) {
            setMsg({ type: 'error', text: 'Digite um número para teste.' });
            return;
        }
        setTesting(true);
        try {
            // We'll use a manually triggered "hello" or just test one of the templates
            // Let's test a simple text or one of the templates
            const result = await whatsappService.sendNotification('schedule_reminder', testPhone, {
                event: 'TESTE DE SISTEMA',
                time: '00:00'
            });

            if (result.success) {
                setMsg({ type: 'success', text: 'Mensagem de teste enviada!' });
            } else {
                setMsg({ type: 'error', text: 'Falha no envio: ' + result.error });
            }
        } catch (error: any) {
            setMsg({ type: 'error', text: 'Erro no teste: ' + error.message });
        } finally {
            setTesting(false);
        }
    };

    const handleManualTrigger = async (type: 'schedule_reminder' | 'prayer_reminder') => {
        if (!confirm('Tem certeza que deseja enviar lembretes para TODOS os usuários agendados para AMANHÃ?')) return;

        setSaving(true);
        setMsg({ type: 'success', text: 'Iniciando envio em massa...' });

        try {
            const result = await whatsappService.sendRemindersForTomorrow(type);
            setMsg({
                type: result.success ? 'success' : 'error',
                text: result.message || 'Processo finalizado.'
            });
        } catch (error: any) {
            setMsg({ type: 'error', text: 'Erro no processo: ' + error.message });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="p-8">Carregando...</div>;

    return (
        <div className="space-y-6 max-w-4xl mx-auto pb-12">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Integração WhatsApp</h1>
                <p className="text-gray-500">Configure a API externa para envio de notificações.</p>
            </div>

            {msg && (
                <div className={`p-4 rounded-md flex items-center ${msg.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                    {msg.type === 'success' ? <CheckCircle className="w-5 h-5 mr-2" /> : <AlertCircle className="w-5 h-5 mr-2" />}
                    {msg.text}
                </div>
            )}

            <form onSubmit={handleSave} className="space-y-8">
                {/* Conexão */}
                <div className="bg-white shadow rounded-lg p-6 space-y-4">
                    <h2 className="text-lg font-medium text-gray-900 flex items-center">
                        <RefreshCw className="w-5 h-5 mr-2 text-primary-600" />
                        Conexão API
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700">Status da Integração</label>
                            <div className="mt-2 flex items-center">
                                <label className="inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="sr-only peer"
                                        checked={config.is_active}
                                        onChange={e => setConfig({ ...config, is_active: e.target.checked })}
                                    />
                                    <div className="relative w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                                    <span className="ms-3 text-sm font-medium text-gray-900">{config.is_active ? 'Ativado' : 'Desativado'}</span>
                                </label>
                            </div>
                        </div>

                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700">API URL (Webhook Endpoint)</label>
                            <input
                                type="text"
                                required
                                value={config.api_url}
                                onChange={e => setConfig({ ...config, api_url: e.target.value })}
                                placeholder="https://api.gateway.com/send"
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                            />
                            <p className="text-xs text-gray-500 mt-1">Endpoint POST que receberá o payload JSON.</p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">API Token (Opcional)</label>
                            <input
                                type="text"
                                value={config.api_token || ''}
                                onChange={e => setConfig({ ...config, api_token: e.target.value })}
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">Instance ID (Opcional)</label>
                            <input
                                type="text"
                                value={config.instance_id || ''}
                                onChange={e => setConfig({ ...config, instance_id: e.target.value })}
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                            />
                        </div>
                    </div>
                </div>

                {/* Templates */}
                <div className="bg-white shadow rounded-lg p-6 space-y-6">
                    <h2 className="text-lg font-medium text-gray-900 flex items-center">
                        <Smartphone className="w-5 h-5 mr-2 text-primary-600" />
                        Modelos de Mensagem
                    </h2>

                    <div className="border-b border-gray-200">
                        <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                            {['Automáticos', 'Manuais (Lembretes)', 'Personalizados'].map((tab) => (
                                <button
                                    key={tab}
                                    type="button"
                                    onClick={() => alert('A interface mudou. Abaixo estão todas as seções separadas para melhor organização.')}
                                    className="border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm hidden"
                                >
                                    {tab}
                                </button>
                            ))}
                            <span className="text-xs text-gray-500 py-4 italic">Configure abaixo cada categoria de mensagem.</span>
                        </nav>
                    </div>

                    {/* 1. Automáticos */}
                    <div>
                        <h3 className="text-md font-bold text-gray-800 mb-3 flex items-center">
                            <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded mr-2">Automático</span>
                            Notificações de Sistema
                        </h3>
                        <p className="text-sm text-gray-500 mb-4">Estas mensagens são enviadas automaticamente quando uma ação ocorre no sistema.</p>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Escala Confirmada (Ao escalar alguém)</label>
                                <textarea
                                    rows={2}
                                    value={config.templates.schedule_assigned}
                                    onChange={e => setConfig({
                                        ...config,
                                        templates: { ...config.templates, schedule_assigned: e.target.value }
                                    })}
                                    className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                                />
                                <p className="text-xs text-gray-500">Variáveis: {'{name}, {event}, {date}, {time}, {details}'}</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Confirmação Torre de Oração (Ao entrar no turno)</label>
                                <textarea
                                    rows={2}
                                    value={config.templates.prayer_confirmation}
                                    onChange={e => setConfig({
                                        ...config,
                                        templates: { ...config.templates, prayer_confirmation: e.target.value }
                                    })}
                                    className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                                />
                                <p className="text-xs text-gray-500">Variáveis: {'{name}, {date}, {time}'}</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Aviso de Indisponibilidade (Para Líderes)</label>
                                <textarea
                                    rows={2}
                                    value={config.templates.unavailability_notice}
                                    onChange={e => setConfig({
                                        ...config,
                                        templates: { ...config.templates, unavailability_notice: e.target.value }
                                    })}
                                    className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                                />
                                <p className="text-xs text-gray-500">Variáveis: {'{name}, {start_date}, {end_date}, {reason}'}</p>
                            </div>
                        </div>
                    </div>

                    <div className="border-t border-gray-200 my-6"></div>

                    {/* 2. Manuais / Trigger Manual */}
                    <div>
                        <h3 className="text-md font-bold text-gray-800 mb-3 flex items-center">
                            <span className="bg-orange-100 text-orange-800 text-xs font-semibold px-2.5 py-0.5 rounded mr-2">Manual / Agendado</span>
                            Lembretes Diários
                        </h3>
                        <p className="text-sm text-gray-500 mb-4">
                            Devido a limitações do banco de dados, estes lembretes precisam ser disparados manualmente.
                            Para enviar, clique em "Enviar Agora".
                        </p>

                        <div className="space-y-6">
                            <div className="bg-orange-50 p-4 rounded-md border border-orange-100">
                                <div className="flex justify-between items-start mb-2">
                                    <label className="block text-sm font-bold text-gray-900">Lembrete de Escala (Para amanhã)</label>
                                    <button
                                        type="button"
                                        onClick={() => handleManualTrigger('schedule_reminder')}
                                        className="text-xs bg-orange-600 text-white px-3 py-1.5 rounded hover:bg-orange-700 font-medium transition-colors"
                                    >
                                        Enviar Agora
                                    </button>
                                </div>
                                <textarea
                                    rows={2}
                                    value={config.templates.schedule_reminder}
                                    onChange={e => setConfig({
                                        ...config,
                                        templates: { ...config.templates, schedule_reminder: e.target.value }
                                    })}
                                    className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                                />
                                <p className="text-xs text-gray-500 mt-1">Variáveis: {'{event}, {time}'}</p>
                            </div>

                            <div className="bg-orange-50 p-4 rounded-md border border-orange-100">
                                <div className="flex justify-between items-start mb-2">
                                    <label className="block text-sm font-bold text-gray-900">Lembrete Torre de Oração (Para amanhã)</label>
                                    <button
                                        type="button"
                                        onClick={() => handleManualTrigger('prayer_reminder')}
                                        className="text-xs bg-orange-600 text-white px-3 py-1.5 rounded hover:bg-orange-700 font-medium transition-colors"
                                    >
                                        Enviar Agora
                                    </button>
                                </div>
                                <textarea
                                    rows={2}
                                    value={config.templates.prayer_reminder}
                                    onChange={e => setConfig({
                                        ...config,
                                        templates: { ...config.templates, prayer_reminder: e.target.value }
                                    })}
                                    className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                                />
                                <p className="text-xs text-gray-500 mt-1">Variáveis: {'{time}'}</p>
                            </div>
                        </div>
                    </div>

                    <div className="border-t border-gray-200 my-6"></div>

                    {/* 3. Personalizados */}
                    <div>
                        <h3 className="text-md font-bold text-gray-800 mb-3 flex items-center">
                            <span className="bg-purple-100 text-purple-800 text-xs font-semibold px-2.5 py-0.5 rounded mr-2">Personalizado</span>
                            Modelos Extras
                        </h3>
                        <p className="text-sm text-gray-500 mb-4">Crie modelos adicionais para uso futuro ou disparos específicos via API.</p>

                        <div className="space-y-4">
                            {Object.entries(config.templates).map(([key, value]) => {
                                // Skip default keys
                                const isDefault = ['schedule_assigned', 'schedule_reminder', 'prayer_confirmation', 'prayer_reminder', 'unavailability_notice'].includes(key);
                                if (isDefault) return null;

                                return (
                                    <div key={key} className="bg-gray-50 p-3 rounded border border-gray-200 relative group">
                                        <div className="mb-2 flex justify-between items-center">
                                            <span className="text-sm font-bold text-gray-700">{key}</span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const newTemplates = { ...config.templates };
                                                    delete newTemplates[key];
                                                    setConfig({ ...config, templates: newTemplates });
                                                }}
                                                className="text-red-500 hover:text-red-700 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                Remover
                                            </button>
                                        </div>
                                        <textarea
                                            rows={2}
                                            value={value}
                                            onChange={e => setConfig({
                                                ...config,
                                                templates: { ...config.templates, [key]: e.target.value }
                                            })}
                                            className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                                        />
                                    </div>
                                );
                            })}

                            <div className="flex gap-2 items-end bg-gray-50 p-3 rounded border border-dashed border-gray-300">
                                <div className="flex-1">
                                    <label className="block text-xs text-gray-500 mb-1">Novo identificador (sem espaços)</label>
                                    <input
                                        type="text"
                                        placeholder="ex: aviso_geral"
                                        id="new_template_key"
                                        className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                                    />
                                </div>
                                <div className="flex-[2]">
                                    <label className="block text-xs text-gray-500 mb-1">Template</label>
                                    <input
                                        type="text"
                                        placeholder="Mensagem..."
                                        id="new_template_value"
                                        className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const keyInput = document.getElementById('new_template_key') as HTMLInputElement;
                                        const valInput = document.getElementById('new_template_value') as HTMLInputElement;
                                        const key = keyInput.value.trim().toLowerCase().replace(/\s+/g, '_');
                                        const val = valInput.value;

                                        if (!key || !val) return;
                                        if (config.templates[key]) {
                                            alert('Chave já existe!');
                                            return;
                                        }

                                        setConfig({
                                            ...config,
                                            templates: { ...config.templates, [key]: val }
                                        });

                                        keyInput.value = '';
                                        valInput.value = '';
                                    }}
                                    className="px-3 py-2 bg-purple-600 text-white rounded text-sm hover:bg-purple-700"
                                >
                                    Adicionar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-end">
                    <button
                        type="submit"
                        disabled={saving}
                        className="flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none disabled:opacity-50"
                    >
                        <Save className="w-4 h-4 mr-2" />
                        {saving ? 'Salvando...' : 'Salvar Configurações'}
                    </button>
                </div>
            </form>

            <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 mt-8">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Teste de Envio</h3>
                <div className="flex gap-4">
                    <input
                        type="text"
                        placeholder="Número (Ex: 5511999999999)"
                        className="flex-1 rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm p-2 border"
                        value={testPhone}
                        onChange={e => setTestPhone(e.target.value)}
                    />
                    <button
                        onClick={handleTest}
                        disabled={testing || !config.is_active}
                        className="flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none disabled:opacity-50"
                    >
                        <Send className="w-4 h-4 mr-2" />
                        {testing ? 'Enviando...' : 'Enviar Teste'}
                    </button>
                </div>
                {!config.is_active && <p className="text-xs text-red-500 mt-2">Ative a integração para testar.</p>}
            </div>
        </div>
    );
}
