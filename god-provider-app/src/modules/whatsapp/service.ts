import { supabase } from '../../lib/supabase';
import type { WhatsappConfig } from './types';
import { FEATURES } from '../../config/features';
import { addDays, startOfDay, endOfDay, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// Default templates fallback
const DEFAULT_TEMPLATES = {
    schedule_assigned: "Olá {name}, você foi escalado para {event} no dia {date} às {time}. Detalhes: {details}",
    schedule_reminder: "Lembrete: Amanhã você tem escala em {event} às {time}.",
    prayer_confirmation: "Olá {name}, seu horário na Torre de Oração foi confirmado para {date} às {time}.",
    prayer_reminder: "Lembrete: Amanhã é seu dia de oração às {time}. Não esqueça!",
    unavailability_notice: "Aviso de Indisponibilidade: {name} não poderá servir de {start_date} a {end_date}. Motivo: {reason}"
};

export const whatsappService = {
    async getConfig(): Promise<WhatsappConfig | null> {
        const { data, error } = await supabase
            .from('whatsapp_config')
            .select('*')
            .single();

        if (error) {
            console.error('Error fetching whatsapp config:', error);
            return null;
        }
        return data as WhatsappConfig;
    },



    async saveConfig(id: string, updates: Partial<WhatsappConfig>) {
        // Correct implementation with ID
        const { error } = await supabase
            .from('whatsapp_config')
            .update({
                ...updates,
                updated_at: new Date().toISOString()
            })
            .eq('id', id);

        if (error) throw error;
    },

    /**
     * Replaces placeholders in the template with actual data values.
     * @param template String with {key} placeholders
     * @param data Object with keys to match placeholders
     */
    formatMessage(template: string, data: Record<string, string>): string {
        return template.replace(/{(\w+)}/g, (match, key) => {
            return typeof data[key] !== 'undefined' ? data[key] : match;
        });
    },

    async sendNotification(
        type: keyof typeof DEFAULT_TEMPLATES,
        phone: string,
        data: Record<string, string>
    ): Promise<{ success: boolean; error?: string }> {
        // 0. Check Feature Flag
        if (!FEATURES.whatsapp) {
            console.log('WhatsApp module is disabled via feature flag');
            return { success: false, error: 'Module Disabled' };
        }

        // 1. Get Config
        const config = await this.getConfig();
        if (!config || !config.is_active || !config.api_url) {
            console.log('WhatsApp integration inactive or unconfigured');
            return { success: false, error: 'Inactive or Unconfigured' };
        }

        // 2. Prepare Message
        const template = config.templates?.[type] || DEFAULT_TEMPLATES[type];
        const message = this.formatMessage(template, data);

        // 3. Send Request
        // Assuming generic Generic Webhook style: POST { number: '...', text: '...' }
        // Adjust payload based on provider if needed later.
        const payload = {
            number: phone, // Check if provider needs format 5511999999999 or 11999999999
            text: message,
            message: message, // Some APIs use 'message'
            instance_id: config.instance_id,
            token: config.api_token
        };

        let responseStatus = 0;
        let responseBody = null;
        let success = false;
        let errorMessage = '';

        try {
            const headers: HeadersInit = {
                'Content-Type': 'application/json'
            };
            if (config.api_token) {
                headers['Authorization'] = `Bearer ${config.api_token}`;
                headers['apikey'] = config.api_token; // Some APIs use apikey header
            }

            const response = await fetch(config.api_url, {
                method: 'POST',
                headers,
                body: JSON.stringify(payload)
            });

            responseStatus = response.status;
            try {
                responseBody = await response.json();
            } catch (e) {
                responseBody = { text: await response.text() };
            }

            if (response.ok) {
                success = true;
            } else {
                errorMessage = `API Error: ${response.status} ${JSON.stringify(responseBody)}`;
            }

        } catch (error: any) {
            errorMessage = error.message;
        }

        // 4. Log content
        await supabase.from('whatsapp_logs').insert({
            trigger_type: type,
            target_phone: phone,
            payload,
            response_status: responseStatus,
            response_body: responseBody,
            status: success ? 'success' : 'error',
            error_message: errorMessage ? errorMessage : null
        });

        return { success, error: errorMessage };
    }
    ,

    async sendRemindersForTomorrow(type: 'schedule_reminder' | 'prayer_reminder'): Promise<{ success: boolean; message: string }> {
        if (!FEATURES.whatsapp) return { success: false, message: 'Módulo desativado' };

        const tomorrow = addDays(new Date(), 1);
        let count = 0;
        let errors = 0;

        try {
            if (type === 'schedule_reminder') {
                // Fetch events for tomorrow
                const start = startOfDay(tomorrow).toISOString();
                const end = endOfDay(tomorrow).toISOString();

                // Get events
                const { data: events } = await supabase
                    .from('events')
                    .select('id, title, start_time')
                    .gte('start_time', start)
                    .lte('start_time', end);

                if (!events || events.length === 0) return { success: true, message: 'Nenhum evento agendado para amanhã.' };

                for (const event of events) {
                    // Get slots for this event via schedules
                    // schedules -> link event to ministry
                    // schedule_slots -> link people to schedule

                    // First get schedule IDs for this event
                    const { data: schedules } = await supabase
                        .from('schedules')
                        .select('id')
                        .eq('event_id', event.id);

                    if (!schedules) continue;

                    for (const schedule of schedules) {
                        const { data: slots } = await supabase
                            .from('schedule_slots')
                            .select('user:users(id, full_name, phone)')
                            .eq('schedule_id', schedule.id);

                        if (slots) {
                            for (const slot of slots) {
                                const user = (slot.user as any);
                                if (user && user.phone) {
                                    const res = await this.sendNotification('schedule_reminder', user.phone, {
                                        event: event.title,
                                        time: format(new Date(event.start_time), 'HH:mm')
                                    });
                                    if (res.success) count++;
                                    else errors++;
                                }
                            }
                        }
                    }
                }

            } else if (type === 'prayer_reminder') {
                // Prayer Tower Logic
                // 1. Get active week covering tomorrow
                const { data: weeks } = await supabase
                    .from('prayer_weeks')
                    .select('*')
                    .lte('start_date', tomorrow.toISOString())
                    .gte('end_date', tomorrow.toISOString());

                // Note: Logic above might be tricky if weeks aligned slightly off. 
                // Alternatively, find week where start <= tomorrow AND end >= tomorrow.
                // Or just get current active weeks.

                // Let's assume there is one active week usually.
                // Simplified: Get participants for tomorrow's day of week.
                const dayOfWeek = tomorrow.getDay(); // 0-6

                // We need to find slots for this day of week in the active week
                // If we don't strictly enforce week_id for reminders (just recurrent slot idea), 
                // we might need week_id. Let's try to get week_id from "overlaps".

                // Better approach: Get ANY active week.
                const { data: activeWeeks } = await supabase
                    .from('prayer_weeks')
                    .select('id, start_date')
                    .eq('active', true)
                    .order('start_date', { ascending: false })
                    .limit(1);

                if (activeWeeks && activeWeeks.length > 0) {
                    const weekId = activeWeeks[0].id;

                    // Get slots for tomorrow's day
                    const { data: slots } = await supabase
                        .from('prayer_slots')
                        .select(`
                            start_time,
                            participants:prayer_participants(
                                user:users(phone, full_name)
                            )
                        `)
                        .eq('week_id', weekId)
                        .eq('day_of_week', dayOfWeek);

                    if (slots) {
                        for (const slot of slots) {
                            if (slot.participants) {
                                for (const p of (slot.participants as any[])) {
                                    if (p.user && p.user.phone) {
                                        const res = await this.sendNotification('prayer_reminder', p.user.phone, {
                                            time: slot.start_time.slice(0, 5)
                                        });
                                        if (res.success) count++;
                                        else errors++;
                                    }
                                }
                            }
                        }
                    }
                } else {
                    return { success: false, message: 'Nenhuma semana de oração ativa encontrada.' };
                }
            }

            return {
                success: true,
                message: `Enviados: ${count}. Erros: ${errors}.`
            };

        } catch (error: any) {
            console.error(error);
            return { success: false, message: 'Erro interno: ' + error.message };
        }
    }
};
