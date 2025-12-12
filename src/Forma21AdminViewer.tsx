// src/Forma21AdminViewer.tsx (DISEÑO PRO: TARJETAS DE GESTIÓN LIMPIAS)

import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import { collection, getDocs, doc, updateDoc, writeBatch } from 'firebase/firestore';
import type { DocumentData } from 'firebase/firestore';

interface Forma21 extends DocumentData {
    id: string;
    nombreEquipo: string;
    delegadoEmail: string;
    delegadoId: string;
    rosterCompleto?: boolean;
    aprobado?: boolean;
    equipoId?: string;
    fechaRegistro?: { seconds: number };
    cantidadJugadores?: number; // Para mostrar el conteo real
}

interface Forma21AdminViewerProps {
    onClose: () => void;
    setViewRosterId: (id: string | null) => void;
}

const Forma21AdminViewer: React.FC<Forma21AdminViewerProps> = ({ onClose, setViewRosterId }) => {
    const [formas21, setFormas21] = useState<Forma21[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchFormas21();
    }, []);

    const fetchFormas21 = async () => {
        setLoading(true);
        try {
            const snapshot = await getDocs(collection(db, 'forma21s'));
            
            const formasConData = await Promise.all(snapshot.docs.map(async docSnapshot => {
                const data = docSnapshot.data();
                const id = docSnapshot.id;

                // Contar jugadores reales para mostrar info útil
                const jugadoresSnapshot = await getDocs(collection(db, 'forma21s', id, 'jugadores'));
                const cantidad = jugadoresSnapshot.docs.length;
                const rosterCompleto = cantidad >= 10; 
                
                return { 
                    id: id, 
                    ...data, 
                    rosterCompleto: rosterCompleto,
                    cantidadJugadores: cantidad
                } as Forma21;
            }));

            // Ordenar: Pendientes primero, luego por fecha
            formasConData.sort((a, b) => {
                if (a.aprobado === b.aprobado) return 0;
                return a.aprobado ? 1 : -1;
            });

            setFormas21(formasConData);
        } catch (err) {
            console.error("Error fetching Formas 21:", err);
            setError("Error al cargar los registros.");
        } finally {
            setLoading(false);
        }
    };
    
    const handleApprove = async (forma: Forma21) => {
        if (!forma.rosterCompleto) {
            alert(`⚠️ No se puede aprobar "${forma.nombreEquipo}".\nRazón: Roster incompleto (${forma.cantidadJugadores}/10 jugadores mínimos).`);
            return;
        }

        if (!window.confirm(`¿Confirmar aprobación para el equipo "${forma.nombreEquipo}"?`)) return;

        try {
            const batch = writeBatch(db);
            const formaRef = doc(db, 'forma21s', forma.id);
            const userRef = doc(db, 'usuarios', forma.delegadoId);
            
            batch.update(formaRef, { aprobado: true });
            batch.update(userRef, { rol: 'delegado', equipoId: forma.equipoId });

            await batch.commit();

            alert(`✅ Equipo "${forma.nombreEquipo}" APROBADO exitosamente.`);
            fetchFormas21(); 

        } catch (err: any) {
            console.error("Error approval:", err);
            alert(`Error: ${err.message}`);
        }
    };

    if (loading) return <div className="card" style={{textAlign: 'center', padding: '40px', color: 'var(--text-muted)'}}>Cargando solicitudes...</div>;
    if (error) return <div className="card" style={{textAlign: 'center', color: '#ef4444', padding: '20px'}}>{error}</div>;

    return (
        <div className="animate-fade-in" style={{ maxWidth: '1200px', margin: '0 auto' }}>
            
            {/* Header de Sección */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
                <div>
                    <h2 style={{ fontSize: '1.5rem', color: 'var(--primary)', marginBottom: '5px' }}>📋 Gestión de Formas 21</h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>
                        Revisa y aprueba las solicitudes de inscripción de equipos.
                    </p>
                </div>
                <button onClick={onClose} className="btn btn-secondary">
                    ← Volver
                </button>
            </div>
            
            {formas21.length === 0 ? (
                <div className="card" style={{textAlign: 'center', padding: '50px'}}>
                    <div style={{fontSize: '3rem', marginBottom: '10px'}}>📭</div>
                    <h3 style={{color: 'var(--text-muted)'}}>No hay solicitudes de equipos registradas.</h3>
                </div>
            ) : (
                /* GRID DE TARJETAS (Bento Style) */
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
                    {formas21.map((forma) => (
                        <div 
                            key={forma.id} 
                            className="card" 
                            style={{ 
                                padding: '20px', 
                                borderLeft: `5px solid ${forma.aprobado ? 'var(--success)' : 'var(--accent)'}`,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                height: '100%'
                            }}
                        >
                            {/* Cabecera de la Tarjeta */}
                            <div style={{marginBottom: '15px'}}>
                                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '5px'}}>
                                    <h3 style={{fontSize: '1.2rem', color: 'var(--primary)', margin: 0, lineHeight: '1.3'}}>
                                        {forma.nombreEquipo}
                                    </h3>
                                    {forma.aprobado ? (
                                        <span className="badge badge-success">APROBADO</span>
                                    ) : (
                                        <span className="badge badge-warning">PENDIENTE</span>
                                    )}
                                </div>
                                <p style={{fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0}}>
                                    Delegado: {forma.delegadoEmail}
                                </p>
                                <p style={{fontSize: '0.75rem', color: '#9ca3af', marginTop: '5px'}}>
                                    Registrado: {forma.fechaRegistro ? new Date(forma.fechaRegistro.seconds * 1000).toLocaleDateString() : 'N/A'}
                                </p>
                            </div>

                            {/* Estado del Roster */}
                            <div style={{background: '#f9fafb', padding: '10px', borderRadius: '8px', marginBottom: '15px', border: '1px solid #f3f4f6'}}>
                                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem'}}>
                                    <span style={{color: 'var(--text-muted)', fontWeight: '600'}}>Estado del Roster:</span>
                                    <span style={{fontWeight: 'bold', color: forma.rosterCompleto ? 'var(--success)' : 'var(--danger)'}}>
                                        {forma.cantidadJugadores} / 15 Jugadores
                                    </span>
                                </div>
                                {!forma.rosterCompleto && (
                                    <p style={{fontSize: '0.75rem', color: 'var(--danger)', margin: '5px 0 0 0'}}>
                                        ⚠️ Faltan {Math.max(0, 10 - (forma.cantidadJugadores || 0))} para el mínimo.
                                    </p>
                                )}
                            </div>

                            {/* Botones de Acción */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                <button 
                                    onClick={() => setViewRosterId(forma.id)} 
                                    className="btn btn-secondary" 
                                    style={{fontSize: '0.85rem', padding: '8px'}}
                                >
                                    Ver Roster
                                </button>
                                
                                {!forma.aprobado ? (
                                    <button 
                                        onClick={() => handleApprove(forma)} 
                                        className="btn btn-primary" 
                                        style={{fontSize: '0.85rem', padding: '8px', background: forma.rosterCompleto ? 'var(--success)' : '#d1d5db', cursor: forma.rosterCompleto ? 'pointer' : 'not-allowed', borderColor: 'transparent'}}
                                        disabled={!forma.rosterCompleto}
                                    >
                                        Aprobar
                                    </button>
                                ) : (
                                    <button disabled className="btn" style={{fontSize: '0.85rem', padding: '8px', background: '#f3f4f6', color: '#9ca3af', cursor: 'default', border: 'none'}}>
                                        Ya Activo
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Forma21AdminViewer;