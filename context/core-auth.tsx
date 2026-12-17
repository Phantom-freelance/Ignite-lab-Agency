"use client";
import { createContext, useContext, useEffect, useState, useRef, useCallback, type ReactNode } from 'react';
import { CoreError, coreRequest, jsonCommand, type SessionUser } from '@/lib/core-http';

interface Auth {
  user: SessionUser | null; loading: boolean; error: string; loginPath: string; isAuthenticated: boolean;
  acceptSession: (user: SessionUser | null) => void;
  login: (email: string, password: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
  chooseOrganization: (id: string) => Promise<SessionUser>;
}
const Context = createContext<Auth | null>(null);
export function CoreAuthProvider({ children, loginPath = '/login' }: { children: ReactNode; loginPath?: string }) {
  const [user,setUser] = useState<SessionUser | null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const generation=useRef(0);
  const acceptSession=useCallback((next:SessionUser|null)=>{generation.current++;setUser(next);setLoading(false);},[]);
  useEffect(() => {
    let active = true;
    // Remove obsolete presentation caches; they never establish a session.
    for (const key of ['token','user','adminToken']) localStorage.removeItem(key);
    const refresh = () => {
      const version=++generation.current;
      coreRequest<{user:SessionUser}>('/auth/session',{},false).then((data) => { if(active&&version===generation.current) { setUser(data.user); setError(''); } })
        .catch((problem) => { if(active&&version===generation.current) { if(problem instanceof CoreError && problem.status === 401) setUser(null); else setError(problem.message); } })
        .finally(() => { if(active&&version===generation.current) setLoading(false); });
    };
    refresh(); window.addEventListener('jobnme-auth-changed',refresh); window.addEventListener('focus',refresh);
    return () => { active=false; window.removeEventListener('jobnme-auth-changed',refresh); window.removeEventListener('focus',refresh); };
  },[]);
  const login = async (email: string,password: string) => {
    const data=await coreRequest<{user:SessionUser}>('/auth/login',jsonCommand('POST',{email,password})); acceptSession(data.user); setLoading(false);setError(''); return data.user;
  };
  const chooseOrganization = async (organization_id: string) => {
    const data=await coreRequest<{user:SessionUser}>('/auth/organization',jsonCommand('POST',{organization_id})); acceptSession(data.user); return data.user;
  };
  const logout = async () => {
    const data=await coreRequest<{provider_revocation?:string}>('/auth/logout',jsonCommand('POST',{})); acceptSession(null);
    setError(data.provider_revocation==='unconfirmed' ? 'Signed out of Novesix. Provider sign-out could not be confirmed.' : '');
  };
  return <Context.Provider value={{user,loading,error,loginPath,login,logout,chooseOrganization,acceptSession,
    isAuthenticated: !!user?.organization_id && !user.mfa_required }}>{children}</Context.Provider>;
}
export function useCoreAuth() { const value=useContext(Context); if(!value) throw new Error('CoreAuthProvider is missing'); return value; }
