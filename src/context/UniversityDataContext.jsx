import React, { createContext, useContext, useMemo, useReducer, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { createUniversityService } from '../services/universityService';
import students from '../data/students.json';
import rooms from '../data/hostelRooms.json';
import blocks from '../data/hostelBlocks.json';
import attendance from '../data/attendance.json';
const Context = createContext(null);
export function UniversityDataProvider({children}) {
  const {user} = useAuth();
  const [revision, refresh] = useReducer(n=>n+1,0);
  useEffect(()=>{ const handler=()=>refresh(); window.addEventListener('storage',handler); return ()=>window.removeEventListener('storage',handler); },[]);
  const value = useMemo(()=>{
    void revision;
    try {
      const service = createUniversityService({
        storage: localStorage, getUser: () => user,
        seeds: { students, rooms, blocks, subjects: attendance.subjects }, onChange: refresh,
      });
      return { ...service, refresh };
    }
    catch(error){return {error:error.message};}
  },[user,revision]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
// oxlint-disable-next-line react/only-export-components -- Context hook API.
export function useUniversityData(){const value=useContext(Context);if(!value)throw new Error('UniversityDataProvider required.');return value;}
