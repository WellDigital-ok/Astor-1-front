'use client';

import { useCallback, useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LoginForm } from './LoginForm';
import { GuestsTab } from './GuestsTab';
import { EventTab } from './EventTab';
import { GalleryTab } from './GalleryTab';
import { MusicTab } from './MusicTab';

const TOKEN_KEY = 'astor_admin_token';

export function AdminApp() {
  const [token, setToken] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setToken(localStorage.getItem(TOKEN_KEY));
    setLoaded(true);
  }, []);

  const handleLogin = useCallback((t: string) => {
    localStorage.setItem(TOKEN_KEY, t);
    setNotice('');
    setToken(t);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
  }, []);

  const onUnauthorized = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setNotice('Tu sesión venció. Ingresá de nuevo.');
    setToken(null);
  }, []);

  if (!loaded) return null;

  return (
    <>
      {token ? (
        <main className="mx-auto max-w-3xl px-4 py-6">
          <header className="mb-4 flex items-center justify-between">
            <h1 className="text-xl font-semibold">Panel de Astor</h1>
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              Salir
            </Button>
          </header>
          <Tabs defaultValue="guests">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="guests">Invitados</TabsTrigger>
              <TabsTrigger value="event">Evento</TabsTrigger>
              <TabsTrigger value="gallery">Galería</TabsTrigger>
              <TabsTrigger value="music">Música</TabsTrigger>
            </TabsList>
            <TabsContent value="guests">
              <GuestsTab token={token} onUnauthorized={onUnauthorized} />
            </TabsContent>
            <TabsContent value="event">
              <EventTab token={token} onUnauthorized={onUnauthorized} />
            </TabsContent>
            <TabsContent value="gallery">
              <GalleryTab token={token} onUnauthorized={onUnauthorized} />
            </TabsContent>
            <TabsContent value="music">
              <MusicTab token={token} onUnauthorized={onUnauthorized} />
            </TabsContent>
          </Tabs>
        </main>
      ) : (
        <LoginForm onLogin={handleLogin} notice={notice} />
      )}
    </>
  );
}
