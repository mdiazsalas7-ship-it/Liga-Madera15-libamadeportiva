// src/RosterViewer.tsx

import React, { useEffect, useState } from 'react';
import { db } from './firebase';
import { collection, query, getDocs } from 'firebase/firestore';
import type { DocumentData } from 'firebase/firestore';

interface Jugador {
    nombre: string;
    numero: number;
    posicion: string;
}

interface RosterViewerProps {
    forma21Id: string;
    nombreEquipo: string;
    // Permite cerrar la vista y volver al dashboard
    onClose: () => void; 
}

const RosterViewer: React.FC<RosterViewerProps> = ({ forma21Id, nombreEquipo, onClose }) => {
    const [jugadores, setJugadores] = useState<DocumentData[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchRoster = async () => {
            try {
                // Consulta la subcolección: /forma21s/{forma21Id}/jugadores
                const rosterRef = collection(db, 'forma21s', forma21Id, 'jugadores');
                const snapshot = await getDocs(rosterRef);
                
                const listaJugadores: Jugador[] = snapshot.docs.map(doc => doc.data() as Jugador); 

                setJugadores(listaJugadores.sort((a, b) => a.numero - b.numero));
            } catch (err) {
                setError("Error al cargar la lista de jugadores. Revisa las reglas de lectura.");
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        fetchRoster();
    }, [forma21Id]);

    if (loading) return <p>Cargando lista oficial de jugadores...</p>;
    if (error) return <p style={{ color: 'red' }}>{error}</p>;

    return (
        <div style={{ maxWidth: '600px', margin: '30px auto', padding: '20px', border: '1px solid #333', borderRadius: '8px', backgroundColor: '#fff', textAlign: 'left' }}>
            <button onClick={onClose} style={{ float: 'right', padding: '5px 10px' }}>Cerrar Vista</button>
            <h3 style={{ borderBottom: '2px solid #333', paddingBottom: '10px' }}>Roster Oficial: {nombreEquipo}</h3>

            <p style={{ fontWeight: 'bold' }}>Total de Jugadores: {jugadores.length} / 15</p>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '15px' }}>
                <thead>
                    <tr style={{ backgroundColor: '#f0f0f0' }}>
                        <th style={{ padding: '10px', border: '1px solid #ddd' }}>#</th>
                        <th style={{ padding: '10px', border: '1px solid #ddd' }}>Nombre del Jugador</th>
                    </tr>
                </thead>
                <tbody>
                    {jugadores.map((jugador, index) => (
                        <tr key={index}>
                            <td style={{ padding: '10px', border: '1px solid #ddd' }}>{jugador.numero}</td>
                            <td style={{ padding: '10px', border: '1px solid #ddd', fontWeight: 'bold' }}>{jugador.nombre}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <p style={{ marginTop: '20px', fontSize: 'small', color: 'darkred' }}>
                *Esta lista es inmutable y solo puede ser modificada por el Administrador.*
            </p>
        </div>
    );
};

export default RosterViewer;