// src/Forma5Selector.tsx

import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import { collection, getDocs, doc, updateDoc, getDoc, setDoc } from 'firebase/firestore'; 
import type { DocumentData } from 'firebase/firestore'; 

interface JugadorForma21 extends DocumentData {
    id: string;
    nombre: string;
    numero: number; // Debe ser un número para ordenar
    posicion: string;
}

interface Forma5SelectorProps {
    calendarioId: string;
    equipoId: string;
    onSuccess: () => void;
    onClose: () => void;
}

const Forma5Selector: React.FC<Forma5SelectorProps> = ({ calendarioId, equipoId, onSuccess, onClose }) => {
    
    // Lista completa del Roster 21 (opciones a seleccionar)
    const [rosterCompleto, setRosterCompleto] = useState<JugadorForma21[]>([]);
    
    // IDs de los jugadores seleccionados para la Forma 5 (máx 12)
    const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
    
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // 1. EFECTO: Cargar Roster Completo (Forma 21) y selección previa (Forma 5)
    useEffect(() => {
        const fetchRosterAndForma5 = async () => {
            setLoading(true);
            setError(null);
            
            try {
                // --- A. Cargar Roster (Forma 21) ---
                const jugadoresRef = collection(db, 'forma21s', equipoId, 'jugadores');
                const rosterSnapshot = await getDocs(jugadoresRef);
                
                const loadedRoster: JugadorForma21[] = rosterSnapshot.docs.map(doc => {
                    const data = doc.data();
                    
                    // REFUERZO: Aseguramos que el número sea un número válido para evitar fallos de ordenamiento/comparación
                    let numeroValido = 0;
                    if (typeof data.numero === 'string') {
                        numeroValido = parseInt(data.numero) || 0; // Intenta parsear, si falla usa 0
                    } else if (typeof data.numero === 'number') {
                        numeroValido = data.numero;
                    }

                    return {
                        id: doc.id,
                        nombre: data.nombre || 'N/A',
                        numero: numeroValido,
                        posicion: data.posicion || 'N/A'
                    } as JugadorForma21;
                });
                
                if (loadedRoster.length < 10) {
                    throw new Error(`El roster de la Forma 21 no está completo. Solo se encontraron ${loadedRoster.length} jugadores.`); 
                }
                
                // Ordenar el roster por número (aseguramos que usamos un número)
                const sortedRoster = loadedRoster.sort((a, b) => a.numero - b.numero);

                setRosterCompleto(sortedRoster);

                // --- B. Cargar Selección Previa (Forma 5) ---
                const calendarioDoc = await getDoc(doc(db, 'calendario', calendarioId));
                if (calendarioDoc.exists() && calendarioDoc.data().forma5 && calendarioDoc.data().forma5[equipoId]) {
                    const previousSelection = calendarioDoc.data().forma5[equipoId] as { id: string, nombre: string, numero: number }[];
                    
                    setSelectedPlayerIds(previousSelection.map(j => j.id));
                }

            } catch (err: any) {
                console.error("Error al cargar Roster/Forma 5:", err);
                // Proporcionamos un mensaje que orienta al usuario a verificar el formato de sus datos en Firestore
                setError(`Falló la lectura del Roster 21. Causa: ${err.message || 'Error desconocido'}. Verifique que todos los jugadores tengan el campo 'numero' como un número.`);
            } finally {
                setLoading(false);
            }
        };

        fetchRosterAndForma5();
    }, [calendarioId, equipoId]);

    // Manejo de la selección de jugadores
    const handleTogglePlayer = (playerId: string) => {
        if (selectedPlayerIds.includes(playerId)) {
            // Deseleccionar
            setSelectedPlayerIds(prev => prev.filter(id => id !== playerId));
        } else if (selectedPlayerIds.length < 12) {
            // Seleccionar (máximo 12)
            setSelectedPlayerIds(prev => [...prev, playerId]);
        }
    };
    
    // --- Lógica de GUARDADO ---
    const handleSaveForma5 = async () => {
        if (selectedPlayerIds.length < 10 || selectedPlayerIds.length > 12) {
            alert(`Debes seleccionar entre 10 y 12 jugadores. Seleccionaste ${selectedPlayerIds.length}.`);
            return;
        }
        
        setLoading(true);
        setError(null);
        
        try {
            // 1. Construir la lista final de 12 jugadores con todos los datos necesarios
            const finalRoster = selectedPlayerIds.map(id => {
                const jugador = rosterCompleto.find(j => j.id === id);
                if (!jugador) throw new Error(`Jugador con ID ${id} no encontrado en el roster.`);
                
                return {
                    id: jugador.id,
                    nombre: jugador.nombre,
                    numero: jugador.numero,
                    // Requerido para la lógica de registro de jugada en Mesa Técnica
                    equipoId: equipoId 
                };
            });
            
            // 2. Obtener el documento actual de calendario (Solo para obtener el estado actual de forma5)
            const calendarioDocRef = doc(db, 'calendario', calendarioId);
            const calendarioDoc = await getDoc(calendarioDocRef);
            
            if (!calendarioDoc.exists()) throw new Error("Documento de calendario no encontrado.");
            
            // 3. Crear el objeto de actualización de la Forma 5 (Actualiza solo la sección de nuestro equipo)
            const currentForma5 = calendarioDoc.data().forma5 || {};
            
            const newForma5 = {
                ...currentForma5,
                [equipoId]: finalRoster
            };

            // 4. Actualizar el documento de calendario con la nueva forma5
            await updateDoc(calendarioDocRef, {
                forma5: newForma5
            });

            alert('✅ Planilla de juego (Forma 5) guardada con éxito.');
            onSuccess();
            
        } catch (err: any) {
            console.error("Error al guardar Forma 5 (Probablemente Reglas de Seguridad):", err);
            // Si el error es en el guardado, es altamente probable que sean las reglas de seguridad
            setError(`Error al guardar: ${err.message}. Por favor, verifica las Reglas de Seguridad de Firestore para la colección 'calendario'.`);
        } finally {
            setLoading(false);
        }
    };


    if (loading) return <p style={{textAlign:'center', marginTop: '50px'}}>Cargando roster...</p>;
    
    if (error) {
        return (
            <div className="panel-container" style={{maxWidth: '600px', margin: '20px auto', borderLeft: '5px solid var(--danger)', padding: '15px'}}>
                <h3>⚠️ Error al Abrir Planilla</h3>
                <p style={{color: 'var(--danger)', fontWeight: 'bold'}}>{error}</p>
                <p>Si el error persiste, usa el botón "Ver Roster" en el Dashboard para verificar la subcolección `jugadores` de tu Forma 21.</p>
                <button onClick={onClose} className="btn btn-secondary" style={{ marginTop: '15px' }}>
                    Cerrar
                </button>
            </div>
        );
    }
    
    return (
        <div className="panel-container" style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'left' }}>
            <h3 style={{ borderBottom: '2px solid var(--primary)', paddingBottom: '10px' }}>
                Seleccionar Planilla de Juego (Forma 5)
            </h3>
            
            <p style={{ fontWeight: 'bold' }}>
                Jugadores seleccionados: {selectedPlayerIds.length} / 12
            </p>
            
            <div style={{ color: selectedPlayerIds.length >= 10 && selectedPlayerIds.length <= 12 ? 'var(--success)' : 'var(--danger)', marginBottom: '20px' }}>
                Requisito: Mínimo 10, Máximo 12 jugadores.
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '15px', maxHeight: '50vh', overflowY: 'auto' }}>
                {rosterCompleto.map(jugador => {
                    const isSelected = selectedPlayerIds.includes(jugador.id);
                    return (
                        <div 
                            key={jugador.id}
                            onClick={() => handleTogglePlayer(jugador.id)}
                            style={{
                                padding: '10px',
                                border: isSelected ? '2px solid var(--success)' : '1px solid #ccc',
                                backgroundColor: isSelected ? '#e6ffe6' : '#fff',
                                borderRadius: '5px',
                                cursor: 'pointer',
                                opacity: isSelected || selectedPlayerIds.length < 12 ? 1 : 0.6
                            }}
                        >
                            <div style={{ fontWeight: 'bold' }}>#{jugador.numero} {jugador.nombre}</div>
                            <small>{jugador.posicion}</small>
                        </div>
                    );
                })}
            </div>

            <button 
                onClick={handleSaveForma5} 
                className="btn btn-primary" 
                style={{ marginTop: '30px', padding: '10px 20px' }}
                disabled={loading || selectedPlayerIds.length < 10 || selectedPlayerIds.length > 12}
            >
                {loading ? 'Guardando...' : 'Guardar Planilla (Forma 5)'}
            </button>
        </div>
    );
};

export default Forma5Selector;