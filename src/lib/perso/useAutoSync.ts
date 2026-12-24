import { useEffect, useRef } from 'react'

/** Relecture du serveur tant que l'onglet est visible. */
export const AUTO_SYNC_INTERVAL_MS = 60_000
/** Délai minimal entre deux relectures quand on revient sur l'onglet. */
export const AUTO_SYNC_MIN_GAP_MS = 10_000

/**
 * Perso : Calino ne relit les comptes CalDAV qu'au chargement de la page. Un
 * onglet resté ouvert ne voyait donc jamais les modifications faites ailleurs.
 * Ici : relecture au retour sur l'onglet, au retour du réseau, puis chaque
 * minute. Rien ne tourne quand l'onglet est caché ou hors ligne.
 */
export function useAutoSync(
  accountIds: string[],
  syncAccount: (accountId: string) => Promise<void>
): void {
  const syncRef = useRef(syncAccount)
  useEffect(() => {
    syncRef.current = syncAccount
  }, [syncAccount])

  const key = accountIds.join(',')

  useEffect(() => {
    if (!key) return
    // La barre latérale fait déjà la synchro du chargement.
    let lastRun = Date.now()
    let running = false

    const run = async (minGap: number): Promise<void> => {
      if (running || document.hidden || !navigator.onLine) return
      if (Date.now() - lastRun < minGap) return
      running = true
      try {
        for (const accountId of key.split(',')) {
          await syncRef.current(accountId).catch((error: unknown) => {
            console.warn('[CalDAV] Auto-sync failed:', error)
          })
        }
      } finally {
        lastRun = Date.now()
        running = false
      }
    }

    const onReturn = (): void => void run(AUTO_SYNC_MIN_GAP_MS)
    const interval = setInterval(() => void run(0), AUTO_SYNC_INTERVAL_MS)
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('focus', onReturn)
    window.addEventListener('online', onReturn)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('focus', onReturn)
      window.removeEventListener('online', onReturn)
    }
  }, [key])
}
