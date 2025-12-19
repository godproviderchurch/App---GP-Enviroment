export interface Event {
    id: string;
    title: string;
    description: string | null;
    start_time: string;
    end_time: string;
    location: string | null;
    type: 'service' | 'conference' | 'course' | 'other';
    created_by: string;
    created_at: string;
}

export interface Ministry {
    id: string;
    name: string;
    description: string | null;
    active: boolean;
    color?: string;
}

export interface MinistryMember {
    id: string;
    user_id: string;
    ministry_id: string;
    role_type: 'leader' | 'volunteer';
    user: {
        full_name: string;
        email: string;
        phone?: string;
    };
}

export interface PrayerWeek {
    id: string;
    start_date: string;
    end_date: string;
    active: boolean;
}

export interface PrayerSlot {
    id: string;
    week_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    participants?: PrayerParticipant[];
}

export interface PrayerParticipant {
    id: string;
    slot_id: string;
    user_id: string;
    user?: {
        full_name: string;
        phone?: string;
    };
}

export interface Schedule {
    id: string;
    event_id: string;
    ministry_id: string;
    status: string;
    created_at: string;
    event?: Event;
    ministry?: Ministry;
}

export interface ScheduleSlot {
    id: string;
    schedule_id: string;
    role_id: string | null;
    user_id: string | null;
    notes: string | null;
    confirmed: boolean;
    confirmed_at: string | null;
    user?: {
        full_name: string;
        email: string;
        phone?: string;
    };
    role?: {
        name: string;
    };
}

export interface MinistryRole {
    id: string;
    ministry_id: string;
    name: string;
    created_at: string;
}

export interface UserUnavailability {
    id: string;
    user_id: string;
    start_date: string;
    end_date: string;
    reason: string | null;
    created_at: string;
    user?: {
        full_name: string;
        email: string;
        phone?: string;
    };
}
