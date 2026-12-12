import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { readLanguage } from '../i18n'
import { readThemePreference } from '../theme'
import { loadPreferences } from '../weather/storage'
import { CloudAccountController, cloudDefaults, type CloudAccountSnapshot } from './controller'
import { readCloudUrl } from './transport'

type CloudAccount = CloudAccountSnapshot & Pick<CloudAccountController,
  'logIn' | 'submitCode' | 'cancelSignIn' | 'syncNow' | 'signOut' | 'setPreference' | 'deleteAccount'>

const disabledAccount: CloudAccount = {
  ...cloudDefaults(false),
  async logIn() {},
  submitCode() {},
  cancelSignIn() {},
  async syncNow() {},
  async signOut() {},
  async deleteAccount() { return 'failed' },
  setPreference: () => false,
}

const CloudAccountContext = createContext(disabledAccount)

export function useCloudAccount() {
  return useContext(CloudAccountContext)
}

function readGuestPreferences() {
  const { mode, location } = loadPreferences()
  return { language: readLanguage(), theme: readThemePreference(), backgroundMode: mode,
    ...(location?.type === 'city' && { city: location }) }
}

function ConfiguredAccountProvider({ url, children }: { url: string; children: ReactNode }) {
  const [controller] = useState(() => new CloudAccountController(url, { guestPreferences: readGuestPreferences }))
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)

  useEffect(() => {
    controller.start()
    window.addEventListener('storage', controller.observeDeletion)
    window.addEventListener('online', controller.reportConnectivity)
    window.addEventListener('offline', controller.reportConnectivity)
    return () => {
      window.removeEventListener('storage', controller.observeDeletion)
      window.removeEventListener('online', controller.reportConnectivity)
      window.removeEventListener('offline', controller.reportConnectivity)
      controller.stop()
    }
  }, [controller])

  const account = useMemo(() => ({
    ...snapshot,
    logIn: controller.logIn,
    submitCode: controller.submitCode,
    cancelSignIn: controller.cancelSignIn,
    syncNow: controller.syncNow,
    signOut: controller.signOut,
    deleteAccount: controller.deleteAccount,
    setPreference: controller.setPreference,
  }), [controller, snapshot])

  return <CloudAccountContext.Provider value={account}>{children}</CloudAccountContext.Provider>
}

export function CloudAccountProvider({ children, url = readCloudUrl() }: { children: ReactNode; url?: string }) {
  if (!url) return children
  return <ConfiguredAccountProvider key={url} url={url}>{children}</ConfiguredAccountProvider>
}
