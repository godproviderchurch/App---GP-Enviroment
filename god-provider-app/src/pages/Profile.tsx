import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { User, Mail, Phone, Shield, Save, Camera, Upload } from 'lucide-react';

export default function Profile() {
    const { profile, user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [formData, setFormData] = useState({
        full_name: '',
        phone: '',
    });

    useEffect(() => {
        if (profile) {
            setFormData({
                full_name: profile.full_name || '',
                phone: (profile as any).phone || '',
            });

            // Carrega a foto de perfil se existir
            if ((profile as any).photo_url) {
                setAvatarUrl((profile as any).photo_url);
            }
        }
    }, [profile]);

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setMessage(null);

        try {
            const { error } = await supabase
                .from('users')
                .update({
                    full_name: formData.full_name,
                    phone: formData.phone,
                })
                .eq('id', user?.id);

            if (error) throw error;
            setMessage({ type: 'success', text: 'Perfil atualizado com sucesso!' });
        } catch (error) {
            console.error(error);
            setMessage({ type: 'error', text: 'Erro ao atualizar perfil.' });
        } finally {
            setLoading(false);
        }
    };

    const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        try {
            setUploadingPhoto(true);
            setMessage(null);

            if (!event.target.files || event.target.files.length === 0) {
                return;
            }

            const file = event.target.files[0];
            const fileExt = file.name.split('.').pop();
            const fileName = `${user?.id}/avatar.${fileExt}`;

            // Valida o tipo de arquivo
            if (!file.type.startsWith('image/')) {
                setMessage({ type: 'error', text: 'Por favor, selecione uma imagem.' });
                return;
            }

            // Valida o tamanho (máximo 2MB)
            if (file.size > 2 * 1024 * 1024) {
                setMessage({ type: 'error', text: 'A imagem deve ter no máximo 2MB.' });
                return;
            }

            // Faz upload da imagem
            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, file, { upsert: true });

            if (uploadError) throw uploadError;

            // Obtém a URL pública
            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            // Atualiza o perfil com a URL da foto
            const { error: updateError } = await supabase
                .from('users')
                .update({ photo_url: publicUrl })
                .eq('id', user?.id);

            if (updateError) throw updateError;

            setAvatarUrl(publicUrl);
            setMessage({ type: 'success', text: 'Foto atualizada com sucesso!' });
        } catch (error: any) {
            console.error('Error uploading photo:', error);
            setMessage({ type: 'error', text: error.message || 'Erro ao fazer upload da foto.' });
        } finally {
            setUploadingPhoto(false);
        }
    };

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            <h1 className="text-2xl font-bold text-gray-900">Meu Perfil</h1>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 bg-primary-50 border-b border-primary-100">
                    <div className="flex items-center">
                        {/* Avatar com upload */}
                        <div className="relative group">
                            {avatarUrl ? (
                                <img
                                    src={avatarUrl}
                                    alt="Avatar"
                                    className="h-20 w-20 rounded-full object-cover border-4 border-white shadow-lg"
                                />
                            ) : (
                                <div className="h-20 w-20 rounded-full bg-primary-200 flex items-center justify-center text-primary-700 text-2xl font-bold border-4 border-white shadow-lg">
                                    {profile?.full_name?.charAt(0) || 'U'}
                                </div>
                            )}

                            {/* Botão de upload sobreposto */}
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploadingPhoto}
                                className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                title="Alterar foto"
                            >
                                {uploadingPhoto ? (
                                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                                ) : (
                                    <Camera size={24} className="text-white" />
                                )}
                            </button>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handlePhotoUpload}
                                className="hidden"
                            />
                        </div>

                        <div className="ml-6">
                            <h2 className="text-xl font-bold text-gray-900">{profile?.full_name}</h2>
                            <div className="flex items-center mt-1 text-primary-700 font-medium">
                                <Shield size={16} className="mr-2" />
                                <span className="capitalize">
                                    {profile?.role === 'admin' ? 'Administrador' :
                                        profile?.role === 'leader' ? 'Líder' :
                                            profile?.role === 'volunteer' ? 'Voluntário' : 'Membro'}
                                </span>
                            </div>
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploadingPhoto}
                                className="mt-2 text-sm text-primary-600 hover:text-primary-700 flex items-center"
                            >
                                <Upload size={14} className="mr-1" />
                                {uploadingPhoto ? 'Enviando...' : 'Alterar foto'}
                            </button>
                        </div>
                    </div>
                </div>

                <form onSubmit={handleUpdateProfile} className="p-6 space-y-6">
                    {message && (
                        <div className={`p-4 rounded-lg text-sm ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                            {message.text}
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Mail size={18} className="text-gray-400" />
                                </div>
                                <input
                                    type="email"
                                    disabled
                                    value={profile?.email || ''}
                                    className="block w-full pl-10 rounded-md border-gray-300 bg-gray-50 text-gray-500 cursor-not-allowed border p-2"
                                />
                            </div>
                            <p className="mt-1 text-xs text-gray-500">O email não pode ser alterado.</p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Nome Completo</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <User size={18} className="text-gray-400" />
                                </div>
                                <input
                                    type="text"
                                    required
                                    value={formData.full_name}
                                    onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                                    className="block w-full pl-10 rounded-md border-gray-300 focus:ring-primary-500 focus:border-primary-500 border p-2"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Telefone / WhatsApp</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Phone size={18} className="text-gray-400" />
                                </div>
                                <input
                                    type="tel"
                                    value={formData.phone}
                                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                    className="block w-full pl-10 rounded-md border-gray-300 focus:ring-primary-500 focus:border-primary-500 border p-2"
                                    placeholder="(00) 00000-0000"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end pt-4">
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex items-center px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50"
                        >
                            <Save size={20} className="mr-2" />
                            {loading ? 'Salvando...' : 'Salvar Alterações'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
