import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { Ministry, MinistryMember, MinistryRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { ArrowLeft, UserPlus, Trash2, Shield, User, Briefcase, Plus, X, Edit } from 'lucide-react';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';

export default function MinistryDetails() {
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { isAdmin, isLeader } = useAuth();

    const [ministry, setMinistry] = useState<Ministry | null>(null);
    const [members, setMembers] = useState<MinistryMember[]>([]);
    const [roles, setRoles] = useState<MinistryRole[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showRoleModal, setShowRoleModal] = useState(false);

    // Add Member Form
    const [emailToSearch, setEmailToSearch] = useState('');
    const [foundUser, setFoundUser] = useState<any>(null);
    const [roleType, setRoleType] = useState<'leader' | 'volunteer'>('volunteer');
    const [searchLoading, setSearchLoading] = useState(false);

    // Add Role Form
    const [newRoleName, setNewRoleName] = useState('');

    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({
        name: '',
        description: '',
        color: '#3B82F6'
    });

    useEffect(() => {
        if (id) {
            fetchMinistryDetails();
            fetchMembers();
            fetchRoles();
        }
    }, [id]);

    const fetchMinistryDetails = async () => {
        try {
            const { data, error } = await supabase
                .from('ministries')
                .select('*')
                .eq('id', id)
                .single();

            if (error) throw error;
            setMinistry(data);
            setEditForm({
                name: data.name,
                description: data.description || '',
                color: data.color || '#3B82F6'
            });
        } catch (error) {
            console.error('Error fetching ministry:', error);
            navigate('/ministries');
        }
    };

    const fetchMembers = async () => {
        try {
            const { data, error } = await supabase
                .from('ministry_members')
                .select(`
          *,
          user:users (
            full_name,
            email
          )
        `)
                .eq('ministry_id', id);

            if (error) throw error;
            setMembers(data || []);
        } catch (error) {
            console.error('Error fetching members:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchRoles = async () => {
        try {
            const { data, error } = await supabase
                .from('ministry_roles')
                .select('*')
                .eq('ministry_id', id)
                .order('name');

            if (error) throw error;
            setRoles(data || []);
        } catch (error) {
            console.error('Error fetching roles:', error);
        }
    };

    const searchUser = async () => {
        setSearchLoading(true);
        setFoundUser(null);
        try {
            const { data, error } = await supabase
                .from('users')
                .select('id, full_name, email')
                .eq('email', emailToSearch)
                .single();

            if (error) {
                showNotification('Usuário não encontrado', 'error');
            } else {
                setFoundUser(data);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setSearchLoading(false);
        }
    };

    const handleAddMember = async () => {
        if (!foundUser || !id) return;

        try {
            const { error } = await supabase
                .from('ministry_members')
                .insert([
                    {
                        ministry_id: id,
                        user_id: foundUser.id,
                        role_type: roleType
                    }
                ]);

            if (error) throw error;

            setShowAddModal(false);
            setEmailToSearch('');
            setFoundUser(null);
            fetchMembers();
        } catch (error: any) {
            if (error.code === '23505') {
                showNotification('Este usuário já faz parte deste ministério.', 'error');
            } else {
                showNotification('Erro ao adicionar membro', 'error');
            }
        }
    };

    const handleRemoveMember = async (memberId: string) => {
        if (!await confirm({
            title: 'Remover Membro',
            message: 'Tem certeza que deseja remover este membro do ministério?',
            confirmText: 'Sim, Remover',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;

        try {
            const { error } = await supabase
                .from('ministry_members')
                .delete()
                .eq('id', memberId);

            if (error) throw error;
            fetchMembers();
        } catch (error) {
            showNotification('Erro ao remover membro', 'error');
        }
    };

    const handleAddRole = async () => {
        if (!newRoleName.trim() || !id) return;

        try {
            const { error } = await supabase
                .from('ministry_roles')
                .insert([{
                    ministry_id: id,
                    name: newRoleName.trim()
                }]);

            if (error) throw error;

            setNewRoleName('');
            setShowRoleModal(false);
            fetchRoles();
        } catch (error) {
            showNotification('Erro ao adicionar função', 'error');
        }
    };

    const handleDeleteRole = async (roleId: string) => {
        if (!await confirm({
            title: 'Excluir Função',
            message: 'Tem certeza que deseja excluir esta função?',
            confirmText: 'Sim, Excluir',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;

        try {
            const { error } = await supabase
                .from('ministry_roles')
                .delete()
                .eq('id', roleId);

            if (error) throw error;
            fetchRoles();
        } catch (error) {
            showNotification('Erro ao excluir função', 'error');
        }
    };

    const handleUpdateMinistry = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const { error } = await supabase
                .from('ministries')
                .update({
                    name: editForm.name,
                    description: editForm.description,
                    color: editForm.color
                })
                .eq('id', id);

            if (error) throw error;

            setIsEditing(false);
            fetchMinistryDetails();
            showNotification('Ministério atualizado com sucesso!');
        } catch (error) {
            console.error('Error updating ministry:', error);
            showNotification('Erro ao atualizar ministério.', 'error');
        }
    };

    if (loading) return <div className="p-4">Carregando...</div>;
    if (!ministry) return <div className="p-4">Ministério não encontrado</div>;

    const canManage = isAdmin || isLeader;

    return (
        <div className="space-y-6">
            <button
                onClick={() => navigate('/ministries')}
                className="flex items-center text-gray-600 hover:text-primary-600 transition-colors"
            >
                <ArrowLeft size={20} className="mr-2" />
                Voltar para Ministérios
            </button>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100" style={{ borderLeft: `4px solid ${ministry.color || '#3B82F6'}` }}>
                {isEditing ? (
                    <form onSubmit={handleUpdateMinistry} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Nome do Ministério</label>
                            <input
                                type="text"
                                required
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                value={editForm.name}
                                onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Descrição</label>
                            <textarea
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                rows={3}
                                value={editForm.description}
                                onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Cor do Card</label>
                            <div className="flex items-center mt-1 space-x-2">
                                <input
                                    type="color"
                                    className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                                    value={editForm.color}
                                    onChange={e => setEditForm({ ...editForm, color: e.target.value })}
                                />
                                <span className="text-sm text-gray-500">{editForm.color}</span>
                            </div>
                        </div>
                        <div className="flex justify-end space-x-3">
                            <button
                                type="button"
                                onClick={() => setIsEditing(false)}
                                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                            >
                                Salvar
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="flex justify-between items-start">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900" style={{ color: ministry.color || '#111827' }}>{ministry.name}</h1>
                            <p className="text-gray-600 mt-2">{ministry.description || 'Sem descrição'}</p>
                        </div>
                        {canManage && (
                            <div className="flex space-x-2">
                                <button
                                    onClick={() => setIsEditing(true)}
                                    className="p-2 text-gray-400 hover:text-primary-600 transition-colors rounded-lg hover:bg-gray-50"
                                    title="Editar Ministério"
                                >
                                    <Edit size={20} />
                                </button>
                                <button
                                    onClick={() => setShowAddModal(true)}
                                    className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                                >
                                    <UserPlus size={20} className="mr-2" />
                                    Adicionar Membro
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Funções/Roles Section */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">Funções do Ministério</h2>
                        <p className="text-sm text-gray-500 mt-1">Defina as funções disponíveis para escalas</p>
                    </div>
                    {canManage && (
                        <button
                            onClick={() => setShowRoleModal(true)}
                            className="flex items-center px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
                        >
                            <Plus size={16} className="mr-1" />
                            Nova Função
                        </button>
                    )}
                </div>

                <div className="p-6">
                    {roles.length === 0 ? (
                        <div className="text-center text-gray-500 py-4">
                            Nenhuma função cadastrada. Adicione funções como "Vocal", "Guitarrista", "Recepção", etc.
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                            {roles.map((role) => (
                                <div
                                    key={role.id}
                                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200"
                                >
                                    <div className="flex items-center">
                                        <Briefcase size={16} className="text-gray-400 mr-2" />
                                        <span className="text-sm font-medium text-gray-900">{role.name}</span>
                                    </div>
                                    {canManage && (
                                        <button
                                            onClick={() => handleDeleteRole(role.id)}
                                            className="text-gray-400 hover:text-red-600 transition-colors"
                                            title="Excluir função"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Members Section */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-100">
                    <h2 className="text-lg font-bold text-gray-900">Membros da Equipe</h2>
                </div>

                <div className="divide-y divide-gray-100">
                    {members.length === 0 ? (
                        <div className="p-6 text-center text-gray-500">
                            Nenhum membro cadastrado neste ministério.
                        </div>
                    ) : (
                        members.map((member) => (
                            <div key={member.id} className="p-4 flex items-center justify-between hover:bg-gray-50">
                                <div className="flex items-center">
                                    <div className={`p-2 rounded-full mr-4 ${member.role_type === 'leader' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600'}`}>
                                        {member.role_type === 'leader' ? <Shield size={20} /> : <User size={20} />}
                                    </div>
                                    <div>
                                        <p className="font-medium text-gray-900">{member.user?.full_name || 'Usuário'}</p>
                                        <p className="text-sm text-gray-500 capitalize">
                                            {member.role_type === 'leader' ? 'Líder' : 'Voluntário'}
                                        </p>
                                    </div>
                                </div>

                                {canManage && (
                                    <button
                                        onClick={() => handleRemoveMember(member.id)}
                                        className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                                        title="Remover membro"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Add Member Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <h2 className="text-xl font-bold mb-4">Adicionar Membro</h2>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Buscar por Email</label>
                                <div className="flex mt-1">
                                    <input
                                        type="email"
                                        className="block w-full rounded-l-md border-gray-300 border p-2 focus:ring-primary-500 focus:border-primary-500"
                                        value={emailToSearch}
                                        onChange={e => setEmailToSearch(e.target.value)}
                                        placeholder="email@exemplo.com"
                                    />
                                    <button
                                        onClick={searchUser}
                                        disabled={searchLoading || !emailToSearch}
                                        className="bg-gray-100 px-4 py-2 border border-l-0 border-gray-300 rounded-r-md hover:bg-gray-200"
                                    >
                                        Buscar
                                    </button>
                                </div>
                            </div>

                            {foundUser && (
                                <div className="bg-green-50 p-3 rounded-md border border-green-100">
                                    <p className="text-sm font-medium text-green-800">Usuário encontrado:</p>
                                    <p className="text-sm text-green-700">{foundUser.full_name}</p>

                                    <div className="mt-4">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Função no Ministério</label>
                                        <div className="flex space-x-4">
                                            <label className="flex items-center">
                                                <input
                                                    type="radio"
                                                    checked={roleType === 'volunteer'}
                                                    onChange={() => setRoleType('volunteer')}
                                                    className="mr-2 text-primary-600 focus:ring-primary-500"
                                                />
                                                Voluntário
                                            </label>
                                            <label className="flex items-center">
                                                <input
                                                    type="radio"
                                                    checked={roleType === 'leader'}
                                                    onChange={() => setRoleType('leader')}
                                                    className="mr-2 text-primary-600 focus:ring-primary-500"
                                                />
                                                Líder
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    onClick={() => {
                                        setShowAddModal(false);
                                        setFoundUser(null);
                                        setEmailToSearch('');
                                    }}
                                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleAddMember}
                                    disabled={!foundUser}
                                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                                >
                                    Adicionar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Role Modal */}
            {showRoleModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">Nova Função</h2>
                            <button onClick={() => setShowRoleModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Nome da Função</label>
                                <input
                                    type="text"
                                    className="block w-full rounded-md border-gray-300 border p-2 focus:ring-primary-500 focus:border-primary-500"
                                    value={newRoleName}
                                    onChange={e => setNewRoleName(e.target.value)}
                                    placeholder="Ex: Vocal, Guitarrista, Recepção..."
                                    onKeyPress={e => e.key === 'Enter' && handleAddRole()}
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Esta função poderá ser atribuída nas escalas
                                </p>
                            </div>

                            <div className="flex justify-end space-x-3">
                                <button
                                    onClick={() => {
                                        setShowRoleModal(false);
                                        setNewRoleName('');
                                    }}
                                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleAddRole}
                                    disabled={!newRoleName.trim()}
                                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                                >
                                    Adicionar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
