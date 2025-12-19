import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Edit, Trash2, X, Shield, Save } from 'lucide-react';
import { useNotification } from '../contexts/NotificationContext';
import { useConfirmation } from '../contexts/ConfirmationContext';

interface Role {
    id: string;
    name: string;
    label: string;
    description: string;
    access_level: 'admin' | 'leader' | 'coordinator' | 'volunteer' | 'member';
    is_system: boolean;
    color?: string;
}

export default function ManageRoles() {
    const { showNotification } = useNotification();
    const { confirm } = useConfirmation();
    const { isAdmin } = useAuth();
    const [roles, setRoles] = useState<Role[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingRole, setEditingRole] = useState<Role | null>(null);

    const [formData, setFormData] = useState({
        name: '',
        label: '',
        description: '',
        access_level: 'member' as Role['access_level'],
        color: '#0ea5e9'
    });

    useEffect(() => {
        if (isAdmin) {
            fetchRoles();
        }
    }, [isAdmin]);

    const fetchRoles = async () => {
        try {
            const { data, error } = await supabase
                .from('roles')
                .select('*')
                .order('is_system', { ascending: false })
                .order('label');

            if (error) throw error;
            setRoles(data || []);
        } catch (error) {
            console.error('Error fetching roles:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (role?: Role) => {
        if (role) {
            setEditingRole(role);
            setFormData({
                name: role.name,
                label: role.label,
                description: role.description || '',
                access_level: role.access_level,
                color: role.color || '#0ea5e9'
            });
        } else {
            setEditingRole(null);
            setFormData({
                name: '',
                label: '',
                description: '',
                access_level: 'member',
                color: '#0ea5e9'
            });
        }
        setShowModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Auto-generate name from label if creating new and name is empty
        let nameToUse = formData.name;
        if (!editingRole && !nameToUse) {
            nameToUse = formData.label.toLowerCase()
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove accents
                .replace(/[^a-z0-9]/g, "_"); // replace non-alphanumeric with underscore
        }

        try {
            if (editingRole) {
                const { error } = await supabase
                    .from('roles')
                    .update({
                        label: formData.label,
                        description: formData.description,
                        access_level: formData.access_level,
                        color: formData.color
                    })
                    .eq('id', editingRole.id);

                if (error) throw error;
                showNotification('Cargo atualizado com sucesso!');
            } else {
                const { error } = await supabase
                    .from('roles')
                    .insert([{
                        name: nameToUse,
                        label: formData.label,
                        description: formData.description,
                        access_level: formData.access_level,
                        color: formData.color
                    }]);

                if (error) throw error;
                showNotification('Cargo criado com sucesso!');
            }

            setShowModal(false);
            fetchRoles();
        } catch (error: any) {
            console.error('Error saving role:', error);
            if (error.code === '23505') {
                showNotification('Já existe um cargo com este identificador (nome).', 'error');
            } else {
                showNotification('Erro ao salvar cargo.');
            }
        }
    };

    const handleDeleteRole = async (role: Role) => {
        if (role.is_system) {
            showNotification('Cargos do sistema não podem ser excluídos.', 'error');
            return;
        }

        if (!await confirm({
            title: 'Excluir Cargo',
            message: `Tem certeza que deseja excluir o cargo "${role.label}"? Usuários com este cargo perderão o acesso até serem reatribuídos.`,
            confirmText: 'Sim, Excluir',
            cancelText: 'Cancelar',
            type: 'danger'
        })) return;

        try {
            const { error } = await supabase
                .from('roles')
                .delete()
                .eq('id', role.id);

            if (error) throw error;
            fetchRoles();
            showNotification('Cargo excluído com sucesso!');
        } catch (error) {
            console.error('Error deleting role:', error);
            showNotification('Erro ao excluir cargo. Verifique se existem usuários vinculados a ele.', 'error');
        }
    };

    if (!isAdmin) return <div className="p-4">Acesso negado.</div>;
    if (loading) return <div className="p-4">Carregando cargos...</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Gerenciar Cargos e Permissões</h1>
                    <p className="text-gray-600 mt-1">Crie e edite os tipos de usuários do sistema</p>
                </div>
                <button
                    onClick={() => handleOpenModal()}
                    className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                    <Plus size={20} className="mr-2" />
                    Novo Cargo
                </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {roles.map((role) => (
                    <div key={role.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-3">
                            <div className="flex items-center space-x-2">
                                <div
                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-sm"
                                    style={{ backgroundColor: role.color || '#0ea5e9' }}
                                >
                                    <Shield size={16} />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900">{role.label}</h3>
                            </div>
                            {role.is_system && (
                                <span className="px-2 py-1 text-[10px] font-semibold bg-gray-100 text-gray-600 rounded-full uppercase">
                                    Sistema
                                </span>
                            )}
                        </div>

                        <p className="text-sm text-gray-600 mb-4 min-h-[40px]">
                            {role.description || 'Sem descrição'}
                        </p>

                        <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                            <span className="text-xs text-gray-500">
                                Nível: <span className="font-semibold capitalize">
                                    {role.access_level === 'admin' ? 'Admin' :
                                        role.access_level === 'leader' ? 'Líder' :
                                            role.access_level === 'coordinator' ? 'Coordenador' :
                                                role.access_level === 'volunteer' ? 'Voluntário' : 'Membro'}
                                </span>
                            </span>

                            <div className="flex space-x-2">
                                <button
                                    onClick={() => handleOpenModal(role)}
                                    className="p-2 text-gray-400 hover:text-primary-600 hover:bg-gray-50 rounded-lg transition-colors"
                                    title="Editar"
                                >
                                    <Edit size={18} />
                                </button>
                                {!role.is_system && (
                                    <button
                                        onClick={() => handleDeleteRole(role)}
                                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Excluir"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">
                                {editingRole ? 'Editar Cargo' : 'Novo Cargo'}
                            </h2>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Nome do Cargo (Rótulo)</label>
                                <input
                                    type="text"
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={formData.label}
                                    onChange={e => setFormData({ ...formData, label: e.target.value })}
                                    placeholder="Ex: Coordenador de Mídia"
                                />
                            </div>

                            {!editingRole && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Identificador (Sistema)</label>
                                    <input
                                        type="text"
                                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2 bg-gray-50"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
                                        placeholder="ex: coordenador_midia (opcional)"
                                    />
                                    <p className="text-xs text-gray-500 mt-1">Identificador único usado internamente. Se vazio, será gerado automaticamente.</p>
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Cor da Etiqueta</label>
                                <div className="flex items-center space-x-2 mt-1">
                                    <input
                                        type="color"
                                        className="h-10 w-10 rounded border border-gray-300 cursor-pointer"
                                        value={formData.color}
                                        onChange={e => setFormData({ ...formData, color: e.target.value })}
                                    />
                                    <input
                                        type="text"
                                        className="block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                        value={formData.color}
                                        onChange={e => setFormData({ ...formData, color: e.target.value })}
                                        placeholder="#000000"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Nível de Acesso</label>
                                <select
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    value={formData.access_level}
                                    onChange={e => setFormData({ ...formData, access_level: e.target.value as any })}
                                >
                                    <option value="member">Membro (Acesso Básico)</option>
                                    <option value="volunteer">Voluntário (Ver Escalas)</option>
                                    <option value="coordinator">Coordenador (Gerenciar Escalas)</option>
                                    <option value="leader">Líder (Gerenciar Escalas e Eventos)</option>
                                    <option value="admin">Administrador (Acesso Total)</option>
                                </select>
                                <p className="text-xs text-gray-500 mt-1">Define quais permissões este cargo terá no sistema.</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">Descrição</label>
                                <textarea
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                                    rows={3}
                                    value={formData.description}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                />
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
                                    className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                                >
                                    <Save size={20} className="mr-2" />
                                    Salvar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
