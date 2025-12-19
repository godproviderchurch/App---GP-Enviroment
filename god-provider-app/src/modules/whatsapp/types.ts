
export interface WhatsappConfig {
    id: string;
    api_url: string;
    api_token: string | null;
    instance_id: string | null;
    is_active: boolean;
    templates: {
        schedule_assigned: string;
        schedule_reminder: string;
        prayer_confirmation: string;
        prayer_reminder: string;
        unavailability_notice: string;
        [key: string]: string;
    };
    created_at: string;
    updated_at: string;
}

export interface WhatsappLog {
    id: string;
    trigger_type: string;
    target_phone: string;
    payload: any;
    response_status?: number;
    response_body?: any;
    status: 'success' | 'error';
    error_message?: string;
    created_at: string;
}
