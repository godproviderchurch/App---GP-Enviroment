-- MIGRATION: 2025-12-18_1100_00_INTEGRACAO_WHATSAPP.sql
-- DESCRIPTION: Cria tabelas para configuração e logs da integração com WhatsApp

-- 1. Table: whatsapp_config
CREATE TABLE IF NOT EXISTS public.whatsapp_config (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    api_url text NOT NULL,
    api_token text,
    instance_id text,
    is_active boolean DEFAULT false,
    templates jsonb DEFAULT '{
        "schedule_assigned": "Olá {name}, você foi escalado para {event} no dia {date} às {time}. Detalhes: {details}",
        "schedule_reminder": "Lembrete: Amanhã você tem escala em {event} às {time}.",
        "prayer_confirmation": "Olá {name}, seu horário na Torre de Oração foi confirmado para {date} às {time}.",
        "prayer_reminder": "Lembrete: Amanhã é seu dia de oração às {time}. Não esqueça!",
        "unavailability_notice": "Aviso de Indisponibilidade: {name} não poderá servir de {start_date} a {end_date}. Motivo: {reason}"
    }'::jsonb,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.whatsapp_config ENABLE ROW LEVEL SECURITY;

-- 2. Table: whatsapp_logs
CREATE TABLE IF NOT EXISTS public.whatsapp_logs (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    trigger_type text NOT NULL, -- schedule_assigned, reminder, etc.
    target_phone text,
    payload jsonb,
    response_status int,
    response_body jsonb,
    status text, -- success, error
    error_message text,
    created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.whatsapp_logs ENABLE ROW LEVEL SECURITY;

-- 3. Policies
-- Only Admins can manage config
DROP POLICY IF EXISTS "Admins manage whatsapp config" ON public.whatsapp_config;
CREATE POLICY "Admins manage whatsapp config" ON public.whatsapp_config
    FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- Only Admins can view logs (for now)
DROP POLICY IF EXISTS "Admins view whatsapp logs" ON public.whatsapp_logs;
CREATE POLICY "Admins view whatsapp logs" ON public.whatsapp_logs
    FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- Logs can be inserted by authenticated users (serverside logic context usually, but if client triggers it, they need insert)
DROP POLICY IF EXISTS "Users can insert logs" ON public.whatsapp_logs;
CREATE POLICY "Users can insert logs" ON public.whatsapp_logs
    FOR INSERT TO authenticated
    WITH CHECK (true);

-- Grant permissions
GRANT ALL ON public.whatsapp_config TO authenticated;
GRANT ALL ON public.whatsapp_logs TO authenticated;

-- 4. Initial Seed
INSERT INTO public.whatsapp_config (api_url, is_active)
SELECT '', false
WHERE NOT EXISTS (SELECT 1 FROM public.whatsapp_config);

DO $$ 
BEGIN
  RAISE NOTICE 'Tabelas de Integração WhatsApp Criadas com Sucesso!';
END $$;
