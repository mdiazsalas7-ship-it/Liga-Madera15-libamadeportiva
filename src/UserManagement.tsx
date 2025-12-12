import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore'; 
import type { DocumentData } from 'firebase/firestore'; 

interface AppUser extends DocumentData {
    id: string; uid?: string; email: string;
    rol: 'admin' | 'delegado' | 'pendiente' | 'jugador';
}

const ROLES_VALIDOS: ('admin' | 'delegado' | 'pendiente' | 'jugador')[] = ['admin', 'delegado', 'jugador', 'pendiente'];

const UserManagement: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
    const [users, setUsers] = useState<AppUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchUsers = async () => {
        setLoading(true); setError(null);
        try {
            const usersRef = collection(db, 'usuarios');
            const snapshot = await getDocs(usersRef);
            const userList: AppUser[] = snapshot.docs.map(doc => {
                const data = doc.data();
                return { id: doc.id, ...data, email: data.email || 'Sin Email', rol: data.rol || 'pendiente' } as AppUser;
            });
            userList.sort((a, b) => {
                if (a.rol === 'pendiente' && b.rol !== 'pendiente') return -1;
                if (a.rol !== 'pendiente' && b.rol === 'pendiente') return 1;
                return (a.email || '').localeCompare(b.email || '');
            });
            setUsers(userList);
        } catch (err: any) { setError(`Error: ${err.message}`); } finally { setLoading(false); }
    };

    useEffect(() => { fetchUsers(); }, []);

    const updateRole = async (userId: string, newRole: AppUser['rol']) => {
        if (!window.confirm(`¿Cambiar rol a "${newRole.toUpperCase()}"?`)) return;
        try {
            await updateDoc(doc(db, 'usuarios', userId), { rol: newRole });
            setUsers(prev => prev.map(u => u.id === userId ? { ...u, rol: newRole } : u));
        } catch (err) { setError(`Error al actualizar.`); fetchUsers(); }
    };

    if (loading) return <div className="card" style={{textAlign: 'center', padding: '40px'}}>Cargando...</div>;

    return (
        <div className="animate-fade-in" style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2 style={{fontSize: '1.5rem', color: 'var(--primary)'}}>👥 Usuarios</h2>
                <div style={{display: 'flex', gap: '10px'}}>
                    <button onClick={fetchUsers} className="btn btn-secondary">🔄</button>
                    {onClose && <button onClick={onClose} className="btn btn-secondary">← Volver</button>}
                </div>
            </div>
            {/* TABLA USERS */}
            <div className="card" style={{padding: '0', overflow: 'hidden'}}>
                <div className="table-responsive">
                    <table className="data-table">
                        <thead><tr><th>Usuario</th><th>Rol</th><th>Cambiar</th></tr></thead>
                        <tbody>
                            {users.map((user) => (
                                <tr key={user.id}>
                                    <td><b>{user.email}</b><br/><small>{user.id.substring(0,6)}</small></td>
                                    <td><span className={`badge ${user.rol === 'admin' ? 'badge-success' : 'badge-secondary'}`}>{user.rol.toUpperCase()}</span></td>
                                    <td>
                                        <select value={user.rol} onChange={(e) => updateRole(user.id, e.target.value as any)} style={{marginBottom: 0, padding: '6px'}}>
                                            {ROLES_VALIDOS.map(r => <option key={r} value={r}>{r.toUpperCase()}</option>)}
                                        </select>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
export default UserManagement;