import { createContext, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface Profile {
    id: string;
    email: string;
    full_name: string | null;
    role: 'admin' | 'leader' | 'coordinator' | 'volunteer' | 'member';
    approved: boolean;
    must_change_password: boolean;
    led_ministry_ids: string[] | null;
}

interface AuthContextType {
    session: Session | null;
    user: User | null;
    profile: Profile | null;
    loading: boolean;
    signOut: () => Promise<void>;
    isAdmin: boolean;
    isLeader: boolean;
    isCoordinator: boolean;
    isVolunteer: boolean;
    canManageMinistry: (ministryId: string) => boolean;
}

const AuthContext = createContext<AuthContextType>({
    session: null,
    user: null,
    profile: null,
    loading: true,
    signOut: async () => { },
    isAdmin: false,
    isLeader: false,
    isCoordinator: false,
    isVolunteer: false,
    canManageMinistry: () => false,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Get initial session
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
            setUser(session?.user ?? null);
            if (session?.user) {
                fetchProfile(session.user.id);
            } else {
                setLoading(false);
            }
        });

        // Listen for changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session);
            setUser(session?.user ?? null);
            if (session?.user) {
                fetchProfile(session.user.id);
            } else {
                setProfile(null);
                setLoading(false);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    const fetchProfile = async (userId: string) => {
        try {
            const { data, error } = await supabase
                .from('users')
                .select('*')
                .eq('id', userId)
                .single();

            if (error) {
                console.error('Error fetching profile:', error);
            } else {
                setProfile(data);
            }
        } catch (error) {
            console.error('Unexpected error fetching profile:', error);
        } finally {
            setLoading(false);
        }
    };

    const signOut = async () => {
        await supabase.auth.signOut();
        setProfile(null);
    };

    const isAdmin = profile?.role === 'admin';
    const isLeader = profile?.role === 'leader' || isAdmin;
    const isCoordinator = profile?.role === 'coordinator' || isLeader;
    const isVolunteer = profile?.role === 'volunteer' || isCoordinator;

    // Verifica se o usuário pode gerenciar um ministério específico
    const canManageMinistry = (ministryId: string): boolean => {
        if (isAdmin) return true; // Admin gerencia tudo
        if (!profile || profile.role !== 'leader') return false; // Apenas leaders (além de admin)
        if (!profile.led_ministry_ids || profile.led_ministry_ids.length === 0) return false;
        return profile.led_ministry_ids.includes(ministryId);
    };

    return (
        <AuthContext.Provider value={{
            session,
            user,
            profile,
            loading,
            signOut,
            isAdmin,
            isLeader,
            isCoordinator,
            isVolunteer,
            canManageMinistry
        }}>
            {children}
        </AuthContext.Provider>
    );
}
