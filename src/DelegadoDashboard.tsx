// src/DelegadoDashboard.tsx

import React, { useState, useEffect } from 'react';
import { db } from './firebase';
// Importamos los métodos (valores) de firestore
import { collection, getDocs, query, where } from 'firebase/firestore'; 
// Importamos los tipos (types) de firestore
import type { DocumentData } from 'firebase/firestore'; 

interface Forma21 extends DocumentData {
    id: string;
    delegadoId: string;
    nombreEquipo: string;
    fechaRegistro: { seconds: number };
    rosterCompleto?: boolean;
}

interface PartidoPendiente extends DocumentData {
    id: string;
    jornada: number;
    equipoLocalNombre: string;
    equipoVisitanteNombre: string;
    equipoLocalId: string;
    equipoVisitanteId: string;
    forma5?: { [equipoId: string]: any[] }; // Nuevo campo Forma 5
    partidoRegistradoId: string | null;
}

interface DelegadoDashboardProps {
    formas21: Forma21[];
    userUid: string;
    userEquipoId: string | null; // ID de la Forma 21 del equipo (obtenido desde la colección 'usuarios')
    refreshData: () => void;
    setViewRosterId: (id: string | null) => void;
    setSelectedFormId: (id: string | null) => void;
    setSelectForma5MatchId: (id: string | null) => void; 
}

const DelegadoDashboard: React.FC<DelegadoDashboardProps> = ({
    formas21,
    userUid,
    userEquipoId, // AHORA ES REQUERIDO PARA FILTRAR PARTIDOS
    refreshData,
    setViewRosterId,
    setSelectedFormId,
    setSelectForma5MatchId 
}) => {
    const [partidosPendientes, setPartidosPendientes] = useState<PartidoPendiente[]>([]);
    const [loadingMatches, setLoadingMatches] = useState(false);

    const misRegistros = formas21.filter(f => f.delegadoId === userUid);
    const miForma = misRegistros.length > 0 ? misRegistros[0] : null;

    useEffect(() => {
        const fetchPartidos = async () => {
            // CRÍTICO: Necesitamos el userEquipoId para saber qué partidos buscar
            if (!userEquipoId) return; 

            setLoadingMatches(true);
            try {
                // 1. Cargar todos los partidos pendientes (calendario)
                const calendarSnapshot = await getDocs(collection(db, 'calendario'));
                const allCalendarMatches: PartidoPendiente[] = calendarSnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                })) as PartidoPendiente[];

                // 2. Filtrar solo los partidos de MI EQUIPO que NO se han jugado (partidoRegistradoId es null)
                const misPendientes = allCalendarMatches.filter(m => 
                    m.partidoRegistradoId === null && 
                    (m.equipoLocalId === userEquipoId || m.equipoVisitanteId === userEquipoId)
                );

                setPartidosPendientes(misPendientes.sort((a, b) => a.jornada - b.jornada));

            } catch (err) {
                console.error("Error al cargar partidos pendientes del delegado:", err);
            } finally {
                setLoadingMatches(false);
            }
        };

        fetchPartidos();
    }, [userEquipoId]); // Dependencia clave

    // --- RENDERIZADO DEL REGISTRO DE EQUIPO (Forma 21) ---
    const renderForma21 = () => {
        if (!miForma) {
            return (
                <div className="data-block-container" style={{ textAlign: 'center', padding: '30px' }}>
                    <div className="data-block-header">Mi Equipo</div>
                    <p>Aún no has registrado ningún equipo.</p>
                    <button onClick={() => refreshData()} className="btn btn-primary" style={{ backgroundColor: 'purple' }}>
                        + Registrar Nueva Forma 21
                    </button>
                </div>
            );
        }

        return (
            <div className="data-block-container" style={{ marginBottom: '30px' }}>
                <div className="data-block-header">Mi Equipo: {miForma.nombreEquipo}</div>

                <table className="data-table">
                    <thead>
                        <tr>
                            <th>Fecha Registro</th>
                            <th>Estado Roster (21)</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr key={miForma.id}>
                            <td>{miForma.fechaRegistro ? new Date(miForma.fechaRegistro.seconds * 1000).toLocaleDateString() : 'N/A'}</td>
                            <td>
                                {miForma.rosterCompleto ? 
                                    <span style={{color: 'darkgreen', fontWeight: 'bold'}}>COMPLETO</span> : 
                                    <span style={{color: 'red', fontWeight: 'bold'}}>PENDIENTE</span>}
                            </td>
                            <td>
                                <button 
                                    onClick={() => setViewRosterId(miForma.id)} 
                                    className="btn btn-success" 
                                    style={{ fontSize: '12px', padding: '5px 10px', marginRight: '5px' }}
                                >
                                    Ver Roster
                                </button>
                                <button 
                                    onClick={() => setSelectedFormId(miForma.id)}
                                    className="btn btn-secondary"
                                    style={{ fontSize: '12px', padding: '5px 10px' }}
                                >
                                    Editar Roster
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        );
    };

    // --- RENDERIZADO DE PARTIDOS PENDIENTES (Forma 5) ---
    const renderPartidosPendientes = () => {
        if (!miForma) return null;
        if (loadingMatches) return <p style={{textAlign: 'center'}}>Cargando partidos...</p>;

        return (
            <div className="data-block-container">
                <div className="data-block-header">📅 Partidos Pendientes y Forma 5</div>
                
                {partidosPendientes.length === 0 ? (
                    <p>No hay partidos pendientes para tu equipo.</p>
                ) : (
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Jornada</th>
                                <th>Partido</th>
                                <th>Estado Planilla (Forma 5)</th>
                                <th>Acción</th>
                            </tr>
                        </thead>
                        <tbody>
                            {partidosPendientes.map(p => {
                                const isLocal = p.equipoLocalId === userEquipoId;
                                const oponenteNombre = isLocal ? p.equipoVisitanteNombre : p.equipoLocalNombre;
                                
                                // Chequeo de si la Forma 5 ya fue llenada por ESTE delegado
                                const forma5Llenada = p.forma5 && p.forma5[userEquipoId!];

                                return (
                                    <tr key={p.id}>
                                        <td>{p.jornada}</td>
                                        <td>vs {oponenteNombre}</td>
                                        <td>
                                            {forma5Llenada ? (
                                                <span style={{ color: 'darkgreen', fontWeight: 'bold' }}>LISTA ({p.forma5[userEquipoId!].length} JUG.)</span>
                                            ) : (
                                                <span style={{ color: 'orange', fontWeight: 'bold' }}>PENDIENTE</span>
                                            )}
                                        </td>
                                        <td>
                                            <button 
                                                onClick={() => setSelectForma5MatchId(p.id)}
                                                className={`btn ${forma5Llenada ? 'btn-secondary' : 'btn-primary'}`}
                                                style={{ fontSize: '12px', padding: '5px 10px' }}
                                                disabled={!miForma.rosterCompleto} // No puede llenar Forma 5 sin Forma 21 completa
                                            >
                                                {forma5Llenada ? 'Editar Planilla' : 'Llenar Forma 5'}
                                            </button>
                                            {!miForma.rosterCompleto && 
                                                <span style={{ color: 'red', fontSize: '0.8em', marginLeft: '10px' }}>Roster (21) incompleto</span>}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
        );
    };

    return (
        <div style={{ padding: '20px 0' }}>
            {renderForma21()}
            {renderPartidosPendientes()}
        </div>
    );
};

export default DelegadoDashboard;