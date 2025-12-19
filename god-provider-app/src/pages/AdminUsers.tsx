import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';
import type { Ministry } from '../types';
import { Link } from 'react-router-dom';
import { Search, Trash2, Key, UserPlus, X, Users as UsersIcon, Shield, Ticket, Plus } from 'lucide-react';

interface UserData {
    id: string;
    email: string;
    full_name: string;
    role: string;
    approved: boolean;
    created_at: string;
    ministries?: { ministry_id: string; ministry: { name: string } }[];
}

interface Role {
    name: string;
    label: string;
    color?: string;
}

interface AccessCode {
    id: string;
    code: string;
    description: string;
    active: boolean;
    created_at: string;
}

export default function AdminUsers() {
    const { isAdmin } = useAuth();
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const [users, setUsers] = useState<UserData[]>([]);
    const [ministries, setMinistries] = useState<Ministry[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    // Password Reset Modal
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
    const [newPassword, setNewPassword] = useState('');

    // Create User Modal
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newUser, setNewUser] = useState({
        email: '',
        password: '',
        full_name: '',
        role: 'member',
        led_ministry_ids: [] as string[]
    });

    // Ministries Modal
    const [showMinistriesModal, setShowMinistriesModal] = useState(false);
    const [selectedUserForMinistries, setSelectedUserForMinistries] = useState<UserData | null>(null);
    const [userMinistries, setUserMinistries] = useState<string[]>([]);

    const [roles, setRoles] = useState<Role[]>([]);

    // Access Codes
    const [accessCodes, setAccessCodes] = useState<AccessCode[]>([]);
    const [showCodesModal, setShowCodesModal] = useState(false);
    const [showCreateCodeModal, setShowCreateCodeModal] = useState(false);
    const [newCode, setNewCode] = useState({ code: '', description: '' });

    // Batch Creation State
    const [showBatchModal, setShowBatchModal] = useState(false);
    const [batchProcessing, setBatchProcessing] = useState(false);
    const [batchUsers, setBatchUsers] = useState<{
        id: number;
        full_name: string;
        email: string;
        password: string;
        role: string;
        status: 'pending' | 'success' | 'error';
        message?: string;
    }[]>([{ id: Date.now(), full_name: '', email: '', password: '', role: 'member', status: 'pending' }]);

    const addBatchRow = () => {
        setBatchUsers([...batchUsers, { id: Date.now(), full_name: '', email: '', password: '', role: 'member', status: 'pending' }]);
    };

    const removeBatchRow = (id: number) => {
        if (batchUsers.length > 1) {
            setBatchUsers(batchUsers.filter(u => u.id !== id));
        }
    };

    const handleBatchCreate = async () => {
        if (!await confirm({
            title: 'Iniciar Cadastro em Lote',
            message: 'Deseja iniciar o processamento? Isso pode levar alguns instantes.',
            confirmText: 'Iniciar',
            cancelText: 'Cancelar',
            type: 'info'
        })) return;

        setBatchProcessing(true);
        const results = [...batchUsers];

        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
        const tempSupabase = createClient(supabaseUrl, supabaseKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false
            }
        });

        let successCount = 0;

        for (let i = 0; i < results.length; i++) {
            const user = results[i];
            if (user.status === 'success') continue; // Skip already created

            if (!user.email || !user.password || !user.full_name) {
                user.status = 'error';
                user.message = 'Dados incompletos';
                setBatchUsers([...results]);
                continue;
            }

            try {
                const { data, error } = await tempSupabase.auth.signUp({
                    email: user.email,
                    password: user.password,
                    options: {
                        data: {
                            full_name: user.full_name,
                            role: user.role,
                            approved: true,
                            must_change_password: true
                        }
                    }
                });

                if (error) {
                    if (error.message.includes('already registered')) {
                        throw new Error('Email já em uso');
                    }
                    throw error;
                }

                if (data.user) {
                    user.status = 'success';
                    user.message = 'Criado com sucesso';
                    successCount++;
                }
            } catch (err: any) {
                user.status = 'error';
                user.message = err.message || 'Erro ao criar';
            }
            setBatchUsers([...results]);
        }

        setBatchProcessing(false);
        if (successCount > 0) {
            fetchUsers();
            showNotification(`${successCount} usuários criados com sucesso!`);
        }
    };

    useEffect(() => {
        if (isAdmin) {
            fetchUsers();
            fetchMinistries();
            fetchRoles();
            fetchAccessCodes();
        }
    }, [isAdmin]);

    const fetchRoles = async () => {
        try {
            const { data, error } = await supabase
                .from('roles')
                .select('name, label, color')
                .order('label');

            if (error) throw error;
            setRoles(data || []);
        } catch (error) {
            console.error('Error fetching roles:', error);
        }
    };

    const fetchUsers = async () => {
        try {
            const { data, error } = await supabase
                .from('users')
                .select(`
          *,
          ministries:ministry_members(
            ministry_id,
            ministry:ministries(name)
          )
        `)
                .order('full_name');

            if (error) throw error;
            setUsers(data || []);
        } catch (error) {
            console.error('Error fetching users:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchMinistries = async () => {
        try {
            const { data, error } = await supabase
                .from('ministries')
                .select('*')
                .eq('active', true)
                .order('name');

            if (error) throw error;
            setMinistries(data || []);
        } catch (error) {
            console.error('Error fetching ministries:', error);
        }
    };

    const fetchAccessCodes = async () => {
        try {
            const { data, error } = await supabase
                .from('access_codes')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setAccessCodes(data || []);
        } catch (error) {
            console.error('Error fetching access codes:', error);
        }
    };

    const handleCreateAccessCode = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const { error } = await supabase
                .from('access_codes')
                .insert([{
                    code: newCode.code.toUpperCase(),
                    description: newCode.description
                }]);

            if (error) throw error;
            showNotification('Código criado com sucesso!');
            setShowCreateCodeModal(false);
            setNewCode({ code: '', description: '' });
            fetchAccessCodes();
        } catch (error: any) {
            console.error(error);
            showNotification('Erro ao criar código: ' + error.message, 'error');
        }
    };

    const handleToggleCodeStatus = async (codeId: string, currentStatus: boolean) => {
        try {
            const { error } = await supabase
                .from('access_codes')
                .update({ active: !currentStatus })
                .eq('id', codeId);

            if (error) throw error;
            fetchAccessCodes();
        } catch (error) {
            console.error(error);
            showNotification('Erro ao atualizar status do código', 'error');
        }
    };

    const handleDeleteAccessCode = async (codeId: string) => {
        if (!await confirm({
            title: 'Deletar Código',
            message: 'Tem certeza que deseja deletar este código?',
            confirmText: 'Sim, Deletar',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;
        try {
            const { error } = await supabase
                .from('access_codes')
                .delete()
                .eq('id', codeId);

            if (error) throw error;
            fetchAccessCodes();
        } catch (error) {
            console.error(error);
            showNotification('Erro ao deletar código', 'error');
        }
    };

    const handleCreateUser = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            // 1. Cria um cliente Supabase TEMPORÁRIO apenas para criar o usuário
            // Isso evita que o admin (você) seja deslogado
            const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
            const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

            const tempSupabase = createClient(supabaseUrl, supabaseKey, {
                auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                    detectSessionInUrl: false
                }
            });

            // 2. Cria o usuário usando o cliente temporário (Método Oficial)
            const { data, error } = await tempSupabase.auth.signUp({
                email: newUser.email,
                password: newUser.password,
                options: {
                    data: {
                        full_name: newUser.full_name,
                        role: newUser.role,
                        approved: true, // Já aprovado
                        must_change_password: true // Senha temporária, força troca no primeiro login
                    }
                }
            });

            if (error) {
                console.error(error);
                if (error.message.includes('already registered') || error.message.includes('já está cadastrado')) {
                    showNotification('Este e-mail já está em uso.', 'error');
                } else {
                    showNotification('Erro ao criar usuário: ' + error.message, 'error');
                }
                return;
            }

            if (data.user) {
                // Se o usuário é líder, atualizar ministérios liderados
                if (newUser.role === 'leader' && newUser.led_ministry_ids.length > 0) {
                    await supabase
                        .from('users')
                        .update({ led_ministry_ids: newUser.led_ministry_ids })
                        .eq('id', data.user.id);
                }

                showNotification('Usuário criado com sucesso! Use a senha temporária para o primeiro acesso.');
                setShowCreateModal(false);
                setNewUser({ email: '', password: '', full_name: '', role: 'member', led_ministry_ids: [] });

                // Pequeno delay para o trigger do banco rodar
                setTimeout(() => {
                    fetchUsers();
                }, 1000);
            }
        } catch (error: any) {
            console.error('Create user error:', error);
            showNotification('Erro inesperado: ' + error.message, 'error');
        }
    };

    const handleApproveUser = async (userId: string) => {
        try {
            const { error } = await supabase.rpc('admin_update_user_approval', {
                target_user_id: userId,
                is_approved: true
            });

            if (error) throw error;
            fetchUsers();
            showNotification('Usuário aprovado com sucesso!');
        } catch (error) {
            console.error('Error approving user:', error);
            showNotification('Erro ao aprovar usuário.', 'error');
        }
    };

    const handleRoleChange = async (userId: string, newRole: string) => {
        try {
            const { error } = await supabase.rpc('admin_update_user_role', {
                target_user_id: userId,
                new_role: newRole
            });

            if (error) throw error;
            fetchUsers();
            showNotification('Cargo atualizado com sucesso!');
        } catch (error) {
            console.error('Error updating role:', error);
            showNotification('Erro ao atualizar cargo', 'error');
        }
    };

    const handleDeleteUser = async (userId: string) => {
        if (!await confirm({
            title: 'Deletar Usuário',
            message: 'ATENÇÃO: Isso removerá o usuário do sistema. Tem certeza?',
            confirmText: 'Sim, Deletar',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;

        try {
            const { error } = await supabase.rpc('admin_delete_user', { target_user_id: userId });

            if (error) {
                console.error(error);
                showNotification('Erro ao deletar usuário. Verifique se você rodou o script de admin no Supabase.', 'error');
            } else {
                showNotification('Usuário deletado com sucesso!');
                fetchUsers();
            }
        } catch (error) {
            showNotification('Erro ao processar solicitação.', 'error');
        }
    };

    const handlePasswordReset = async () => {
        if (!selectedUser || !newPassword) return;

        try {
            // Reset password using RPC
            const { error } = await supabase.rpc('admin_update_password', {
                target_user_id: selectedUser.id,
                new_password: newPassword
            });

            if (error) {
                console.error(error);
                showNotification('Erro ao alterar senha. Verifique se você rodou o script de admin no Supabase.', 'error');
                return;
            }

            // Set flag to force password change on next login
            const { error: flagError } = await supabase
                .from('users')
                .update({ must_change_password: true })
                .eq('id', selectedUser.id);

            if (flagError) {
                console.error('Error setting password change flag:', flagError);
            }

            showNotification('Senha alterada com sucesso! O usuário precisará alterar a senha no próximo login.');
            setShowPasswordModal(false);
            setNewPassword('');
            setSelectedUser(null);
        } catch (error) {
            showNotification('Erro ao processar solicitação.', 'error');
        }
    };

    const openMinistriesModal = async (user: UserData) => {
        setSelectedUserForMinistries(user);
        const currentMinistries = user.ministries?.map(m => m.ministry_id) || [];
        setUserMinistries(currentMinistries);
        setShowMinistriesModal(true);
    };

    const handleToggleMinistry = async (ministryId: string) => {
        if (!selectedUserForMinistries) return;

        const isCurrentlyMember = userMinistries.includes(ministryId);

        try {
            if (isCurrentlyMember) {
                // Remove do ministério
                const { error } = await supabase
                    .from('ministry_members')
                    .delete()
                    .eq('user_id', selectedUserForMinistries.id)
                    .eq('ministry_id', ministryId);

                if (error) throw error;
                setUserMinistries(prev => prev.filter(id => id !== ministryId));
            } else {
                // Adiciona ao ministério
                const { error } = await supabase
                    .from('ministry_members')
                    .insert([{
                        user_id: selectedUserForMinistries.id,
                        ministry_id: ministryId,
                        role_type: 'volunteer'
                    }]);

                if (error) throw error;
                setUserMinistries(prev => [...prev, ministryId]);
            }
        } catch (error) {
            showNotification('Erro ao atualizar ministérios', 'error');
        }
    };

    const closeMinistriesModal = () => {
        setShowMinistriesModal(false);
        setSelectedUserForMinistries(null);
        setUserMinistries([]);
        fetchUsers(); // Atualiza a lista
    };

    const filteredUsers = users.filter(user =>
        user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const getRoleColor = (roleName: string) => {
        const role = roles.find(r => r.name === roleName);
        return role?.color || '#64748b'; // Default gray
    };

    if (!isAdmin) return <div className="p-4">Acesso negado.</div>;
    if (loading) return <div className="p-4">Carregando usuários...</div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col xl:flex-row xl:justify-between xl:items-center gap-4">
                <h1 className="text-2xl font-bold text-gray-900">Gerenciamento de Usuários</h1>
                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                    <div className="text-sm text-gray-500 text-center sm:text-left sm:mr-2 w-full sm:w-auto">
                        Total: {users.length} usuários
                    </div>
                    <Link
                        to="/admin/roles"
                        className="flex items-center justify-center px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                        <Shield size={20} className="mr-2" />
                        <span className="whitespace-nowrap">Cargos</span>
                    </Link>
                    <button
                        onClick={() => setShowCodesModal(true)}
                        className="flex items-center justify-center px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                        <Ticket size={20} className="mr-2" />
                        <span className="whitespace-nowrap">Códigos</span>
                    </button>
                    <button
                        onClick={() => setShowBatchModal(true)}
                        className="flex items-center justify-center px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                        <UsersIcon size={20} className="mr-2" />
                        <span className="whitespace-nowrap">Criar em Lote</span>
                    </button>
                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="flex items-center justify-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                    >
                        <UserPlus size={20} className="mr-2" />
                        <span className="whitespace-nowrap">Novo Usuário</span>
                    </button>
                </div>
            </div>

            {/* Search Bar */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search size={20} className="text-gray-400" />
                    </div>
                    <input
                        type="text"
                        className="block w-full pl-10 rounded-md border-gray-300 border p-2 focus:ring-primary-500 focus:border-primary-500"
                        placeholder="Buscar por nome ou email..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* Users List */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Usuário</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cargo</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ministérios</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Ações</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredUsers.map((user) => (
                                <tr key={user.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center">
                                            <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold">
                                                {user.full_name?.charAt(0) || 'U'}
                                            </div>
                                            <div className="ml-4">
                                                <div className="text-sm font-medium text-gray-900">
                                                    {user.full_name}
                                                    {!user.approved && (
                                                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                                                            Pendente
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-sm text-gray-500">{user.email}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <select
                                            value={user.role}
                                            onChange={(e) => handleRoleChange(user.id, e.target.value)}
                                            className="text-sm rounded-full px-3 py-1 font-semibold border-0 cursor-pointer text-white"
                                            style={{ backgroundColor: getRoleColor(user.role) }}
                                        >
                                            {roles.map(role => (
                                                <option key={role.name} value={role.name} className="text-gray-900 bg-white">
                                                    {role.label}
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                    <td className="px-6 py-4">
                                        <button
                                            onClick={() => openMinistriesModal(user)}
                                            className="flex items-center text-sm text-primary-600 hover:text-primary-700"
                                        >
                                            <UsersIcon size={16} className="mr-1" />
                                            {user.ministries && user.ministries.length > 0
                                                ? `${user.ministries.length} ministério(s)`
                                                : 'Adicionar'}
                                        </button>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        {!user.approved && (
                                            <button
                                                onClick={() => handleApproveUser(user.id)}
                                                className="text-green-600 hover:text-green-900 mr-4 font-bold"
                                                title="Aprovar Acesso"
                                            >
                                                Aprovar
                                            </button>
                                        )}
                                        <button
                                            onClick={() => {
                                                setSelectedUser(user);
                                                setShowPasswordModal(true);
                                            }}
                                            className="text-indigo-600 hover:text-indigo-900 mr-4"
                                            title="Alterar Senha"
                                        >
                                            <Key size={18} />
                                        </button>
                                        <button
                                            onClick={() => handleDeleteUser(user.id)}
                                            className="text-red-600 hover:text-red-900"
                                            title="Deletar Usuário"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Password Reset Modal */}
            {showPasswordModal && selectedUser && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <h2 className="text-xl font-bold mb-4">Alterar Senha</h2>
                        <p className="text-sm text-gray-600 mb-4">
                            Definindo nova senha para <strong>{selectedUser.full_name}</strong>
                        </p>

                        <input
                            type="text"
                            className="block w-full rounded-md border-gray-300 border p-2 mb-4"
                            placeholder="Nova senha"
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                        />

                        <div className="flex justify-end space-x-3">
                            <button
                                onClick={() => {
                                    setShowPasswordModal(false);
                                    setNewPassword('');
                                    setSelectedUser(null);
                                }}
                                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handlePasswordReset}
                                disabled={!newPassword}
                                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                            >
                                Salvar Nova Senha
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Ministries Modal */}
            {showMinistriesModal && selectedUserForMinistries && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Ministérios</h2>
                            <button onClick={closeMinistriesModal} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <p className="text-sm text-gray-600 mb-4">
                            Gerenciar ministérios de <strong>{selectedUserForMinistries.full_name}</strong>
                        </p>

                        <div className="space-y-2 max-h-96 overflow-y-auto">
                            {ministries.map(ministry => {
                                const isMember = userMinistries.includes(ministry.id);
                                return (
                                    <label
                                        key={ministry.id}
                                        className={`flex items-center p-3 rounded-lg border-2 cursor-pointer transition-colors
                      ${isMember ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:border-gray-300'}`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isMember}
                                            onChange={() => handleToggleMinistry(ministry.id)}
                                            className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                                        />
                                        <span className="ml-3 text-sm font-medium text-gray-900">
                                            {ministry.name}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>

                        <div className="flex justify-end mt-6">
                            <button
                                onClick={closeMinistriesModal}
                                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                            >
                                Concluído
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Create User Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Novo Usuário</h2>
                            <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateUser} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Nome Completo</label>
                                <input
                                    type="text"
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={newUser.full_name}
                                    onChange={e => setNewUser({ ...newUser, full_name: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Email</label>
                                <input
                                    type="email"
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={newUser.email}
                                    onChange={e => setNewUser({ ...newUser, email: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Senha</label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={newUser.password}
                                    onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Cargo Inicial</label>
                                <select
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={newUser.role}
                                    onChange={e => setNewUser({ ...newUser, role: e.target.value })}
                                >
                                    {roles.map(role => (
                                        <option key={role.name} value={role.name}>{role.label}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Ministérios Liderados - Aparece apenas para Líderes */}
                            {newUser.role === 'leader' && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Ministérios que este líder gerenciará
                                    </label>
                                    <div className="border rounded-md p-3 max-h-40 overflow-y-auto bg-gray-50">
                                        {ministries.length === 0 && (
                                            <p className="text-sm text-gray-500">Nenhum ministério cadastrado</p>
                                        )}
                                        {ministries.map(ministry => (
                                            <label key={ministry.id} className="flex items-center space-x-2 py-1 hover:bg-gray-100 px-2 rounded cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={newUser.led_ministry_ids.includes(ministry.id)}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setNewUser({
                                                                ...newUser,
                                                                led_ministry_ids: [...newUser.led_ministry_ids, ministry.id]
                                                            });
                                                        } else {
                                                            setNewUser({
                                                                ...newUser,
                                                                led_ministry_ids: newUser.led_ministry_ids.filter(id => id !== ministry.id)
                                                            });
                                                        }
                                                    }}
                                                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                                />
                                                <span className="text-sm text-gray-700">{ministry.name}</span>
                                            </label>
                                        ))}
                                    </div>
                                    <p className="mt-1 text-xs text-gray-500">
                                        Selecione quais ministérios este líder poderá gerenciar escalas
                                    </p>
                                </div>
                            )}

                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                                >
                                    Criar Usuário
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Access Codes Modal */}
            {showCodesModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-2xl w-full p-6 max-h-[80vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Códigos de Acesso</h2>
                            <button onClick={() => setShowCodesModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <p className="text-sm text-gray-600 mb-4">
                            Gerencie os códigos que permitem novos usuários se cadastrarem no sistema.
                        </p>

                        <button
                            onClick={() => setShowCreateCodeModal(true)}
                            className="mb-4 flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                        >
                            <UserPlus size={18} className="mr-2" />
                            Criar Novo Código
                        </button>

                        <div className="space-y-3">
                            {accessCodes.length > 0 ? (
                                accessCodes.map((code) => (
                                    <div key={code.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                                        <div className="flex-1">
                                            <div className="flex items-center space-x-3">
                                                <span className="font-mono font-bold text-lg text-primary-600">
                                                    {code.code}
                                                </span>
                                                <span className={`text-xs px-2 py-1 rounded-full font-medium ${code.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                                                    {code.active ? 'Ativo' : 'Inativo'}
                                                </span>
                                            </div>
                                            {code.description && (
                                                <p className="text-sm text-gray-600 mt-1">{code.description}</p>
                                            )}
                                            <p className="text-xs text-gray-400 mt-1">
                                                Criado em {new Date(code.created_at).toLocaleDateString('pt-BR')}
                                            </p>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <button
                                                onClick={() => handleToggleCodeStatus(code.id, code.active)}
                                                className={`px-3 py-1 rounded-md text-sm font-medium ${code.active ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200' : 'bg-green-100 text-green-700 hover:bg-green-200'}`}
                                            >
                                                {code.active ? 'Desativar' : 'Ativar'}
                                            </button>
                                            <button
                                                onClick={() => handleDeleteAccessCode(code.id)}
                                                className="text-red-600 hover:text-red-900 p-2"
                                                title="Deletar Código"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p className="text-center text-gray-500 py-8">Nenhum código cadastrado.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Create Access Code Modal */}
            {showCreateCodeModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Criar Código de Acesso</h2>
                            <button onClick={() => setShowCreateCodeModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateAccessCode} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Código</label>
                                <input
                                    type="text"
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2 uppercase font-mono"
                                    value={newCode.code}
                                    onChange={e => setNewCode({ ...newCode, code: e.target.value.toUpperCase() })}
                                    placeholder="Ex: IGREJA2025"
                                />
                                <p className="mt-1 text-xs text-gray-500">
                                    Use letras e números sem espaços
                                </p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Descrição (opcional)</label>
                                <input
                                    type="text"
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={newCode.description}
                                    onChange={e => setNewCode({ ...newCode, description: e.target.value })}
                                    placeholder="Ex: Código para novos membros 2025"
                                />
                            </div>

                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateCodeModal(false)}
                                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                                >
                                    Criar Código
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Batch Registration Modal */}
            {showBatchModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-4xl w-full p-6 max-h-[90vh] flex flex-col">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Cadastro em Lote</h2>
                            <button onClick={() => !batchProcessing && setShowBatchModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <div className="bg-blue-50 p-3 rounded-lg mb-4 text-sm text-blue-800">
                            Adicione os usuários que deseja cadastrar. Eles serão criados com acesso "Membro" e aprovados automaticamente.
                        </div>

                        <div className="flex-1 overflow-y-auto mb-4 border rounded-lg">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50 sticky top-0">
                                    <tr>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase w-1/4">Nome Completo</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase w-1/4">Email</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase w-1/4">Senha</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                                        <th className="px-4 py-2 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {batchUsers.map((user, index) => (
                                        <tr key={user.id} className={user.status === 'success' ? 'bg-green-50' : user.status === 'error' ? 'bg-red-50' : ''}>
                                            <td className="px-4 py-2">
                                                <input
                                                    type="text"
                                                    className="w-full border-gray-300 rounded-md text-sm p-1 border"
                                                    value={user.full_name}
                                                    onChange={e => {
                                                        const newUsers = [...batchUsers];
                                                        newUsers[index].full_name = e.target.value;
                                                        setBatchUsers(newUsers);
                                                    }}
                                                    disabled={batchProcessing || user.status === 'success'}
                                                    placeholder="Nome"
                                                />
                                            </td>
                                            <td className="px-4 py-2">
                                                <input
                                                    type="email"
                                                    className="w-full border-gray-300 rounded-md text-sm p-1 border"
                                                    value={user.email}
                                                    onChange={e => {
                                                        const newUsers = [...batchUsers];
                                                        newUsers[index].email = e.target.value;
                                                        setBatchUsers(newUsers);
                                                    }}
                                                    disabled={batchProcessing || user.status === 'success'}
                                                    placeholder="email@exemplo.com"
                                                />
                                            </td>
                                            <td className="px-4 py-2">
                                                <input
                                                    type="text"
                                                    className="w-full border-gray-300 rounded-md text-sm p-1 border"
                                                    value={user.password}
                                                    onChange={e => {
                                                        const newUsers = [...batchUsers];
                                                        newUsers[index].password = e.target.value;
                                                        setBatchUsers(newUsers);
                                                    }}
                                                    disabled={batchProcessing || user.status === 'success'}
                                                    placeholder="Senha"
                                                />
                                            </td>
                                            <td className="px-4 py-2 text-xs">
                                                {user.status === 'success' && <span className="text-green-600 font-bold">Criado</span>}
                                                {user.status === 'error' && <span className="text-red-600 font-bold" title={user.message}>{user.message}</span>}
                                                {user.status === 'pending' && <span className="text-gray-400">Pendente</span>}
                                            </td>
                                            <td className="px-4 py-2">
                                                {user.status !== 'success' && !batchProcessing && batchUsers.length > 1 && (
                                                    <button onClick={() => removeBatchRow(user.id)} className="text-red-500 hover:text-red-700">
                                                        <X size={16} />
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex justify-between items-center bg-gray-50 p-4 rounded-lg">
                            <button
                                onClick={addBatchRow}
                                disabled={batchProcessing}
                                className="flex items-center text-primary-600 hover:text-primary-700 font-medium disabled:opacity-50"
                            >
                                <Plus size={20} className="mr-1" /> Adicionar Linha
                            </button>

                            <div className="space-x-3">
                                <button
                                    onClick={() => !batchProcessing && setShowBatchModal(false)}
                                    disabled={batchProcessing}
                                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-50"
                                >
                                    Fechar
                                </button>
                                <button
                                    onClick={handleBatchCreate}
                                    disabled={batchProcessing}
                                    className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 flex items-center"
                                >
                                    {batchProcessing ? 'Processando...' : 'Cadastrar Todos'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
